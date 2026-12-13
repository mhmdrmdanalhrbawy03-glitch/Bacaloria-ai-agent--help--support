import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  X,
  GraduationCap,
  Pencil,
  Check,
} from 'lucide-react';
import type { ConversationSummary } from '../types/chat';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
}

const MODE_LABELS: Record<string, string> = {
  chat: 'دردشة عامة',
  baccalaureate: 'بكالوريا',
};

function ModeIcon({ mode }: { mode: string }) {
  if (mode === 'baccalaureate') return <GraduationCap className="w-4 h-4 shrink-0" />;
  return <MessageSquare className="w-4 h-4 shrink-0" />;
}

function formatRelativeTime(ms: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return 'الآن';
  if (diffMin < 60) return `منذ ${diffMin} د`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `منذ ${diffHours} س`;
  const diffDays = Math.floor(diffHours / 24);
  return `منذ ${diffDays} ي`;
}

export function Sidebar({
  isOpen,
  onClose,
  user,
  authReady,
  isSigningIn,
  onSignIn,
  onSignOut,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onRenameConversation,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filtered = searchQuery.trim()
    ? conversations.filter(
        (c) =>
          c.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.lastMessagePreview.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : conversations;

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-40 w-72 bg-slate-50 dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : 'translate-x-full lg:hidden'
        }`}
      >
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                <circle cx="12" cy="12" r="2.5" fill="currentColor" />
              </svg>
            </div>
            <span className="font-bold text-base text-slate-900 dark:text-slate-100 truncate">
              مُعِين AI
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onNewConversation();
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors whitespace-nowrap shadow-xs"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>محادثة جديدة</span>
          </button>

          {user && conversations.length > 0 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في المحادثات..."
                className="w-full pr-9 pl-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
              />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {!authReady ? (
            <div className="space-y-2 py-2">
              <div className="h-11 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
              <div className="h-11 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
              <div className="h-11 rounded-lg bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
            </div>
          ) : !user ? (
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-center space-y-3 mt-2">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                سجّل الدخول بحساب Google لحفظ جميع محادثاتك ودروسك تلقائياً والرجوع إليها من أي جهاز.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-medium transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>{isSigningIn ? 'جاري تسجيل الدخول...' : 'تسجيل الدخول بـ Google'}</span>
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {searchQuery ? 'لا توجد نتائج مطابقة لبحثك.' : 'لا توجد محادثات محفوظة بعد. ابدأ أول سؤال الآن.'}
              </p>
            </div>
          ) : (
            filtered.map((conv) => {
              const isActive = conv.id === activeConversationId;
              const isEditing = editingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={`group rounded-xl transition-colors ${
                    isActive
                      ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-950 dark:text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {isEditing ? (
                    <div className="p-2 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename(conv.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="flex-1 min-w-0 px-2 py-1 text-xs rounded bg-white dark:bg-slate-950 border border-teal-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(conv.id)}
                        className="p-1.5 rounded text-teal-700 dark:text-teal-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                        aria-label="حفظ الاسم"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 p-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          onClose();
                        }}
                        className="flex-1 min-w-0 text-right flex items-start gap-2.5"
                      >
                        <span className="mt-0.5 text-slate-500 dark:text-slate-400">
                          <ModeIcon mode={conv.mode} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium truncate leading-snug">
                            {conv.title}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>{MODE_LABELS[conv.mode] || 'دردشة'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeTime(conv.updatedAtMs)}</span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(conv.id);
                            setEditingTitle(conv.title);
                          }}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          aria-label="إعادة تسمية"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteConversation(conv.id)}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                          aria-label="حذف المحادثة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          {user ? (
            <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'صورة المستخدم'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'م').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {user.displayName || 'مستخدم مسجل'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-medium transition-colors"
            >
              <LogIn className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span>{isSigningIn ? 'جاري الاتصال...' : 'تسجيل الدخول لحفظ المحادثات'}</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
