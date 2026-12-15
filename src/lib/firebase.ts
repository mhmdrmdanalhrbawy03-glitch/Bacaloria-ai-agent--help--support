import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AnnouncementCtaTarget,
  AnnouncementDisplayMode,
  AnnouncementTone,
  ChatMessageItem,
  ChatModelId,
  ConversationSummary,
  FeedbackCategory,
  FeedbackEntryItem,
  FeedbackStatus,
  FeedbackType,
  GroundingSource,
  PlatformAnnouncementItem,
  PlatformRatingItem,
  PlatformRatingStatus,
  SupportChatAttachment,
  SupportChatMessageItem,
  SupportThreadItem,
  SupportTicketCategory,
  SupportTicketItem,
  SupportTicketStatus,
  UserProfileSummary,
  WorkspaceMode,
} from '../types/chat';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function resolveUserPhotoUrl(user: User | null | undefined): string | undefined {
  if (!user) return undefined;
  const direct = typeof user.photoURL === 'string' ? user.photoURL.trim() : '';
  if (direct) return direct.slice(0, 500);
  const providerPhoto = user.providerData?.find((p) => typeof p?.photoURL === 'string' && p.photoURL.trim())?.photoURL?.trim();
  return providerPhoto ? providerPhoto.slice(0, 500) : undefined;
}

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

function toSafeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 128) || `id_${Date.now()}`;
}

function parseTimestampMs(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function parseOptionalTimestampMs(val: unknown): number | undefined {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return undefined;
}

export async function syncUserProfile(user: User, preferredModel: ChatModelId = 'gemini-3.5-flash-lite') {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'مستخدم').slice(0, 120);
    const email = (user.email || '').slice(0, 200);
    const photoURL = resolveUserPhotoUrl(user);

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        preferredModel,
        conversationCount: 0,
        messageCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(userRef, payload);
    } else {
      const existingData = snap.data();
      const updatePayload: Record<string, unknown> = {
        displayName,
        preferredModel: existingData.preferredModel || preferredModel,
        updatedAt: serverTimestamp(),
      };
      if (typeof existingData.conversationCount !== 'number') {
        updatePayload.conversationCount = 0;
      }
      if (typeof existingData.messageCount !== 'number') {
        updatePayload.messageCount = 0;
      }
      if (photoURL) updatePayload.photoURL = photoURL;
      await updateDoc(userRef, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }
}

