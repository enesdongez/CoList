import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import logoMark from './assets/logo-mark.png';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  Home,
  ListChecks,
  Moon,
  Plus,
  Sun,
  User as UserIcon,
  Users,
  Wallet,
} from 'lucide-react';
import { auth, db } from './lib/firebase';
import { toggleListItemCompleted } from './lib/api';
import { getCurrentMonthKey, getInitials } from './lib/constants';
import { getFriendlyErrorMessage, handleFirestoreError, OperationType } from './lib/firestoreError';
import type {
  AppTab,
  Expense,
  GroupMember,
  ListItem,
  SharedList,
  ThemeMode,
  ToastMessage,
  UserMembership,
  UserPrivate,
} from './types/models';
import { AuthView } from './components/AuthView';
import { CompleteExpenseModal } from './components/CompleteExpenseModal';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesView } from './components/ExpensesView';
import { FamilyView } from './components/FamilyView';
import { CreateGroupModal, GroupSwitcher, InviteMemberModal } from './components/GroupModals';
import { ItemDetailSheet } from './components/ItemDetailSheet';
import { ListsView } from './components/ListsView';
import { ProfileView } from './components/ProfileView';
import { QuickAddModal } from './components/QuickAddModal';

const ACTIVE_GROUP_KEY = 'colist_active_group_id';
const THEME_STORAGE_KEY = 'colist_theme_mode';

