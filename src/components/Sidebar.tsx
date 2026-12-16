import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Coins,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  History,
  Home,
  LifeBuoy,
  LogIn,
  LogOut,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { resolveUserPhotoUrl } from '../lib/firebase';
import { ADMIN_EMAIL, type ConversationSummary } from '../types/chat';
import { UserAvatar } from './UserAvatar';

export type SidebarTab =
  | 'home'
  | 'studio'
  | 'financial_literacy'
  | 'files'
  | 'docs'
  | 'features'
  | 'ratings'
  | 'feedback'
  | 'faq'
  | 'support'
  | 'admin'
  | 'history'
  | 'settings';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: SidebarTab;
  onSelectTab: (tab: SidebarTab) => void;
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
  activeTab,
  onSelectTab,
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

  const isAdmin = Boolean(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);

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

  const navItems: { id: SidebarTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'الدردشة الرئيسية', icon: Home },
    { id: 'studio', label: 'استوديو الصور والملفات', icon: Wand2 },
    { id: 'financial_literacy', label: 'الثقافة المالية (2 بكالوريا)', icon: Coins },
    { id: 'files', label: 'ملفاتي والوسائط', icon: FolderOpen },
    { id: 'docs', label: 'مواد البكالوريا', icon: FileText },
    { id: 'features', label: 'المميزات', icon: Sparkles },
    { id: 'ratings', label: 'تقييم المنصة', icon: Star },
    { id: 'feedback', label: 'الاقتراحات والشكاوي', icon: MessageSquarePlus },
    { id: 'faq', label: 'الأسئلة الشائعة', icon: HelpCircle },
    { id: 'support', label: 'الدعم الفني', icon: LifeBuoy },
    ...(isAdmin ? [{ id: 'admin' as SidebarTab, label: 'لوحة تحكم الإدارة', icon: ShieldCheck }] : []),
    { id: 'history', label: 'المحادثات السابقة', icon: History },
    { id: 'settings', label: 'الإعدادات', icon: Settings },
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/45 backdrop-blur-[1px] xl:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-40 w-72 bg-white dark:bg-[#11162A] border-l border-indigo-100 dark:border-slate-800/80 flex flex-col transition-transform duration-200 ease-out xl:sticky xl:top-16 xl:h-[calc(100dvh-4rem)] xl:translate-x-0 shrink-0 shadow-2xl xl:shadow-none ${
          isOpen ? 'translate-x-0' : 'translate-x-full xl:hidden'
        }`}
      >
        <div className="p-3.5 border-b border-indigo-100/80 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#5028E0] to-[#744BF7] text-white flex items-center justify-center text-xs font-bold">
              م
            </span>
            <span className="font-bold text-base text-slate-900 dark:text-slate-100">مُعِين AI</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
          <div className="p-3 space-y-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNewConversation();
                onSelectTab('home');
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-l from-[#5028E0] to-[#6B46F6] hover:from-[#4320C7] hover:to-[#5B35EB] text-white text-sm font-semibold transition-all shadow-xs whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>محادثة جديدة</span>
            </button>

            <nav className="space-y-0.5" aria-label="التنقل الجانبي">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      if (window.innerWidth < 1280 && item.id !== 'history') {
                        onClose();
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#EEF0FF] dark:bg-indigo-950/70 text-[#5028E0] dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/70 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#5028E0] dark:text-indigo-300' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Saved Conversations List */}
          <div className="flex-1 flex flex-col min-h-[140px] border-t border-indigo-100/70 dark:border-slate-800/80 px-3 py-2.5">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                سجل المحادثات
              </span>
              {user && conversations.length > 0 && (
                <span className="text-[11px] text-slate-400 tabular-nums">{conversations.length}</span>
              )}
            </div>

            {user && conversations.length > 0 && (
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث في المحادثات..."
                  className="w-full pr-8 pl-3 py-1.5 text-xs rounded-lg bg-[#F4F5FB] dark:bg-slate-900 border border-indigo-100 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            )}

            <div className="space-y-1">
            {!authReady ? (
              <div className="space-y-2 py-1">
                <div className="h-9 rounded-lg bg-indigo-50 dark:bg-slate-800/70 animate-pulse" />
                <div className="h-9 rounded-lg bg-indigo-50 dark:bg-slate-800/70 animate-pulse" />
              </div>
            ) : !user ? (
              <div className="p-3 rounded-2xl border border-indigo-100 dark:border-slate-800 bg-[#F7F8FE] dark:bg-slate-900/70 text-center space-y-2 mt-1">
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  سجّل الدخول بحساب Google لحفظ جميع محادثاتك ودروسك تلقائياً.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-indigo-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#5028E0] dark:text-indigo-400" />
                  <span>{isSigningIn ? 'جاري الدخول...' : 'دخول بـ Google'}</span>
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-5 px-3 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {searchQuery ? 'لا توجد نتائج مطابقة.' : 'لا توجد محادثات محفوظة بعد.'}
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
                        ? 'bg-[#EEF0FF] dark:bg-indigo-950/70 text-[#5028E0] dark:text-indigo-200'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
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
                          className="flex-1 min-w-0 px-2 py-1 text-xs rounded bg-white dark:bg-slate-950 border border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(conv.id)}
                          className="p-1.5 rounded text-indigo-600 dark:text-indigo-400"
                          aria-label="حفظ الاسم"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 p-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onSelectTab('home');
                            onClose();
                          }}
                          className="flex-1 min-w-0 text-right flex items-start gap-2"
                        >
                          <span className="mt-0.5 shrink-0 opacity-75">
                            {conv.mode === 'baccalaureate' ? (
                              <GraduationCap className="w-3.5 h-3.5" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-medium truncate">{conv.title}</div>
                            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                              {formatRelativeTime(conv.updatedAtMs)}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-0.5 opacity-80 xl:opacity-0 xl:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(conv.id);
                              setEditingTitle(conv.title);
                            }}
                            className="p-1 rounded text-slate-400 hover:text-indigo-600"
                            aria-label="إعادة تسمية"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteConversation(conv.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600"
                            aria-label="حذف المحادثة"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
        </div>

        {/* Account & Free Badge */}
        <div className="shrink-0 p-3 border-t border-indigo-100/80 dark:border-slate-800">
          {user ? (
            <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F4F5FB] dark:bg-slate-900 border border-indigo-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar
                  src={resolveUserPhotoUrl(user)}
                  name={user.displayName || user.email}
                  sizeClass="w-8 h-8"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {user.displayName || 'طالب مسجل'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {isAdmin ? 'حساب الإدارة المعتمد' : 'حساب مجاني غير محدود'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="px-3 py-2 rounded-xl bg-[#EEF0FF]/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 text-center">
              <div className="text-xs font-semibold text-[#5028E0] dark:text-indigo-300">
                مجاني بالكامل 100%
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                بدون اشتراكات أو حدود استخدام
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
