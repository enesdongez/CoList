import { collection, deleteDoc, doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { LIMITS } from './constants';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestoreError';
import type { ReportReason, ReportTarget, UserMembership } from '../types/models';

export const REPORT_REASONS: Array<{ value: ReportReason; label: string }> = [
  { value: 'abuse', label: 'Hakaret veya taciz' },
  { value: 'inappropriate', label: 'Uygunsuz içerik' },
  { value: 'spam', label: 'Spam veya istenmeyen davet' },
  { value: 'other', label: 'Diğer' },
];

/** Bildirimleri uygulamadan kimse okuyamaz; Firebase Console'da `reports` altında görünür. */
export async function submitReport(
  reporterUid: string,
  target: ReportTarget,
  reason: ReportReason,
  details: string,
): Promise<void> {
  const ref = doc(collection(db, 'reports'));
  try {
    await setDoc(ref, {
      reporterUid,
      reportedUid: target.uid,
      reportedName: target.name.slice(0, LIMITS.fullNameMax),
      groupId: target.groupId,
      targetType: target.type,
      targetPath: target.path,
      content: target.content.slice(0, LIMITS.noteContentMax),
      reason,
      details: details.trim().slice(0, LIMITS.reportDetailsMax),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ref.path);
  }
}

/** Engellenen kişinin bekleyen davetleri de aynı anda silinir. */
export async function blockUser(
  uid: string,
  target: { uid: string; name: string },
  pendingInvites: UserMembership[],
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'blocks', target.uid), {
    uid: target.uid,
    fullName: target.name.slice(0, LIMITS.fullNameMax),
    createdAt: serverTimestamp(),
  });
  for (const invite of pendingInvites) {
    if (invite.invitedBy !== target.uid) continue;
    batch.delete(doc(db, 'groups', invite.groupId, 'members', uid));
    batch.delete(doc(db, 'users', uid, 'memberships', invite.groupId));
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/blocks/${target.uid}`);
  }
}

export async function unblockUser(uid: string, blockedUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'blocks', blockedUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/blocks/${blockedUid}`);
  }
}