function resolveIsDark(mode: ThemeMode): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function CoListApp() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
  });
  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(themeMode));

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [emailVerifiedState, setEmailVerifiedState] = useState(false);
  const [profile, setProfile] = useState<UserPrivate | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [pendingSignupData, setPendingSignupData] = useState<{
    username: string;
    fullName: string;
  } | null>(null);

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(() =>
    localStorage.getItem(ACTIVE_GROUP_KEY),
  );
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [lists, setLists] = useState<SharedList[]>([]);
  const [items, setItems] = useState<ListItem[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [activeMonth, setActiveMonth] = useState<string>(() => getCurrentMonthKey());

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [dashboardExpenseItem, setDashboardExpenseItem] = useState<ListItem | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  }, []);

  // Theme application
  useEffect(() => {
    const apply = () => {
      const dark = resolveIsDark(themeMode);
      setIsDark(dark);
      document.documentElement.classList.toggle('dark', dark);
    };
    apply();
    localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    if (themeMode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themeMode]);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setEmailVerifiedState(Boolean(user?.emailVerified));
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setProfileChecked(false);
        setMemberships([]);
        setMembers([]);
        setLists([]);
        setItems([]);
        setExpenses([]);
      }
    });
    return unsubscribe;
  }, []);

  const uid = firebaseUser?.uid ?? null;
  const isVerified = emailVerifiedState;

  // Private profile listener
  useEffect(() => {
    if (!authReady || !uid) return;
    const profilePath = `users/${uid}`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPrivate;
          setProfile(data);
          if (data.theme && (data.theme === 'light' || data.theme === 'dark' || data.theme === 'system')) {
            setThemeMode(data.theme);
          }
        } else {
          setProfile(null);
        }
        setProfileChecked(true);
      },
      (error) => {
        setProfileChecked(true);
        handleFirestoreError(error, OperationType.GET, profilePath);
      },
    );
    return unsubscribe;
  }, [authReady, uid]);

  // User memberships & pending invites listener
  useEffect(() => {
    if (!authReady || !uid || !profile) return;
    const path = `users/${uid}/memberships`;
    const q = query(collection(db, path), limit(30));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as UserMembership);
        setMemberships(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      },
    );
    return unsubscribe;
  }, [authReady, uid, profile]);

  const acceptedMemberships = useMemo(
    () => memberships.filter((m) => m.status === 'accepted'),
    [memberships],
  );
  const pendingInvites = useMemo(
    () => memberships.filter((m) => m.status === 'pending'),
    [memberships],
  );

  // Keep activeGroupId synced with accepted memberships
  useEffect(() => {
    if (acceptedMemberships.length === 0) {
      if (activeGroupId !== null) setActiveGroupId(null);
      return;
    }
    const stillValid = activeGroupId && acceptedMemberships.some((m) => m.groupId === activeGroupId);
    if (!stillValid) {
      const next = acceptedMemberships[0].groupId;
      setActiveGroupId(next);
      localStorage.setItem(ACTIVE_GROUP_KEY, next);
      setSelectedListId(null);
      setSelectedItemId(null);
    }
  }, [acceptedMemberships, activeGroupId]);

  const handleSelectGroup = (groupId: string) => {
    setActiveGroupId(groupId);
    localStorage.setItem(ACTIVE_GROUP_KEY, groupId);
    setSelectedListId(null);
    setSelectedItemId(null);
  };

  // Active group live listeners (members, lists, items, expenses)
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

    const membersPath = `groups/${validGroupId}/members`;
    const listsPath = `groups/${validGroupId}/lists`;
    const itemsPath = `groups/${validGroupId}/items`;

    const unsubMembers = onSnapshot(
      query(collection(db, membersPath), limit(50)),
      (snap) => {
        setMembers(snap.docs.map((d) => d.data() as GroupMember));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      },
    );

    const unsubLists = onSnapshot(
      query(collection(db, listsPath), limit(40)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<SharedList, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return ta - tb;
          });
        setLists(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, listsPath);
      },
    );

    const unsubItems = onSnapshot(
      query(collection(db, itemsPath), limit(300)),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ListItem, 'id'>) }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setItems(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      },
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
    const expensesPath = `groups/${validGroupId}/expenses`;
    const expQuery = query(
      collection(db, expensesPath),
      where('monthKey', '==', activeMonth),
      limit(200),
    );
    const unsubExpenses = onSnapshot(
      expQuery,
      (snap) => {
        setExpenses(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) })),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, expensesPath);
      },
    );
    return unsubExpenses;
  }, [validGroupId, activeMonth]);

  const activeMembership = acceptedMemberships.find((m) => m.groupId === validGroupId);
  const isAdmin = activeMembership?.role === 'admin';
  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;
  const selectedItemList = selectedItem
    ? lists.find((l) => l.id === selectedItem.listId) ?? null
    : null;

  const handleToggleDashboardItem = async (item: ListItem) => {
    if (!validGroupId) return;
    const parentList = lists.find((l) => l.id === item.listId);
    const nextDone = !item.isCompleted;
    if (nextDone && parentList?.type === 'shopping') {
      setDashboardExpenseItem(item);
      return;
    }
    try {
      await toggleListItemCompleted(validGroupId, item, nextDone);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err), 'error');
    }
  };

  if (!authReady || (firebaseUser && !profileChecked)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FA] dark:bg-[#0B0F14]">
        <p className="text-sm text-slate-500 dark:text-slate-400">Yükleniyor...</p>
      </div>
    );
  }

  if (!firebaseUser || !isVerified || !profile) {
    return (
      <AuthView
        firebaseUser={firebaseUser}
        needsVerification={Boolean(firebaseUser && !isVerified)}
        needsProfileSetup={Boolean(firebaseUser && isVerified && !profile)}
        pendingSignupData={pendingSignupData}
        onPendingSignupData={setPendingSignupData}
        onProfileCreated={() => showToast('Hoş geldiniz! Profiliniz oluşturuldu.', 'success')}
        onVerifiedRefresh={async () => {
          setEmailVerifiedState(Boolean(auth.currentUser?.emailVerified));
          setFirebaseUser(auth.currentUser);
        }}
        isDark={isDark}
        onToggleTheme={() => setThemeMode(isDark ? 'light' : 'dark')}
      />
    );
  }

  const navItems: Array<{ id: AppTab; label: string; icon: typeof Home; badge?: number }> = [
    { id: 'dashboard', label: 'Özet', icon: Home },
    { id: 'lists', label: 'Listeler', icon: ListChecks },
    { id: 'expenses', label: 'Harcama', icon: Wallet },
    { id: 'family', label: 'Ailem', icon: Users, badge: pendingInvites.length },
    { id: 'profile', label: 'Profil', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F6F8FA] dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-[#E4E9F0] dark:border-[#222B38] bg-white dark:bg-[#131922] sticky top-0 h-screen p-5">
        <div className="flex items-center justify-between mb-6">
          <span className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            <img src={logoMark} alt="" className="h-7 w-auto" />
            CoList
          </span>
          <button
            type="button"
            onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
            aria-label="Temayı değiştir"
            className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="mb-6">
          <GroupSwitcher
            acceptedMemberships={acceptedMemberships}
            activeGroupId={validGroupId}
            onSelectGroup={handleSelectGroup}
            onCreateGroup={() => setCreateGroupOpen(true)}
          />
        </div>

        <nav className="space-y-1 flex-1">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id !== 'lists') setSelectedListId(null);
                }}
                className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-[#0D7A6E] dark:text-[#2DD4BF]'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </span>
                {badge && badge > 0 ? (
                  <span className="text-xs font-semibold tabular-nums text-[#0D7A6E] dark:text-[#2DD4BF]">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className="mt-4 pt-4 border-t border-[#E4E9F0] dark:border-[#222B38] flex items-center gap-3 text-left"
        >
          {profile.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.fullName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-teal-50 dark:bg-teal-950/70 text-[#0D7A6E] dark:text-[#2DD4BF] text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(profile.fullName)}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
              {profile.fullName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">@{profile.username}</p>
          </div>
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/90 dark:bg-[#131922]/90 backdrop-blur-md border-b border-[#E4E9F0] dark:border-[#222B38] flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 shrink-0">
            <img src={logoMark} alt="" className="h-7 w-auto" />
            CoList
          </span>
          <div className="flex items-center gap-1.5 min-w-0">
            <GroupSwitcher
              acceptedMemberships={acceptedMemberships}
              activeGroupId={validGroupId}
              onSelectGroup={handleSelectGroup}
              onCreateGroup={() => setCreateGroupOpen(true)}
              compact
            />
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-28 lg:pb-12">
          {activeTab === 'dashboard' && (
            <DashboardView
              profile={profile}
              activeGroupName={activeMembership?.groupName ?? null}
              pendingInvites={pendingInvites}
              members={members}
              lists={lists}
              items={items}
              expenses={expenses}
              activeMonth={activeMonth}
              onGoToLists={(listId) => {
                setActiveTab('lists');
                setSelectedListId(listId ?? null);
              }}
              onGoToExpenses={() => setActiveTab('expenses')}
              onGoToFamily={() => setActiveTab('family')}
              onOpenCreateGroup={() => setCreateGroupOpen(true)}
              onOpenItem={(item) => setSelectedItemId(item.id)}
              onToggleItem={handleToggleDashboardItem}
            />
          )}

          {activeTab === 'lists' && validGroupId && (
            <ListsView
              groupId={validGroupId}
              profile={profile}
              lists={lists}
              items={items}
              members={members}
              selectedListId={selectedListId}
              onSelectList={setSelectedListId}
              onOpenItem={(item) => setSelectedItemId(item.id)}
              onToast={showToast}
            />
          )}

          {activeTab === 'lists' && !validGroupId && (
            <div className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Listeleri kullanmak için önce bir aile grubu oluşturun veya daveti kabul edin.
              </p>
              <button
                type="button"
                onClick={() => setCreateGroupOpen(true)}
                className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#0D7A6E] text-white text-sm font-medium"
              >
                Grup Oluştur
              </button>
            </div>
          )}

          {activeTab === 'expenses' && validGroupId && (
            <ExpensesView
              groupId={validGroupId}
              profile={profile}
              members={members}
              expenses={expenses}
              activeMonth={activeMonth}
              isAdmin={Boolean(isAdmin)}
              onChangeMonth={setActiveMonth}
              onToast={showToast}
            />
          )}

          {activeTab === 'expenses' && !validGroupId && (
            <div className="rounded-2xl bg-white dark:bg-[#131922] border border-[#E4E9F0] dark:border-[#222B38] p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Harcama takibi için önce bir aile grubu oluşturun.
              </p>
              <button
                type="button"
                onClick={() => setCreateGroupOpen(true)}
                className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#0D7A6E] text-white text-sm font-medium"
              >
                Grup Oluştur
              </button>
            </div>
          )}

          {activeTab === 'family' && (
            <FamilyView
              profile={profile}
              memberships={memberships}
              activeGroupId={validGroupId}
              members={members}
              onSelectGroup={handleSelectGroup}
              onOpenCreateGroup={() => setCreateGroupOpen(true)}
              onOpenInviteModal={() => setInviteModalOpen(true)}
              onToast={showToast}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              memberships={memberships}
              themeMode={themeMode}
              onChangeTheme={setThemeMode}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Floating Quick Add Button (FAB) */}
      {validGroupId && activeTab !== 'profile' && (
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label="Hızlı ekle"
          className="fixed z-30 bottom-[76px] right-4 lg:bottom-8 lg:right-8 w-14 h-14 rounded-2xl bg-[#0D7A6E] hover:bg-[#0A6359] text-white shadow-lg shadow-teal-900/20 flex items-center justify-center active:scale-95 transition-transform"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Mobile Bottom Tab Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#131922]/95 backdrop-blur-md border-t border-[#E4E9F0] dark:border-[#222B38] pb-safe">
        <div className="grid grid-cols-5 h-16 items-center">
          {navItems.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id !== 'lists') setSelectedListId(null);
                }}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? 'text-[#0D7A6E] dark:text-[#2DD4BF]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
                {badge && badge > 0 ? (
                  <span className="absolute top-1.5 right-[22%] min-w-[16px] h-4 px-1 rounded-full bg-[#0D7A6E] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Drawers */}
      <CreateGroupModal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        profile={profile}
        onCreated={(groupId) => {
          handleSelectGroup(groupId);
          setActiveTab('dashboard');
        }}
        onToast={showToast}
      />

      {validGroupId && activeMembership && (
        <>
          <InviteMemberModal
            open={inviteModalOpen}
            onClose={() => setInviteModalOpen(false)}
            groupId={validGroupId}
            groupName={activeMembership.groupName}
            profile={profile}
            existingMembers={members}
            onToast={showToast}
          />

          <QuickAddModal
            open={quickAddOpen}
            onClose={() => setQuickAddOpen(false)}
            groupId={validGroupId}
            profile={profile}
            lists={lists}
            members={members}
            defaultTab={activeTab === 'expenses' ? 'expense' : 'item'}
            defaultListId={selectedListId}
            onToast={showToast}
          />

          <ItemDetailSheet
            groupId={validGroupId}
            item={selectedItem}
            list={selectedItemList}
            profile={profile}
            members={members}
            isAdmin={Boolean(isAdmin)}
            onClose={() => setSelectedItemId(null)}
            onToast={showToast}
          />

          <CompleteExpenseModal
            item={dashboardExpenseItem}
            profile={profile}
            members={members}
            onClose={() => setDashboardExpenseItem(null)}
            onConfirm={async (expenseInput) => {
              if (!dashboardExpenseItem) return;
              await toggleListItemCompleted(validGroupId, dashboardExpenseItem, true, expenseInput);
              showToast(
                expenseInput
                  ? 'Madde tamamlandı ve harcama kaydedildi.'
                  : 'Madde tamamlandı.',
                'success',
              );
            }}
          />
        </>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed top-16 lg:top-6 left-1/2 -translate-x-1/2 z-[60] max-w-sm w-[calc(100%-2rem)] px-4 py-3 rounded-2xl shadow-lg text-sm font-medium text-center border ${
            toast.tone === 'error'
              ? 'bg-rose-600 border-rose-700 text-white'
              : toast.tone === 'success'
                ? 'bg-slate-900 dark:bg-slate-100 border-slate-800 dark:border-slate-200 text-white dark:text-slate-900'
                : 'bg-white dark:bg-[#131922] border-[#E4E9F0] dark:border-[#222B38] text-slate-900 dark:text-slate-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CoListApp />
    </ErrorBoundary>
  );
}