export async function syncUserUsageCountsIfNeeded(
  uid: string,
  activeConversationCount: number,
  estimatedUserMessageCount: number
): Promise<void> {
  const safeUid = toSafeId(uid);
  const userRef = doc(db, 'users', safeUid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const curConv = typeof data.conversationCount === 'number' ? data.conversationCount : 0;
    const curMsg = typeof data.messageCount === 'number' ? data.messageCount : 0;
    const nextConv = Math.max(curConv, Math.min(100000, Math.floor(activeConversationCount)));
    const nextMsg = Math.max(curMsg, Math.min(1000000, Math.floor(estimatedUserMessageCount)));

    if (
      typeof data.conversationCount !== 'number' ||
      typeof data.messageCount !== 'number' ||
      nextConv > curConv ||
      nextMsg > curMsg
    ) {
      await updateDoc(userRef, {
        conversationCount: nextConv,
        messageCount: nextMsg,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking background sync
  }
}

export async function createConversationDoc(
  uid: string,
  conversationId: string,
  title: string,
  mode: WorkspaceMode,
  model: string,
  preview: string
): Promise<void> {
  const safeId = toSafeId(conversationId);
  const path = `conversations/${safeId}`;
  try {
    await setDoc(doc(db, 'conversations', safeId), {
      ownerId: uid,
      title: (title.trim() || 'محادثة جديدة').slice(0, 160),
      mode,
      model: model.slice(0, 64),
      messageCount: 0,
      lastMessagePreview: preview.slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'users', toSafeId(uid)), {
        conversationCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if profile doc hasn't finished initial write
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateConversationDoc(
  conversationId: string,
  patch: {
    title?: string;
    mode?: WorkspaceMode;
    model?: string;
    messageCount?: number;
    lastMessagePreview?: string;
  }
): Promise<void> {
  const safeId = toSafeId(conversationId);
  const path = `conversations/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof patch.title === 'string') {
      payload.title = (patch.title.trim() || 'محادثة').slice(0, 160);
    }
    if (patch.mode) payload.mode = patch.mode;
    if (typeof patch.model === 'string') payload.model = patch.model.slice(0, 64);
    if (typeof patch.messageCount === 'number') payload.messageCount = Math.max(0, Math.min(10000, Math.floor(patch.messageCount)));
    if (typeof patch.lastMessagePreview === 'string') payload.lastMessagePreview = patch.lastMessagePreview.slice(0, 240);

    await updateDoc(doc(db, 'conversations', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveMessageDoc(
  conversationId: string,
  uid: string,
  message: ChatMessageItem
): Promise<void> {
  const safeConvId = toSafeId(conversationId);
  const safeMsgId = toSafeId(message.id);
  const path = `conversations/${safeConvId}/messages/${safeMsgId}`;

  try {
    const attachmentNames = message.attachmentNames
      .slice(0, 6)
      .map((s) => String(s).slice(0, 300));
    const sources = message.sources
      .slice(0, 8)
      .map((s) => `${s.title} | ${s.uri}`.slice(0, 300));

    const payload: Record<string, unknown> = {
      ownerId: uid,
      conversationId: safeConvId,
      role: message.role,
      content: message.content.slice(0, 32000),
      mode: message.mode,
      modelUsed: (message.modelUsed || 'gemini-4-hydrogen').slice(0, 64),
      attachmentNames,
      sources,
      mediaType: message.mediaType || 'none',
      createdAt: serverTimestamp(),
    };

    if (message.mediaCaption) {
      payload.mediaCaption = message.mediaCaption.slice(0, 300);
    }

    await setDoc(doc(db, 'conversations', safeConvId, 'messages', safeMsgId), payload);
    if (message.role === 'user') {
      try {
        await updateDoc(doc(db, 'users', toSafeId(uid)), {
          messageCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore non-critical counter update error
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteConversationDoc(conversationId: string, uid: string): Promise<void> {
  const safeConvId = toSafeId(conversationId);
  const messagesPath = `conversations/${safeConvId}/messages`;
  try {
    const q = query(
      collection(db, messagesPath),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      await deleteDoc(d.ref);
    }
    await deleteDoc(doc(db, 'conversations', safeConvId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `conversations/${safeConvId}`);
  }
}

export function subscribeUserConversations(
  uid: string,
  onData: (conversations: ConversationSummary[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const convPath = 'conversations';
  const q = query(
    collection(db, convPath),
    where('ownerId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ConversationSummary[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || uid),
          title: String(data.title || 'محادثة'),
          mode: (data.mode as WorkspaceMode) || 'chat',
          model: String(data.model || 'gemini-4-hydrogen'),
          messageCount: Number(data.messageCount || 0),
          lastMessagePreview: String(data.lastMessagePreview || ''),
          createdAtMs: parseTimestampMs(data.createdAt),
          updatedAtMs: parseTimestampMs(data.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, convPath);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function fetchConversationMessages(
  conversationId: string,
  uid: string
): Promise<ChatMessageItem[]> {
  const safeConvId = toSafeId(conversationId);
  const messagesPath = `conversations/${safeConvId}/messages`;
  try {
    const q = query(
      collection(db, messagesPath),
      where('ownerId', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    const msgs: ChatMessageItem[] = snap.docs.map((d) => {
      const data = d.data();
      const rawSources = Array.isArray(data.sources) ? data.sources : [];
      const sources: GroundingSource[] = rawSources.map((entry: unknown) => {
        const str = String(entry || '');
        const sep = str.lastIndexOf(' | ');
        if (sep > 0) {
          return { title: str.slice(0, sep), uri: str.slice(sep + 3) };
        }
        return { title: str, uri: str };
      });
      return {
        id: d.id,
        role: data.role === 'assistant' ? 'assistant' : 'user',
        content: String(data.content || ''),
        mode: (data.mode as WorkspaceMode | 'voice') || 'chat',
        modelUsed: String(data.modelUsed || 'gemini-4-hydrogen'),
        attachmentNames: Array.isArray(data.attachmentNames)
          ? data.attachmentNames.map((s: unknown) => String(s))
          : [],
        sources,
        mediaType: (data.mediaType as 'none' | 'image' | 'video' | 'audio') || 'none',
        mediaCaption: typeof data.mediaCaption === 'string' ? data.mediaCaption : undefined,
        createdAtMs: parseTimestampMs(data.createdAt),
      };
    });
    msgs.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return msgs;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, messagesPath);
  }
}

export async function createSupportTicket(
  user: User,
  input: {
    category: SupportTicketCategory;
    subject: string;
    message: string;
  }
): Promise<string> {
  const safeId = toSafeId(`ticket_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `supportTickets/${safeId}`;
  try {
    const userName = (user.displayName || user.email?.split('@')[0] || 'مستخدم').slice(0, 120);
    const userEmail = (user.email || '').slice(0, 200);
    await setDoc(doc(db, 'supportTickets', safeId), {
      ownerId: user.uid,
      userName,
      userEmail,
      category: input.category,
      subject: input.subject.trim().slice(0, 160),
      message: input.message.trim().slice(0, 4000),
      status: 'open',
      adminReply: '',
      repliedByEmail: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return safeId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

function mapSupportTicketDoc(id: string, data: Record<string, unknown>): SupportTicketItem {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    userName: String(data.userName || ''),
    userEmail: String(data.userEmail || ''),
    category: (data.category as SupportTicketCategory) || 'question',
    subject: String(data.subject || ''),
    message: String(data.message || ''),
    status: (data.status as SupportTicketStatus) || 'open',
    adminReply: String(data.adminReply || ''),
    repliedByEmail: String(data.repliedByEmail || ''),
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

export function subscribeUserSupportTickets(
  uid: string,
  onData: (tickets: SupportTicketItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'supportTickets';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(30)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapSupportTicketDoc(d.id, d.data()));
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeAllSupportTicketsAdmin(
  onData: (tickets: SupportTicketItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'supportTickets';
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapSupportTicketDoc(d.id, d.data()));
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function replyToSupportTicketAdmin(
  ticketId: string,
  adminEmail: string,
  adminReply: string,
  status: SupportTicketStatus
): Promise<void> {
  const safeId = toSafeId(ticketId);
  const path = `supportTickets/${safeId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', safeId), {
      adminReply: adminReply.trim().slice(0, 4000),
      repliedByEmail: adminEmail.slice(0, 200),
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function closeSupportTicketUser(ticketId: string): Promise<void> {
  const safeId = toSafeId(ticketId);
  const path = `supportTickets/${safeId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', safeId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteSupportTicketAdmin(ticketId: string): Promise<void> {
  const safeId = toSafeId(ticketId);
  const path = `supportTickets/${safeId}`;
  try {
    await deleteDoc(doc(db, 'supportTickets', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeAllUsersAdmin(
  onData: (users: UserProfileSummary[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: UserProfileSummary[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          displayName: String(data.displayName || 'مستخدم'),
          email: String(data.email || ''),
          photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
          preferredModel: String(data.preferredModel || 'gemini-3.5-flash-lite'),
          preferredSubject:
            typeof data.preferredSubject === 'string' ? data.preferredSubject : undefined,
          conversationCount: Number(data.conversationCount || 0),
          messageCount: Number(data.messageCount || 0),
          createdAtMs: parseTimestampMs(data.createdAt),
          updatedAtMs: parseTimestampMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

function mapSupportThreadDoc(id: string, data: Record<string, unknown>): SupportThreadItem {
  return {
    id,
    ownerId: String(data.ownerId || id),
    userName: String(data.userName || 'مستخدم'),
    userEmail: String(data.userEmail || ''),
    userPhotoURL: typeof data.userPhotoURL === 'string' ? data.userPhotoURL : undefined,
    status: (data.status as SupportTicketStatus) || 'open',
    lastMessagePreview: String(data.lastMessagePreview || ''),
    lastSenderRole: data.lastSenderRole === 'admin' ? 'admin' : 'user',
    messageCount: Number(data.messageCount || 0),
    unreadByAdmin: Boolean(data.unreadByAdmin),
    unreadByUser: Boolean(data.unreadByUser),
    adminTyping: Boolean(data.adminTyping),
    adminTypingAtMs: parseOptionalTimestampMs(data.adminTypingAt),
    userTyping: Boolean(data.userTyping),
    userTypingAtMs: parseOptionalTimestampMs(data.userTypingAt),
    adminLastReadAtMs: parseOptionalTimestampMs(data.adminLastReadAt),
    userLastReadAtMs: parseOptionalTimestampMs(data.userLastReadAt),
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

export async function ensureSupportThreadForUser(user: User): Promise<void> {
  const safeId = toSafeId(user.uid);
  const path = `supportThreads/${safeId}`;
  const ref = doc(db, 'supportThreads', safeId);
  try {
    const snap = await getDoc(ref);
    const photoURL = resolveUserPhotoUrl(user);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        ownerId: user.uid,
        userName: (user.displayName || user.email?.split('@')[0] || 'مستخدم').slice(0, 120),
        userEmail: (user.email || '').slice(0, 200),
        status: 'open',
        lastMessagePreview: '',
        lastSenderRole: 'user',
        messageCount: 0,
        unreadByAdmin: false,
        unreadByUser: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        payload.userPhotoURL = photoURL;
      }
      await setDoc(ref, payload);
    } else if (photoURL && snap.data().userPhotoURL !== photoURL) {
      await updateDoc(ref, {
        userPhotoURL: photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function sendSupportChatMessage(params: {
  threadId: string;
  user: User;
  senderRole: 'user' | 'admin';
  text: string;
  attachment?: SupportChatAttachment | null;
}): Promise<void> {
  const safeThreadId = toSafeId(params.threadId);
  const msgId = toSafeId(`smsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const msgPath = `supportThreads/${safeThreadId}/messages/${msgId}`;
  const cleanText = params.text.trim().slice(0, 4000);
  const att = params.attachment || null;

  if (!cleanText && !att) return;

  try {
    if (params.senderRole === 'user') {
      await ensureSupportThreadForUser(params.user);
    }

    const senderName =
      params.senderRole === 'admin'
        ? 'الدعم الفني · الإدارة'
        : (params.user.displayName || params.user.email?.split('@')[0] || 'مستخدم').slice(0, 120);

    const msgPayload: Record<string, unknown> = {
      threadOwnerId: safeThreadId,
      senderId: params.user.uid,
      senderRole: params.senderRole,
      senderName,
      text: cleanText,
      attachmentKind: att ? att.kind : 'none',
      createdAt: serverTimestamp(),
    };

    if (att) {
      msgPayload.attachmentName = att.name.slice(0, 160);
      msgPayload.attachmentMimeType = att.mimeType.slice(0, 100);
      msgPayload.attachmentDataUrl = att.dataUrl.slice(0, 520000);
    }

    await setDoc(doc(db, 'supportThreads', safeThreadId, 'messages', msgId), msgPayload);

    const preview =
      cleanText ||
      (att?.kind === 'image'
        ? '📷 صورة مرفقة'
        : att?.kind === 'audio'
          ? '🎤 رسالة صوتية'
          : `📎 ملف: ${att?.name || 'مرفق'}`);

    const threadPatch: Record<string, unknown> = {
      lastMessagePreview: preview.slice(0, 240),
      lastSenderRole: params.senderRole,
      messageCount: increment(1),
      status: params.senderRole === 'admin' ? 'replied' : 'open',
      unreadByAdmin: params.senderRole === 'user',
      unreadByUser: params.senderRole === 'admin',
      ...(params.senderRole === 'admin'
        ? { adminTyping: false, adminLastReadAt: serverTimestamp() }
        : { userTyping: false, userLastReadAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
    };

    if (params.senderRole === 'user') {
      threadPatch.userName = (params.user.displayName || params.user.email?.split('@')[0] || 'مستخدم').slice(0, 120);
      const photoURL = resolveUserPhotoUrl(params.user);
      if (photoURL) {
        threadPatch.userPhotoURL = photoURL;
      }
    }

    await updateDoc(doc(db, 'supportThreads', safeThreadId), threadPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, msgPath);
  }
}

export async function markSupportThreadRead(threadId: string, role: 'user' | 'admin'): Promise<void> {
  const safeId = toSafeId(threadId);
  const path = `supportThreads/${safeId}`;
  try {
    await updateDoc(doc(db, 'supportThreads', safeId), {
      ...(role === 'admin'
        ? { unreadByAdmin: false, adminLastReadAt: serverTimestamp() }
        : { unreadByUser: false, userLastReadAt: serverTimestamp() }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function setSupportThreadTyping(
  threadId: string,
  role: 'user' | 'admin',
  isTyping: boolean
): Promise<void> {
  const safeId = toSafeId(threadId);
  const ref = doc(db, 'supportThreads', safeId);
  try {
    if (role === 'admin') {
      await updateDoc(ref, {
        adminTyping: isTyping,
        ...(isTyping ? { adminTypingAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        unreadByUser: false,
        userTyping: isTyping,
        ...(isTyping ? { userTypingAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking live typing heartbeat
  }
}

export async function updateSupportThreadStatusAdmin(
  threadId: string,
  status: SupportTicketStatus
): Promise<void> {
  const safeId = toSafeId(threadId);
  const path = `supportThreads/${safeId}`;
  try {
    await updateDoc(doc(db, 'supportThreads', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeSupportThread(
  threadId: string,
  onData: (thread: SupportThreadItem | null) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const safeId = toSafeId(threadId);
  const path = `supportThreads/${safeId}`;
  return onSnapshot(
    doc(db, 'supportThreads', safeId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(mapSupportThreadDoc(snap.id, snap.data()));
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeUserSupportThread(
  uid: string,
  onData: (thread: SupportThreadItem | null) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  return subscribeSupportThread(uid, onData, onError);
}

export function subscribeAllSupportThreadsAdmin(
  onData: (threads: SupportThreadItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'supportThreads';
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapSupportThreadDoc(d.id, d.data()));
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeSupportThreadMessages(
  threadId: string,
  onData: (messages: SupportChatMessageItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const safeId = toSafeId(threadId);
  const path = `supportThreads/${safeId}/messages`;
  const q = query(
    collection(db, path),
    where('threadOwnerId', '==', safeId),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const msgs: SupportChatMessageItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          threadOwnerId: String(data.threadOwnerId || safeId),
          senderId: String(data.senderId || ''),
          senderRole: data.senderRole === 'admin' ? 'admin' : 'user',
          senderName: String(data.senderName || 'مستخدم'),
          text: String(data.text || ''),
          attachmentKind:
            data.attachmentKind === 'image' ||
            data.attachmentKind === 'audio' ||
            data.attachmentKind === 'file'
              ? data.attachmentKind
              : 'none',
          attachmentName:
            typeof data.attachmentName === 'string' ? data.attachmentName : undefined,
          attachmentMimeType:
            typeof data.attachmentMimeType === 'string' ? data.attachmentMimeType : undefined,
          attachmentDataUrl:
            typeof data.attachmentDataUrl === 'string' ? data.attachmentDataUrl : undefined,
          createdAtMs: parseTimestampMs(data.createdAt),
        };
      });
      msgs.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(msgs);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

function mapPlatformRatingDoc(id: string, data: Record<string, unknown>): PlatformRatingItem {
  const rawStatus = data.status;
  const status: PlatformRatingStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'pending'
      ? rawStatus
      : 'pending';
  return {
    id,
    uid: String(data.uid || id),
    userName: String(data.userName || 'طالب'),
    userPhotoURL: typeof data.userPhotoURL === 'string' ? data.userPhotoURL : undefined,
    rating: Math.max(1, Math.min(5, Number(data.rating || 5))),
    comment: String(data.comment || ''),
    status,
    adminNote: typeof data.adminNote === 'string' ? data.adminNote : undefined,
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

export async function submitPlatformRating(
  user: User,
  rating: number,
  comment: string
): Promise<void> {
  const safeId = toSafeId(user.uid);
  const path = `platformRatings/${safeId}`;
  const ref = doc(db, 'platformRatings', safeId);
  const clampedRating = Math.max(1, Math.min(5, Math.round(rating)));
  const cleanComment = comment.trim().slice(0, 600);
  const userName = (user.displayName || user.email?.split('@')[0] || 'طالب').slice(0, 120);
  const userPhotoURL = resolveUserPhotoUrl(user);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        userName,
        rating: clampedRating,
        comment: cleanComment,
        status: 'pending',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (userPhotoURL) payload.userPhotoURL = userPhotoURL;
      await setDoc(ref, payload);
    } else {
      const patch: Record<string, unknown> = {
        userName,
        rating: clampedRating,
        comment: cleanComment,
        status: 'pending',
        adminNote: '',
        updatedAt: serverTimestamp(),
      };
      if (userPhotoURL) patch.userPhotoURL = userPhotoURL;
      await updateDoc(ref, patch);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeApprovedPlatformRatings(
  onData: (ratings: PlatformRatingItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'platformRatings';
  const q = query(
    collection(db, path),
    where('status', '==', 'approved'),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapPlatformRatingDoc(d.id, d.data()));
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeUserPlatformRating(
  uid: string,
  onData: (rating: PlatformRatingItem | null) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const safeId = toSafeId(uid);
  const path = `platformRatings/${safeId}`;
  return onSnapshot(
    doc(db, 'platformRatings', safeId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(mapPlatformRatingDoc(snap.id, snap.data()));
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeAllPlatformRatingsAdmin(
  onData: (ratings: PlatformRatingItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'platformRatings';
  const q = query(collection(db, path), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapPlatformRatingDoc(d.id, d.data()));
      list.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return b.updatedAtMs - a.updatedAtMs;
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function moderatePlatformRatingAdmin(
  ratingId: string,
  status: PlatformRatingStatus,
  adminNote = ''
): Promise<void> {
  const safeId = toSafeId(ratingId);
  const path = `platformRatings/${safeId}`;
  try {
    await updateDoc(doc(db, 'platformRatings', safeId), {
      status,
      adminNote: adminNote.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePlatformRatingAdmin(ratingId: string): Promise<void> {
  const safeId = toSafeId(ratingId);
  const path = `platformRatings/${safeId}`;
  try {
    await deleteDoc(doc(db, 'platformRatings', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function mapFeedbackEntryDoc(id: string, data: Record<string, unknown>): FeedbackEntryItem {
  return {
    id,
    ownerId: String(data.ownerId || ''),
    userName: String(data.userName || 'مستخدم'),
    userEmail: String(data.userEmail || ''),
    type: data.type === 'complaint' ? 'complaint' : 'suggestion',
    category:
      data.category === 'general_suggestion' ||
      data.category === 'technical_issue' ||
      data.category === 'content_issue' ||
      data.category === 'other'
        ? data.category
        : undefined,
    subject: String(data.subject || ''),
    details: String(data.details || ''),
    attachmentKind:
      data.attachmentKind === 'image' || data.attachmentKind === 'file'
        ? data.attachmentKind
        : 'none',
    attachmentName: typeof data.attachmentName === 'string' ? data.attachmentName : undefined,
    attachmentDataUrl:
      typeof data.attachmentDataUrl === 'string' ? data.attachmentDataUrl : undefined,
    status:
      data.status === 'reviewed' || data.status === 'resolved'
        ? data.status
        : 'new',
    adminNote: String(data.adminNote || ''),
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

export async function createFeedbackEntry(
  user: User,
  input: {
    type: FeedbackType;
    category?: FeedbackCategory;
    subject: string;
    details: string;
    attachment?: {
      kind: 'image' | 'file';
      name: string;
      dataUrl: string;
    } | null;
  }
): Promise<string> {
  const safeId = toSafeId(`fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `feedbackEntries/${safeId}`;
  try {
    const userName = (user.displayName || user.email?.split('@')[0] || 'طالب').slice(0, 120);
    const userEmail = (user.email || '').slice(0, 200);
    const payload: Record<string, unknown> = {
      ownerId: user.uid,
      userName,
      userEmail,
      type: input.type,
      subject: input.subject.trim().slice(0, 160),
      details: input.details.trim().slice(0, 2500),
      status: 'new',
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.category) {
      payload.category = input.category;
    }
    if (input.attachment) {
      payload.attachmentKind = input.attachment.kind;
      payload.attachmentName = input.attachment.name.slice(0, 160);
      payload.attachmentDataUrl = input.attachment.dataUrl.slice(0, 520000);
    } else {
      payload.attachmentKind = 'none';
    }
    await setDoc(doc(db, 'feedbackEntries', safeId), payload);
    return safeId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeUserFeedbackEntries(
  uid: string,
  onData: (entries: FeedbackEntryItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'feedbackEntries';
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapFeedbackEntryDoc(d.id, d.data()));
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeAllFeedbackEntriesAdmin(
  onData: (entries: FeedbackEntryItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'feedbackEntries';
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapFeedbackEntryDoc(d.id, d.data()));
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function updateFeedbackEntryAdmin(
  entryId: string,
  status: FeedbackStatus,
  adminNote: string
): Promise<void> {
  const safeId = toSafeId(entryId);
  const path = `feedbackEntries/${safeId}`;
  try {
    await updateDoc(doc(db, 'feedbackEntries', safeId), {
      status,
      adminNote: adminNote.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFeedbackEntryAdmin(entryId: string): Promise<void> {
  const safeId = toSafeId(entryId);
  const path = `feedbackEntries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'feedbackEntries', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

const VALID_ANNOUNCEMENT_MODES: AnnouncementDisplayMode[] = ['banner', 'notification', 'both'];
const VALID_ANNOUNCEMENT_TONES: AnnouncementTone[] = ['cosmic', 'emerald', 'amber', 'rose', 'sky'];
const VALID_ANNOUNCEMENT_TARGETS: AnnouncementCtaTarget[] = [
  'none',
  'home',
  'financial_literacy',
  'features',
  'docs',
  'support',
  'ratings',
  'feedback',
  'faq',
];

function mapPlatformAnnouncementDoc(
  id: string,
  data: Record<string, unknown>
): PlatformAnnouncementItem {
  const rawMode = data.displayMode as AnnouncementDisplayMode;
  const rawTone = data.tone as AnnouncementTone;
  const rawTarget = data.ctaTarget as AnnouncementCtaTarget;
  return {
    id,
    title: String(data.title || ''),
    message: String(data.message || ''),
    displayMode: VALID_ANNOUNCEMENT_MODES.includes(rawMode) ? rawMode : 'both',
    tone: VALID_ANNOUNCEMENT_TONES.includes(rawTone) ? rawTone : 'cosmic',
    badgeLabel: String(data.badgeLabel || ''),
    ctaLabel: String(data.ctaLabel || ''),
    ctaTarget: VALID_ANNOUNCEMENT_TARGETS.includes(rawTarget) ? rawTarget : 'none',
    isPinned: Boolean(data.isPinned),
    isActive: Boolean(data.isActive),
    createdByEmail: String(data.createdByEmail || ''),
    createdAtMs: parseTimestampMs(data.createdAt),
    updatedAtMs: parseTimestampMs(data.updatedAt),
  };
}

function sortPlatformAnnouncements(items: PlatformAnnouncementItem[]): PlatformAnnouncementItem[] {
  return [...items].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return b.updatedAtMs - a.updatedAtMs;
  });
}

export function subscribeActivePlatformAnnouncements(
  onData: (items: PlatformAnnouncementItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'platformAnnouncements';
  const q = query(collection(db, path), where('isActive', '==', true), limit(20));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = sortPlatformAnnouncements(
        snapshot.docs.map((d) => mapPlatformAnnouncementDoc(d.id, d.data()))
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export function subscribeAllPlatformAnnouncementsAdmin(
  onData: (items: PlatformAnnouncementItem[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const path = 'platformAnnouncements';
  const q = query(collection(db, path), limit(60));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = sortPlatformAnnouncements(
        snapshot.docs.map((d) => mapPlatformAnnouncementDoc(d.id, d.data()))
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    }
  );
}

export async function savePlatformAnnouncementAdmin(
  adminEmail: string,
  input: {
    title: string;
    message: string;
    displayMode: AnnouncementDisplayMode;
    tone: AnnouncementTone;
    badgeLabel?: string;
    ctaLabel?: string;
    ctaTarget: AnnouncementCtaTarget;
    isPinned: boolean;
    isActive: boolean;
  },
  existingId?: string
): Promise<string> {
  const safeId = toSafeId(
    existingId || `ann_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const path = `platformAnnouncements/${safeId}`;
  const cleanTitle = input.title.trim().slice(0, 120);
  const cleanMessage = input.message.trim().slice(0, 500);
  const cleanBadge = (input.badgeLabel || '').trim().slice(0, 40);
  const cleanCtaLabel =
    input.ctaTarget === 'none' ? '' : (input.ctaLabel || '').trim().slice(0, 40);

  if (cleanTitle.length < 2 || cleanMessage.length < 2) {
    throw new Error('يرجى إدخال عنوان ونص واضحين للإعلان أو الإشعار.');
  }

  try {
    if (existingId) {
      await updateDoc(doc(db, 'platformAnnouncements', safeId), {
        title: cleanTitle,
        message: cleanMessage,
        displayMode: input.displayMode,
        tone: input.tone,
        badgeLabel: cleanBadge,
        ctaLabel: cleanCtaLabel,
        ctaTarget: input.ctaTarget,
        isPinned: Boolean(input.isPinned),
        isActive: Boolean(input.isActive),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'platformAnnouncements', safeId), {
        title: cleanTitle,
        message: cleanMessage,
        displayMode: input.displayMode,
        tone: input.tone,
        badgeLabel: cleanBadge,
        ctaLabel: cleanCtaLabel,
        ctaTarget: input.ctaTarget,
        isPinned: Boolean(input.isPinned),
        isActive: Boolean(input.isActive),
        createdByEmail: adminEmail.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return safeId;
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePlatformAnnouncementAdmin(
  id: string,
  patch: { isActive?: boolean; isPinned?: boolean }
): Promise<void> {
  const safeId = toSafeId(id);
  const path = `platformAnnouncements/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (typeof patch.isActive === 'boolean') payload.isActive = patch.isActive;
    if (typeof patch.isPinned === 'boolean') payload.isPinned = patch.isPinned;
    await updateDoc(doc(db, 'platformAnnouncements', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePlatformAnnouncementAdmin(id: string): Promise<void> {
  const safeId = toSafeId(id);
  const path = `platformAnnouncements/${safeId}`;
  try {
    await deleteDoc(doc(db, 'platformAnnouncements', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

