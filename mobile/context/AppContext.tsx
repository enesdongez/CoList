import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { getCurrentMonthKey } from '../lib/constants';
import { logFirestoreListenerError, OperationType } from '../lib/firestoreError';
import { blockUser } from '../lib/moderation';
import { DARK_COLORS, LIGHT_COLORS, type AppColors } from '../lib/theme';
import type {
  BlockedUser,
  Expense,
  GroupMember,
  ListItem,
  SharedList,
  ThemeMode,
  ToastMessage,
  UserMembership,
  UserPrivate,
} from '../types/models';

const ACTIVE_GROUP_KEY = 'colist_active_group_id';
const THEME_KEY = 'colist_theme_mode';

interface AppContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  emailVerified: boolean;
  profile: UserPrivate | null;
  profileChecked: boolean;
  pendingSignupData: { username: string; fullName: string } | null;
  setPendingSignupData: (data: { username: string; fullName: string } | null) => void;
  refreshVerificationState: () => void;

  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
  colors: AppColors;

  memberships: UserMembership[];
  acceptedMemberships: UserMembership[];
  pendingInvites: UserMembership[];
  activeGroupId: string | null;
  activeMembership: UserMembership | null;
  isAdmin: boolean;
  selectGroup: (groupId: string) => void;

  blockedUsers: BlockedUser[];
  blockedUids: ReadonlySet<string>;
  blockPerson: (target: { uid: string; name: string }) => Promise<void>;

  members: GroupMember[];
  lists: SharedList[];
  items: ListItem[];
  expenses: Expense[];
  activeMonth: string;
  setActiveMonth: (monthKey: string) => void;

  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [profile, setProfile] = useState<UserPrivate | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [pendingSignupData, setPendingSignupData] = useState<{
    username: string;
    fullName: string;
  } | null>(null);

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [lists, setLists] = useState<SharedList[]>([]);
  const [items, setItems] = useState<ListItem[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeMonth, setActiveMonth] = useState<string>(() => getCurrentMonthKey());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    void AsyncStorage.setItem(THEME_KEY, mode);
  }, []);

  const refreshVerificationState = useCallback(() => {
    setEmailVerified(Boolean(auth.currentUser?.emailVerified));
    setFirebaseUser(auth.currentUser);
  }, []);

  useEffect(() => {
    void AsyncStorage.getItem(THEME_KEY).then((val) => {
      if (val === 'light' || val === 'dark' || val === 'system') {
        setThemeModeState(val);
      }
    });
    void AsyncStorage.getItem(ACTIVE_GROUP_KEY).then((val) => {
      if (val) setActiveGroupId(val);
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setProfileChecked(false);
        setMemberships([]);
        setBlockedUsers([]);
        setMembers([]);
        setLists([]);
        setItems([]);
        setExpenses([]);
      }
    });
    return unsubscribe;
  }, []);

  const uid = firebaseUser?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPrivate;
          setProfile(data);
          if (data.theme === 'light' || data.theme === 'dark' || data.theme === 'system') {
            setThemeModeState(data.theme);
          }
        } else {
          setProfile(null);
        }
        setProfileChecked(true);
      },
      (error) => {
        setProfileChecked(true);
        logFirestoreListenerError(error, OperationType.GET, `users/${uid}`);
      },
    );
    return unsub;
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    const path = `users/${uid}/memberships`;
    const unsub = onSnapshot(
      query(collection(db, path), limit(30)),
      { includeMetadataChanges: true },
      (snap) => {
        // Sunucunun henüz onaylamadığı üyelikle grup verisi okunamaz (permission-denied);
        // onay gelene kadar önceki hali koru.
        setMemberships((prev) =>
          snap.docs.flatMap((d) => {
            if (!d.metadata.hasPendingWrites) return [d.data() as UserMembership];
            const known = prev.find((m) => m.groupId === d.id);
            return known ? [known] : [];
          }),
        );
      },
      (error) => {
        logFirestoreListenerError(error, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [authReady, uid, profile]);

  const hasProfile = Boolean(profile);
  useEffect(() => {
    if (!authReady || !uid || !hasProfile) return;
    const path = `users/${uid}/blocks`;
    return onSnapshot(
      collection(db, path),
      (snap) => setBlockedUsers(snap.docs.map((d) => d.data() as BlockedUser)),
      (error) => logFirestoreListenerError(error, OperationType.LIST, path),
    );
  }, [authReady, uid, hasProfile]);

  const blockedUids = useMemo(() => new Set(blockedUsers.map((b) => b.uid)), [blockedUsers]);

  const acceptedMemberships = useMemo(
    () => memberships.filter((m) => m.status === 'accepted'),
    [memberships],
  );
  const pendingInvites = useMemo(
    () => memberships.filter((m) => m.status === 'pending' && !blockedUids.has(m.invitedBy)),
    [memberships, blockedUids],
  );
  const blockPerson = useCallback(
    async (target: { uid: string; name: string }) => {
      if (uid) await blockUser(uid, target, pendingInvites);
    },
    [uid, pendingInvites],
  );
  const visibleItems = useMemo(
    () => items.filter((item) => !blockedUids.has(item.createdBy)),
    [items, blockedUids],
  );

  useEffect(() => {
    if (acceptedMemberships.length === 0) {
      setActiveGroupId(null);
      return;
    }
    const stillValid = activeGroupId && acceptedMemberships.some((m) => m.groupId === activeGroupId);
    if (!stillValid) {
      const next = acceptedMemberships[0].groupId;
      setActiveGroupId(next);
      void AsyncStorage.setItem(ACTIVE_GROUP_KEY, next);
    }
  }, [acceptedMemberships, activeGroupId]);

  const selectGroup = useCallback((groupId: string) => {
    setActiveGroupId(groupId);
    void AsyncStorage.setItem(ACTIVE_GROUP_KEY, groupId);
  }, []);

  const validGroupId =
    authReady && uid && profile && activeGroupId && acceptedMemberships.some((m) => m.groupId === activeGroupId)
      ? activeGroupId
      : null;

  useEffect(() => {
    if (!validGroupId) {
      setMembers([]);
      setLists([]);
      setItems([]);
      return;
    }

    const unsubMembers = onSnapshot(
      query(collection(db, `groups/${validGroupId}/members`), limit(50)),
      (snap) => setMembers(snap.docs.map((d) => d.data() as GroupMember)),
      (error) => logFirestoreListenerError(error, OperationType.LIST, `groups/${validGroupId}/members`),
    );

    const unsubLists = onSnapshot(
      query(collection(db, `groups/${validGroupId}/lists`), limit(40)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SharedList, 'id'>) }))
          .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
        setLists(rows);
      },
      (error) => logFirestoreListenerError(error, OperationType.LIST, `groups/${validGroupId}/lists`),
    );

    const unsubItems = onSnapshot(
      query(collection(db, `groups/${validGroupId}/items`), limit(300)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ListItem, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setItems(rows);
      },
      (error) => logFirestoreListenerError(error, OperationType.LIST, `groups/${validGroupId}/items`),
    );

    return () => {
      unsubMembers();
      unsubLists();
      unsubItems();
    };
  }, [validGroupId]);

  useEffect(() => {
    if (!validGroupId) {
      setExpenses([]);
      return;
    }
    const unsub = onSnapshot(
      query(
        collection(db, `groups/${validGroupId}/expenses`),
        where('monthKey', '==', activeMonth),
        limit(200),
      ),
      (snap) => {
        setExpenses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })));
      },
      (error) => logFirestoreListenerError(error, OperationType.LIST, `groups/${validGroupId}/expenses`),
    );
    return unsub;
  }, [validGroupId, activeMonth]);

  const activeMembership = useMemo(
    () => acceptedMemberships.find((m) => m.groupId === validGroupId) ?? null,
    [acceptedMemberships, validGroupId],
  );

  const value: AppContextValue = {
    authReady,
    firebaseUser,
    emailVerified,
    profile,
    profileChecked,
    pendingSignupData,
    setPendingSignupData,
    refreshVerificationState,
    themeMode,
    setThemeMode,
    isDark,
    colors,
    memberships,
    acceptedMemberships,
    pendingInvites,
    activeGroupId: validGroupId,
    activeMembership,
    isAdmin: activeMembership?.role === 'admin',
    selectGroup,
    blockedUsers,
    blockedUids,
    blockPerson,
    members,
    lists,
    items: visibleItems,
    expenses,
    activeMonth,
    setActiveMonth,
    toast,
    showToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
