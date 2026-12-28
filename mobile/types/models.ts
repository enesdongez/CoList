import type { Timestamp } from 'firebase/firestore';

export type ThemeMode = 'light' | 'dark' | 'system';
export type GroupRole = 'admin' | 'member';
export type MembershipStatus = 'pending' | 'accepted';
export type ListType = 'shopping' | 'todo' | 'places' | 'watch' | 'custom';

export interface UserPrivate {
  uid: string;
  email: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  theme: ThemeMode;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface UsernameDirectory {
  uid: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  createdAt?: Timestamp | null;
}

export interface UserMembership {
  groupId: string;
  groupName: string;
  role: GroupRole;
  status: MembershipStatus;
  invitedBy: string;
  invitedByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface GroupMember {
  uid: string;
  username: string;
  fullName: string;
  avatarUrl?: string;
  role: GroupRole;
  status: MembershipStatus;
  invitedBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SharedList {
  id: string;
  title: string;
  type: ListType;
  icon: string;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ListItem {
  id: string;
  listId: string;
  title: string;
  isCompleted: boolean;
  quantity?: string;
  price?: number;
  dueDate?: string;
  assignedToUid?: string;
  assignedToName?: string;
  locationUrl?: string;
  category?: string;
  platform?: string;
  noteCount: number;
  createdBy: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ItemNote {
  id: string;
  itemId: string;
  userId: string;
  authorName: string;
  authorUsername: string;
  content: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Expense {
  id: string;
  userId: string;
  payerName: string;
  createdBy: string;
  listItemId?: string;
  amount: number;
  category: string;
  description?: string;
  date: string;
  monthKey: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BlockedUser {
  uid: string;
  fullName: string;
  createdAt?: Timestamp | null;
}

export type ReportReason = 'abuse' | 'inappropriate' | 'spam' | 'other';

export interface ReportTarget {
  type: 'item' | 'note' | 'member' | 'invite';
  uid: string;
  name: string;
  groupId: string;
  path: string;
  content: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}
