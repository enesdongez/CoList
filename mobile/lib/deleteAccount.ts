import { deleteUser, type User } from 'firebase/auth';
import {
  collection,
  deleteField,
  doc,
  getDocFromServer,
  getDocsFromServer,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type DocumentReference,
  type WriteBatch,
} from 'firebase/firestore';
import { reauthenticateWithApple, revokeAppleAccess, usesAppleSignIn } from './appleAuth';
import { removeOrLeaveMember, updateMemberRole } from './api';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type { GroupMember, ListItem, UserMembership, UserPrivate } from '../types/models';

// firestore.rules yalnızca bu değerlere izin verir; değişirse kuralları da değiştir.
export const DELETED_USER_NAME = 'Silinmiş kullanıcı';
export const DELETED_USERNAME = 'silinmis_kullanici';

// Firebase, giriş 5 dakikadan eskiyse hesabı silmez; veri silme süresi için pay bırakılır.
const RECENT_LOGIN_MS = 3 * 60 * 1000;
const BATCH_SIZE = 100;

type Write = (batch: WriteBatch) => void;

async function commitInChunks(writes: Write[]): Promise<void> {
  for (let i = 0; i < writes.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    writes.slice(i, i + BATCH_SIZE).forEach((write) => write(batch));
    await batch.commit();
  }
}

const removeDoc = (ref: DocumentReference): Write => (batch) => batch.delete(ref);
const patchDoc = (ref: DocumentReference, data: Record<string, unknown>): Write => (batch) =>
  batch.update(ref, { ...data, updatedAt: serverTimestamp() });

/** Grupta başka kabul edilmiş üye yoksa grup, içindeki her şeyle silinir. */
async function deleteWholeGroup(groupId: string, members: GroupMember[]): Promise<void> {
  const [items, lists, expenses] = await Promise.all(
    ['items', 'lists', 'expenses'].map((name) => getDocsFromServer(collection(db, 'groups', groupId, name))),
  );
  const notes = await Promise.all(items.docs.map((item) => getDocsFromServer(collection(item.ref, 'notes'))));

  await commitInChunks(
    [...notes.flatMap((snap) => snap.docs), ...items.docs, ...lists.docs, ...expenses.docs].map((d) =>
      removeDoc(d.ref),
    ),
  );
  for (const m of members.filter((member) => member.status === 'pending')) {
    await removeOrLeaveMember(groupId, m.uid);
  }

  const batch = writeBatch(db);
  for (const m of members.filter((member) => member.status === 'accepted')) {
    batch.delete(doc(db, 'groups', groupId, 'members', m.uid));
    batch.delete(doc(db, 'users', m.uid, 'memberships', groupId));
  }
  batch.delete(doc(db, 'groups', groupId));
  await batch.commit();
}

/** Ortak kayıtlar kalır, kullanıcının adı bu kayıtlardan silinir. */
async function anonymizeInGroup(groupId: string, uid: string, members: GroupMember[]): Promise<void> {
  const [items, expenses] = await Promise.all([
    getDocsFromServer(collection(db, 'groups', groupId, 'items')),
    getDocsFromServer(query(collection(db, 'groups', groupId, 'expenses'), where('userId', '==', uid))),
  ]);
  const notes = await Promise.all(
    items.docs.map((item) => getDocsFromServer(query(collection(item.ref, 'notes'), where('userId', '==', uid)))),
  );

  const writes: Write[] = [];
  for (const item of items.docs) {
    const data = item.data() as ListItem;
    // Tek güncelleme olmalı: kurallar aynı paketteki iki değişikliği birleşik görür.
    const patch: Record<string, unknown> = {};
    if (data.createdBy === uid && data.createdByName !== DELETED_USER_NAME) {
      patch.createdByName = DELETED_USER_NAME;
    }
    if (data.assignedToUid === uid) {
      patch.assignedToUid = deleteField();
      patch.assignedToName = deleteField();
    }
    if (Object.keys(patch).length > 0) writes.push(patchDoc(item.ref, patch));
  }
  for (const note of notes.flatMap((snap) => snap.docs)) {
    writes.push(patchDoc(note.ref, { authorName: DELETED_USER_NAME, authorUsername: DELETED_USERNAME }));
  }
  for (const expense of expenses.docs) {
    writes.push(patchDoc(expense.ref, { payerName: DELETED_USER_NAME }));
  }
  for (const m of members) {
    if (m.uid !== uid && m.invitedBy === uid) {
      writes.push(
        patchDoc(doc(db, 'users', m.uid, 'memberships', groupId), { invitedByName: DELETED_USER_NAME }),
      );
    }
  }
  await commitInChunks(writes);
}

