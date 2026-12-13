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
  ChatMessageItem,
  ChatModelId,
  ConversationSummary,
  GroundingSource,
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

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

export async function syncUserProfile(user: User, preferredModel: ChatModelId = 'gemini-3.5-flash-lite') {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  try {
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'مستخدم').slice(0, 120);
    const email = (user.email || '').slice(0, 200);
    const photoURL = user.photoURL ? user.photoURL.slice(0, 500) : undefined;

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        preferredModel,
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
      if (photoURL) updatePayload.photoURL = photoURL;
      await updateDoc(userRef, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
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
      if (user.photoURL) {
        payload.userPhotoURL = user.photoURL.slice(0, 500);
      }
      await setDoc(ref, payload);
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
      updatedAt: serverTimestamp(),
    };

    if (params.senderRole === 'user') {
      threadPatch.userName = (params.user.displayName || params.user.email?.split('@')[0] || 'مستخدم').slice(0, 120);
      if (params.user.photoURL) {
        threadPatch.userPhotoURL = params.user.photoURL.slice(0, 500);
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
      ...(role === 'admin' ? { unreadByAdmin: false } : { unreadByUser: false }),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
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

export function subscribeUserSupportThread(
  uid: string,
  onData: (thread: SupportThreadItem | null) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  const safeId = toSafeId(uid);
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
