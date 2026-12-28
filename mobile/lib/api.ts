import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { LIMITS, normalizeUsername, URL_REGEX, USERNAME_REGEX } from './constants';
import { assertCleanText } from './contentFilter';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type {
  Expense,
  GroupMember,
  GroupRole,
  ListItem,
  ListType,
  ThemeMode,
  UserMembership,
  UsernameDirectory,
  UserPrivate,
} from '../types/models';

// Hermes-safe document ID generator matching ^[a-zA-Z0-9_\-]+$
function makeId(prefix: string): string {
  const rand = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${prefix}_${Date.now().toString(36)}_${rand()}${rand()}`;
}

function cleanOptionalUrl(raw?: string): string | undefined {
  const trimmed = (raw ?? '').trim().slice(0, LIMITS.urlMax);
  if (!trimmed) return undefined;
  return URL_REGEX.test(trimmed) ? trimmed : undefined;
}

function cleanOptionalStr(raw: string | undefined, maxLen: number): string | undefined {
  const trimmed = (raw ?? '').trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function checkUsernameAvailability(rawUsername: string): Promise<boolean> {
  const username = normalizeUsername(rawUsername);
  if (!USERNAME_REGEX.test(username)) return false;
  try {
    const snap = await getDoc(doc(db, 'usernames', username));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernames/${username}`);
  }
}

