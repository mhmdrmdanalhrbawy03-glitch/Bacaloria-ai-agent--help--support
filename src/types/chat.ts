export type WorkspaceMode = 'chat' | 'baccalaureate';

export type AnswerStyle = 'solve' | 'grade' | 'simplify';

export type BaccalaureateSubject =
  | 'general'
  | 'financial_literacy'
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'philosophy'
  | 'arabic'
  | 'languages'
  | 'history'
  | 'cs';

export type ChatModelId =
  | 'gemini-3.5-flash-lite'
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export const ADMIN_EMAIL = 'njji876554rf@gmail.com';

export interface UserProfileSummary {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  preferredModel: string;
  preferredSubject?: string;
  conversationCount?: number;
  messageCount?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface LocalAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  data: string; // base64 without prefix
  previewUrl?: string; // object/data URL for local image, video, or audio preview
  kind: 'image' | 'video' | 'audio' | 'document';
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: WorkspaceMode | 'voice';
  modelUsed: string;
  attachmentNames: string[];
  sources: GroundingSource[];
  mediaType: 'none' | 'image' | 'video' | 'audio';
  mediaUrl?: string;
  mediaCaption?: string;
  localAttachments?: LocalAttachment[];
  createdAtMs: number;
  isStreaming?: boolean;
}

export interface ConversationSummary {
  id: string;
  ownerId: string;
  title: string;
  mode: WorkspaceMode;
  model: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type SupportTicketCategory = 'bug' | 'question' | 'suggestion' | 'account';
export type SupportTicketStatus = 'open' | 'replied' | 'closed';

export interface SupportTicketItem {
  id: string;
  ownerId: string;
  userName: string;
  userEmail: string;
  category: SupportTicketCategory;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminReply: string;
  repliedByEmail: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type SupportAttachmentKind = 'none' | 'image' | 'audio' | 'file';

export interface SupportChatAttachment {
  kind: Exclude<SupportAttachmentKind, 'none'>;
  name: string;
  mimeType: string;
  dataUrl: string;
  sizeBytes?: number;
}

export interface SupportThreadItem {
  id: string;
  ownerId: string;
  userName: string;
  userEmail: string;
  userPhotoURL?: string;
  status: SupportTicketStatus;
  lastMessagePreview: string;
  lastSenderRole: 'user' | 'admin';
  messageCount: number;
  unreadByAdmin: boolean;
  unreadByUser: boolean;
  adminTyping?: boolean;
  adminTypingAtMs?: number;
  userTyping?: boolean;
  userTypingAtMs?: number;
  adminLastReadAtMs?: number;
  userLastReadAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SupportChatMessageItem {
  id: string;
  threadOwnerId: string;
  senderId: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  text: string;
  attachmentKind: SupportAttachmentKind;
  attachmentName?: string;
  attachmentMimeType?: string;
  attachmentDataUrl?: string;
  createdAtMs: number;
}

export type PlatformRatingStatus = 'pending' | 'approved' | 'rejected';

export interface PlatformRatingItem {
  id: string;
  uid: string;
  userName: string;
  userPhotoURL?: string;
  rating: number;
  comment: string;
  status: PlatformRatingStatus;
  adminNote?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type FeedbackType = 'suggestion' | 'complaint';
export type FeedbackCategory =
  | 'general_suggestion'
  | 'technical_issue'
  | 'content_issue'
  | 'other';
export type FeedbackStatus = 'new' | 'reviewed' | 'resolved';

export interface FeedbackEntryItem {
  id: string;
  ownerId: string;
  userName: string;
  userEmail: string;
  type: FeedbackType;
  category?: FeedbackCategory;
  subject: string;
  details: string;
  attachmentKind?: 'none' | 'image' | 'file';
  attachmentName?: string;
  attachmentDataUrl?: string;
  status: FeedbackStatus;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AnnouncementDisplayMode = 'banner' | 'notification' | 'both';
export type AnnouncementTone = 'cosmic' | 'emerald' | 'amber' | 'rose' | 'sky';
export type AnnouncementCtaTarget =
  | 'none'
  | 'home'
  | 'financial_literacy'
  | 'features'
  | 'docs'
  | 'support'
  | 'ratings'
  | 'feedback'
  | 'faq';

export interface PlatformAnnouncementItem {
  id: string;
  title: string;
  message: string;
  displayMode: AnnouncementDisplayMode;
  tone: AnnouncementTone;
  badgeLabel: string;
  ctaLabel: string;
  ctaTarget: AnnouncementCtaTarget;
  isPinned: boolean;
  isActive: boolean;
  createdByEmail: string;
  createdAtMs: number;
  updatedAtMs: number;
}