async function leaveGroupForDeletion(groupId: string, uid: string): Promise<void> {
  const ownMember = await getDocFromServer(doc(db, 'groups', groupId, 'members', uid));
  if (!ownMember.exists() || (ownMember.data() as GroupMember).status !== 'accepted') {
    await removeOrLeaveMember(groupId, uid);
    return;
  }

  const isAdmin = (ownMember.data() as GroupMember).role === 'admin';
  const snap = await getDocsFromServer(collection(db, 'groups', groupId, 'members'));
  const members = snap.docs.map((d) => d.data() as GroupMember);
  const others = members.filter((m) => m.uid !== uid && m.status === 'accepted');

  if (others.length === 0 && isAdmin) {
    await deleteWholeGroup(groupId, members);
    return;
  }

  await anonymizeInGroup(groupId, uid, members);
  // Grup yöneticisiz kalmasın: en eski üye yönetici olur.
  if (isAdmin && !others.some((m) => m.role === 'admin')) {
    const [next] = [...others].sort(
      (a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0),
    );
    await updateMemberRole(groupId, next.uid, 'admin');
  }
  await removeOrLeaveMember(groupId, uid);
}

/** Yarıda kalırsa tekrar çağrılabilir: profil ve giriş hesabı en son silinir. */
export async function deleteAccountData(profile: Pick<UserPrivate, 'uid' | 'username'>): Promise<void> {
  const { uid, username } = profile;
  try {
    const snap = await getDocsFromServer(collection(db, 'users', uid, 'memberships'));
    for (const d of snap.docs) {
      await leaveGroupForDeletion((d.data() as UserMembership).groupId, uid);
    }
    const blocks = await getDocsFromServer(collection(db, 'users', uid, 'blocks'));
    await commitInChunks(blocks.docs.map((d) => removeDoc(d.ref)));
    const batch = writeBatch(db);
    batch.delete(doc(db, 'usernames', username));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

export async function hasRecentLogin(user: User): Promise<boolean> {
  // İki zaman da sunucudan gelir; telefonun saati yanlış olsa da doğru çalışır.
  const token = await user.getIdTokenResult(true);
  return Date.parse(token.issuedAtTime) - Date.parse(token.authTime) < RECENT_LOGIN_MS;
}

/** Kullanıcı Apple onayından vazgeçerse false döner. */
export async function deleteAccount(user: User, profile: UserPrivate): Promise<boolean> {
  let appleCode: string | null = null;
  if (usesAppleSignIn(user)) {
    const result = await reauthenticateWithApple(user);
    if (!result) return false;
    appleCode = result.authorizationCode;
  }
  if (!(await hasRecentLogin(user))) {
    throw new Error('Güvenlik için çıkış yapıp tekrar girin, ardından hesabınızı hemen silin.');
  }
  await deleteAccountData(profile);
  if (appleCode) {
    // İzin kaldırılamazsa hesap silme yine de tamamlanmalı.
    await revokeAppleAccess(user, appleCode).catch((error) => console.warn(error));
  }
  try {
    await deleteUser(user);
    return true;
  } catch {
    throw new Error('Verileriniz silindi ama giriş hesabınız silinemedi. İnternet bağlantınızı kontrol edin.');
  }
}