export async function createUserProfile(params: {
  uid: string;
  email: string;
  username: string;
  fullName: string;
}): Promise<void> {
  const username = normalizeUsername(params.username);
  if (!USERNAME_REGEX.test(username)) {
    throw new Error('Kullanıcı adı 3-20 karakter, küçük harf, rakam ve alt çizgi (_) olabilir.');
  }
  const fullName = params.fullName.trim().slice(0, LIMITS.fullNameMax);
  if (fullName.length < LIMITS.fullNameMin) {
    throw new Error('Görünen ad en az 2 karakter olmalıdır.');
  }
  assertCleanText(username, fullName);
  const available = await checkUsernameAvailability(username);
  if (!available) {
    throw new Error(`@${username} kullanıcı adı zaten kullanılıyor.`);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', username), {
    uid: params.uid,
    username,
    fullName,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid), {
    uid: params.uid,
    email: params.email,
    username,
    fullName,
    theme: 'system' as ThemeMode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserProfile(
  profile: UserPrivate,
  updates: { fullName?: string; avatarUrl?: string; theme?: ThemeMode },
  memberships: UserMembership[],
): Promise<void> {
  const batch = writeBatch(db);
  const userUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  const dirUpdates: Record<string, unknown> = {};
  const memberUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  let syncPublic = false;

  if (updates.fullName !== undefined) {
    const cleanName = updates.fullName.trim().slice(0, LIMITS.fullNameMax);
    if (cleanName.length < LIMITS.fullNameMin) {
      throw new Error('Görünen ad en az 2 karakter olmalıdır.');
    }
    assertCleanText(cleanName);
    userUpdates.fullName = cleanName;
    dirUpdates.fullName = cleanName;
    memberUpdates.fullName = cleanName;
    syncPublic = true;
  }

  if (updates.avatarUrl !== undefined) {
    const trimmed = updates.avatarUrl.trim();
    if (!trimmed) {
      userUpdates.avatarUrl = deleteField();
      dirUpdates.avatarUrl = deleteField();
      memberUpdates.avatarUrl = deleteField();
    } else {
      const safe = cleanOptionalUrl(trimmed);
      if (!safe) {
        throw new Error('Fotoğraf bağlantısı http:// veya https:// ile başlamalıdır.');
      }
      userUpdates.avatarUrl = safe;
      dirUpdates.avatarUrl = safe;
      memberUpdates.avatarUrl = safe;
    }
    syncPublic = true;
  }

  if (updates.theme !== undefined) {
    userUpdates.theme = updates.theme;
  }

  batch.update(doc(db, 'users', profile.uid), userUpdates);
  if (syncPublic) {
    batch.update(doc(db, 'usernames', profile.username), dirUpdates);
    for (const m of memberships) {
      if (m.status === 'accepted') {
        batch.update(doc(db, 'groups', m.groupId, 'members', profile.uid), memberUpdates);
      }
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
}

export async function searchUsersByUsername(
  rawQuery: string,
  currentUid: string,
): Promise<UsernameDirectory[]> {
  const cleaned = normalizeUsername(rawQuery);
  if (cleaned.length < 2) return [];
  try {
    const q = query(
      collection(db, 'usernames'),
      where('username', '>=', cleaned),
      where('username', '<=', `${cleaned}\uf8ff`),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UsernameDirectory)
      .filter((u) => u.uid !== currentUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'usernames');
  }
}

export async function createFamilyGroup(profile: UserPrivate, rawName: string): Promise<string> {
  const name = rawName.trim().slice(0, LIMITS.groupNameMax);
  if (name.length < LIMITS.groupNameMin) {
    throw new Error('Aile grubu adı en az 2 karakter olmalıdır.');
  }
  assertCleanText(name);
  const groupId = makeId('grp');
  const batch1 = writeBatch(db);

  const memberPayload: Record<string, unknown> = {
    uid: profile.uid,
    username: profile.username,
    fullName: profile.fullName,
    role: 'admin' as GroupRole,
    status: 'accepted',
    invitedBy: profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (profile.avatarUrl) memberPayload.avatarUrl = profile.avatarUrl;

  batch1.set(doc(db, 'groups', groupId), {
    name,
    createdBy: profile.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch1.set(doc(db, 'groups', groupId, 'members', profile.uid), memberPayload);
  batch1.set(doc(db, 'users', profile.uid, 'memberships', groupId), {
    groupId,
    groupName: name,
    role: 'admin' as GroupRole,
    status: 'accepted',
    invitedBy: profile.uid,
    invitedByName: profile.fullName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `groups/${groupId}`);
  }

  return groupId;
}

export async function renameFamilyGroup(
  groupId: string,
  rawName: string,
  members: GroupMember[],
): Promise<void> {
  const name = rawName.trim().slice(0, LIMITS.groupNameMax);
  if (name.length < LIMITS.groupNameMin) {
    throw new Error('Grup adı en az 2 karakter olmalıdır.');
  }
  assertCleanText(name);
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', groupId), { name, updatedAt: serverTimestamp() });
  for (const m of members) {
    batch.update(doc(db, 'users', m.uid, 'memberships', groupId), {
      groupName: name,
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}`);
  }
}

export async function inviteMemberByUsername(params: {
  groupId: string;
  groupName: string;
  inviter: UserPrivate;
  target: UsernameDirectory;
}): Promise<void> {
  const memberRef = doc(db, 'groups', params.groupId, 'members', params.target.uid);
  const existing = await getDoc(memberRef);
  if (existing.exists()) {
    const data = existing.data() as GroupMember;
    throw new Error(
      data.status === 'accepted'
        ? `@${params.target.username} zaten bu grubun üyesi.`
        : `@${params.target.username} için zaten bekleyen bir davet var.`,
    );
  }

  const batch = writeBatch(db);
  const memberPayload: Record<string, unknown> = {
    uid: params.target.uid,
    username: params.target.username,
    fullName: params.target.fullName,
    role: 'member' as GroupRole,
    status: 'pending',
    invitedBy: params.inviter.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.target.avatarUrl) memberPayload.avatarUrl = params.target.avatarUrl;

  batch.set(memberRef, memberPayload);
  batch.set(doc(db, 'users', params.target.uid, 'memberships', params.groupId), {
    groupId: params.groupId,
    groupName: params.groupName,
    role: 'member' as GroupRole,
    status: 'pending',
    invitedBy: params.inviter.uid,
    invitedByName: params.inviter.fullName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    // Davet edilen kişi davet edeni engellemiş olabilir; bunu davet edene söyleme.
    if ((error as { code?: unknown } | null)?.code === 'permission-denied') {
      throw new Error('Bu kişi şu anda davet edilemiyor.');
    }
    handleFirestoreError(error, OperationType.WRITE, `groups/${params.groupId}/members/${params.target.uid}`);
  }
}

export async function acceptGroupInvite(profile: UserPrivate, groupId: string): Promise<void> {
  const batch = writeBatch(db);
  const update: Record<string, unknown> = {
    status: 'accepted',
    fullName: profile.fullName,
    updatedAt: serverTimestamp(),
  };
  if (profile.avatarUrl) update.avatarUrl = profile.avatarUrl;
  batch.update(doc(db, 'groups', groupId, 'members', profile.uid), update);
  batch.update(doc(db, 'users', profile.uid, 'memberships', groupId), {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/members/${profile.uid}`);
  }
}

export async function removeOrLeaveMember(groupId: string, targetUid: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', groupId, 'members', targetUid));
  batch.delete(doc(db, 'users', targetUid, 'memberships', groupId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/members/${targetUid}`);
  }
}

export async function updateMemberRole(groupId: string, targetUid: string, role: GroupRole): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'groups', groupId, 'members', targetUid), { role, updatedAt: serverTimestamp() });
  batch.update(doc(db, 'users', targetUid, 'memberships', groupId), { role, updatedAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/members/${targetUid}`);
  }
}

export async function createSharedList(
  groupId: string,
  userId: string,
  params: { title: string; type: ListType; icon: string },
): Promise<string> {
  const title = params.title.trim().slice(0, LIMITS.listTitleMax);
  if (!title) throw new Error('Liste adı boş olamaz.');
  assertCleanText(title);
  const listId = makeId('lst');
  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId, 'lists', listId), {
    title,
    type: params.type,
    icon: params.icon,
    createdBy: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    return listId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/lists/${listId}`);
  }
}

export async function deleteSharedList(groupId: string, listId: string): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'groups', groupId, 'items'), where('listId', '==', listId), limit(100)),
    );
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'groups', groupId, 'lists', listId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/lists/${listId}`);
  }
}

export interface ListItemDraft {
  listId: string;
  title: string;
  quantity?: string;
  price?: number;
  dueDate?: string;
  assignedToUid?: string;
  assignedToName?: string;
  locationUrl?: string;
  category?: string;
  platform?: string;
}

export async function createListItem(
  groupId: string,
  profile: UserPrivate,
  draft: ListItemDraft,
): Promise<string> {
  const title = draft.title.trim().slice(0, LIMITS.itemTitleMax);
  if (!title) throw new Error('Madde adı boş olamaz.');
  assertCleanText(title, draft.quantity);
  const itemId = makeId('itm');
  const payload: Record<string, unknown> = {
    listId: draft.listId,
    title,
    isCompleted: false,
    noteCount: 0,
    createdBy: profile.uid,
    createdByName: profile.fullName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const qty = cleanOptionalStr(draft.quantity, LIMITS.quantityMax);
  if (qty) payload.quantity = qty;
  if (typeof draft.price === 'number' && Number.isFinite(draft.price) && draft.price >= 0) {
    payload.price = Math.min(draft.price, LIMITS.maxAmount);
  }
  const due = cleanOptionalStr(draft.dueDate, 10);
  if (due && /^\d{4}-\d{2}-\d{2}$/.test(due)) payload.dueDate = due;
  if (draft.assignedToUid && draft.assignedToName) {
    payload.assignedToUid = draft.assignedToUid;
    payload.assignedToName = draft.assignedToName.slice(0, LIMITS.fullNameMax);
  }
  const url = cleanOptionalUrl(draft.locationUrl);
  if (url) payload.locationUrl = url;
  const cat = cleanOptionalStr(draft.category, LIMITS.categoryMax);
  if (cat) payload.category = cat;
  const plat = cleanOptionalStr(draft.platform, LIMITS.platformMax);
  if (plat) payload.platform = plat;

  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId, 'items', itemId), payload);
  try {
    await batch.commit();
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/items/${itemId}`);
  }
}

export async function updateListItem(
  groupId: string,
  itemId: string,
  draft: Omit<ListItemDraft, 'listId'>,
): Promise<void> {
  const title = draft.title.trim().slice(0, LIMITS.itemTitleMax);
  if (!title) throw new Error('Madde adı boş olamaz.');
  assertCleanText(title, draft.quantity);
  const updates: Record<string, unknown> = {
    title,
    updatedAt: serverTimestamp(),
    quantity: cleanOptionalStr(draft.quantity, LIMITS.quantityMax) ?? deleteField(),
    price:
      typeof draft.price === 'number' && Number.isFinite(draft.price) && draft.price >= 0
        ? Math.min(draft.price, LIMITS.maxAmount)
        : deleteField(),
    dueDate:
      draft.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate.trim())
        ? draft.dueDate.trim()
        : deleteField(),
    category: cleanOptionalStr(draft.category, LIMITS.categoryMax) ?? deleteField(),
    platform: cleanOptionalStr(draft.platform, LIMITS.platformMax) ?? deleteField(),
  };
  if (draft.assignedToUid && draft.assignedToName) {
    updates.assignedToUid = draft.assignedToUid;
    updates.assignedToName = draft.assignedToName.slice(0, LIMITS.fullNameMax);
  } else {
    updates.assignedToUid = deleteField();
    updates.assignedToName = deleteField();
  }
  const url = cleanOptionalUrl(draft.locationUrl);
  if (draft.locationUrl && draft.locationUrl.trim() && !url) {
    throw new Error('Konum bağlantısı http:// veya https:// ile başlamalıdır.');
  }
  updates.locationUrl = url ?? deleteField();

  try {
    await updateDoc(doc(db, 'groups', groupId, 'items', itemId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/items/${itemId}`);
  }
}

export async function toggleListItemCompleted(
  groupId: string,
  item: ListItem,
  nextCompleted: boolean,
  expenseInput?: {
    amount: number;
    category: string;
    payerUid: string;
    payerName: string;
    creatorUid: string;
    description: string;
    date: string;
  },
): Promise<void> {
  assertCleanText(expenseInput?.description);
  const batch = writeBatch(db);
  const itemUpdate: Record<string, unknown> = {
    isCompleted: nextCompleted,
    updatedAt: serverTimestamp(),
  };
  if (expenseInput && expenseInput.amount > 0) {
    itemUpdate.price = Math.min(expenseInput.amount, LIMITS.maxAmount);
  }
  batch.update(doc(db, 'groups', groupId, 'items', item.id), itemUpdate);

  if (nextCompleted && expenseInput && expenseInput.amount > 0) {
    const expPayload: Record<string, unknown> = {
      userId: expenseInput.payerUid,
      payerName: expenseInput.payerName.slice(0, LIMITS.fullNameMax),
      createdBy: expenseInput.creatorUid,
      listItemId: item.id,
      amount: Math.min(expenseInput.amount, LIMITS.maxAmount),
      category: expenseInput.category.slice(0, LIMITS.categoryMax),
      date: expenseInput.date,
      monthKey: expenseInput.date.slice(0, 7),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const desc = cleanOptionalStr(expenseInput.description, LIMITS.expenseDescMax);
    if (desc) expPayload.description = desc;
    batch.set(doc(db, 'groups', groupId, 'expenses', makeId('exp')), expPayload);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/items/${item.id}`);
  }
}

export async function deleteListItem(groupId: string, itemId: string): Promise<void> {
  try {
    const notesSnap = await getDocs(
      query(collection(db, 'groups', groupId, 'items', itemId, 'notes'), limit(100)),
    );
    const batch = writeBatch(db);
    notesSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'groups', groupId, 'items', itemId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/items/${itemId}`);
  }
}

export async function addItemNote(
  groupId: string,
  itemId: string,
  profile: UserPrivate,
  rawContent: string,
): Promise<void> {
  const content = rawContent.trim().slice(0, LIMITS.noteContentMax);
  if (!content) throw new Error('Not içeriği boş olamaz.');
  assertCleanText(content);
  const noteId = makeId('not');
  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId, 'items', itemId, 'notes', noteId), {
    itemId,
    userId: profile.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    content,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'groups', groupId, 'items', itemId), {
    noteCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/items/${itemId}/notes/${noteId}`);
  }
}

export async function updateItemNote(
  groupId: string,
  itemId: string,
  noteId: string,
  rawContent: string,
): Promise<void> {
  const content = rawContent.trim().slice(0, LIMITS.noteContentMax);
  if (!content) throw new Error('Not içeriği boş olamaz.');
  assertCleanText(content);
  try {
    await updateDoc(doc(db, 'groups', groupId, 'items', itemId, 'notes', noteId), {
      content,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/items/${itemId}/notes/${noteId}`);
  }
}

export async function deleteItemNote(groupId: string, itemId: string, noteId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'groups', groupId, 'items', itemId, 'notes', noteId));
  batch.update(doc(db, 'groups', groupId, 'items', itemId), {
    noteCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/items/${itemId}/notes/${noteId}`);
  }
}

export async function createExpense(
  groupId: string,
  creatorUid: string,
  draft: {
    userId: string;
    payerName: string;
    amount: number;
    category: string;
    description?: string;
    date: string;
  },
): Promise<void> {
  if (!Number.isFinite(draft.amount) || draft.amount <= 0 || draft.amount > LIMITS.maxAmount) {
    throw new Error('Geçerli bir tutar girin.');
  }
  assertCleanText(draft.description);
  const expId = makeId('exp');
  const payload: Record<string, unknown> = {
    userId: draft.userId,
    payerName: draft.payerName.slice(0, LIMITS.fullNameMax),
    createdBy: creatorUid,
    amount: Number(draft.amount.toFixed(2)),
    category: draft.category.slice(0, LIMITS.categoryMax),
    date: draft.date,
    monthKey: draft.date.slice(0, 7),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const desc = cleanOptionalStr(draft.description, LIMITS.expenseDescMax);
  if (desc) payload.description = desc;
  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId, 'expenses', expId), payload);
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groups/${groupId}/expenses/${expId}`);
  }
}

export async function updateExpense(
  groupId: string,
  expense: Expense,
  draft: {
    userId: string;
    payerName: string;
    amount: number;
    category: string;
    description?: string;
    date: string;
  },
): Promise<void> {
  if (!Number.isFinite(draft.amount) || draft.amount <= 0 || draft.amount > LIMITS.maxAmount) {
    throw new Error('Geçerli bir tutar girin.');
  }
  assertCleanText(draft.description);
  try {
    await updateDoc(doc(db, 'groups', groupId, 'expenses', expense.id), {
      userId: draft.userId,
      payerName: draft.payerName.slice(0, LIMITS.fullNameMax),
      amount: Number(draft.amount.toFixed(2)),
      category: draft.category.slice(0, LIMITS.categoryMax),
      description: cleanOptionalStr(draft.description, LIMITS.expenseDescMax) ?? deleteField(),
      date: draft.date,
      monthKey: draft.date.slice(0, 7),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groups/${groupId}/expenses/${expense.id}`);
  }
}

export async function deleteExpense(groupId: string, expenseId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'groups', groupId, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `groups/${groupId}/expenses/${expenseId}`);
  }
}
