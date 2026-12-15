import { useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Pin,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AnnouncementCtaTarget,
  AnnouncementDisplayMode,
  AnnouncementTone,
  PlatformAnnouncementItem,
} from '../types/chat';

export const ANNOUNCEMENT_TONE_META: Record<
  AnnouncementTone,
  {
    label: string;
    gradientClass: string;
    borderClass: string;
    accentRingClass: string;
    iconBgClass: string;
    ctaClass: string;
    dotColorClass: string;
  }
> = {
  cosmic: {
    label: 'ملكي بنفسجي (رسمي)',
    gradientClass: 'bg-gradient-to-l from-[#1A0E4D] via-[#3A1CA8] to-[#5B2EFF]',
    borderClass: 'border-indigo-400/30',
    accentRingClass: 'shadow-[0_12px_34px_-12px_rgba(91,46,255,0.55)]',
    iconBgClass: 'bg-white/15 text-amber-300 border border-white/20',
    ctaClass: 'bg-white text-[#24126A] hover:bg-indigo-50',
    dotColorClass: 'bg-violet-500',
  },
  emerald: {
    label: 'أخضر زمردي (تحديث / ميزة)',
    gradientClass: 'bg-gradient-to-l from-[#064E3B] via-[#0F766E] to-[#0D9488]',
    borderClass: 'border-emerald-300/30',
    accentRingClass: 'shadow-[0_12px_34px_-12px_rgba(13,148,136,0.5)]',
    iconBgClass: 'bg-white/15 text-emerald-200 border border-white/20',
    ctaClass: 'bg-white text-[#064E3B] hover:bg-emerald-50',
    dotColorClass: 'bg-emerald-500',
  },
  amber: {
    label: 'ذهبي عنبري (تنبيه امتحان / مراجعة)',
    gradientClass: 'bg-gradient-to-l from-[#78350F] via-[#B45309] to-[#D97706]',
    borderClass: 'border-amber-300/35',
    accentRingClass: 'shadow-[0_12px_34px_-12px_rgba(217,119,6,0.5)]',
    iconBgClass: 'bg-white/15 text-amber-100 border border-white/20',
    ctaClass: 'bg-white text-[#78350F] hover:bg-amber-50',
    dotColorClass: 'bg-amber-500',
  },
  rose: {
    label: 'قرمزي عاجل (إعلان هام)',
    gradientClass: 'bg-gradient-to-l from-[#7F1D1D] via-[#BE123C] to-[#E11D48]',
    borderClass: 'border-rose-300/35',
    accentRingClass: 'shadow-[0_12px_34px_-12px_rgba(225,29,72,0.5)]',
    iconBgClass: 'bg-white/15 text-rose-100 border border-white/20',
    ctaClass: 'bg-white text-[#881337] hover:bg-rose-50',
    dotColorClass: 'bg-rose-500',
  },
  sky: {
    label: 'سماوي مشرق (إرشاد وتوجيه)',
    gradientClass: 'bg-gradient-to-l from-[#0C4A6E] via-[#0369A1] to-[#0284C7]',
    borderClass: 'border-sky-300/35',
    accentRingClass: 'shadow-[0_12px_34px_-12px_rgba(2,132,199,0.5)]',
    iconBgClass: 'bg-white/15 text-sky-100 border border-white/20',
    ctaClass: 'bg-white text-[#0C4A6E] hover:bg-sky-50',
    dotColorClass: 'bg-sky-500',
  },
};

export const ANNOUNCEMENT_MODE_LABELS: Record<AnnouncementDisplayMode, string> = {
  both: 'بانر رئيسي + جرس الإشعارات',
  banner: 'بانر رئيسي في المنصة فقط',
  notification: 'جرس الإشعارات فقط',
};

export const ANNOUNCEMENT_TARGET_LABELS: Record<AnnouncementCtaTarget, string> = {
  none: 'بدون زر انتقال',
  home: 'المساعد الذكي (الرئيسية)',
  financial_literacy: 'مادة الثقافة المالية (2 بكالوريا)',
  features: 'مميزات المنصة',
  docs: 'دليل مواد البكالوريا',
  support: 'الدعم الفني المباشر',
  ratings: 'تقييمات المنصة',
  feedback: 'الاقتراحات والشكاوي',
  faq: 'الأسئلة الشائعة',
};

export function PlatformAnnouncementBannerStrip({
  banners,
  isAdmin = false,
  isPreview = false,
  onNavigate,
  onDismiss,
  onOpenAdminStudio,
}: {
  banners: PlatformAnnouncementItem[];
  isAdmin?: boolean;
  isPreview?: boolean;
  onNavigate?: (target: Exclude<AnnouncementCtaTarget, 'none'>) => void;
  onDismiss?: (banner: PlatformAnnouncementItem) => void;
  onOpenAdminStudio?: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (banners.length === 0) return null;

  const safeIdx = activeIndex >= banners.length ? 0 : activeIndex;
  const current = banners[safeIdx];
  const toneMeta = ANNOUNCEMENT_TONE_META[current.tone] || ANNOUNCEMENT_TONE_META.cosmic;
  const hasCta = current.ctaTarget !== 'none' && current.ctaLabel.trim().length > 0;

  return (
    <section
      aria-label="إعلان المنصة"
      className={`relative shrink-0 overflow-hidden rounded-2xl border text-white ${toneMeta.gradientClass} ${toneMeta.borderClass} ${toneMeta.accentRingClass}`}
    >
      {/* Decorative subtle glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-10 -top-12 w-44 h-44 rounded-full bg-white/10 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1/3 -bottom-14 w-52 h-28 rounded-full bg-sky-300/10 blur-2xl"
      />

      <div className="relative px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
        {/* Right side: Icon + Badge + Title + Message */}
        <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <div
            className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl flex items-center justify-center ${toneMeta.iconBgClass}`}
          >
            {current.isPinned ? (
              <Pin className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            ) : current.displayMode === 'both' ? (
              <Megaphone className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            ) : (
              <BellRing className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {current.badgeLabel.trim() && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 text-[11px] font-bold tracking-tight text-white">
                  <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                  <span>{current.badgeLabel}</span>
                </span>
              )}
              <h2 className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                {current.title}
              </h2>
              {current.isPinned && (
                <span className="text-[11px] font-semibold text-white/80">
                  · مثبت
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-white/90 leading-relaxed line-clamp-2">
              {current.message}
            </p>
          </div>
        </div>

        {/* Left side: CTA + Carousel Nav + Admin Edit + Dismiss */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          {hasCta && (
            <button
              type="button"
              onClick={() => {
                if (!isPreview && current.ctaTarget !== 'none') {
                  onNavigate?.(current.ctaTarget);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shadow-xs transition-all whitespace-nowrap ${toneMeta.ctaClass}`}
            >
              <span>{current.ctaLabel}</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}

          {banners.length > 1 && (
            <div className="inline-flex items-center gap-0.5 rounded-xl bg-black/20 border border-white/15 px-1 py-0.5 text-[11px] tabular-nums">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + banners.length) % banners.length)
                }
                className="p-1 rounded-lg hover:bg-white/15 transition-colors"
                aria-label="الإعلان السابق"
                title="الإعلان السابق"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 font-bold text-white/90">
                {safeIdx + 1}/{banners.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % banners.length)}
                className="p-1 rounded-lg hover:bg-white/15 transition-colors"
                aria-label="الإعلان التالي"
                title="الإعلان التالي"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isAdmin && !isPreview && onOpenAdminStudio && (
            <button
              type="button"
              onClick={onOpenAdminStudio}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/90 transition-colors"
              title="إدارة البانر والإشعارات"
              aria-label="إدارة البانر والإشعارات"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          )}

          {!isPreview && onDismiss && (
            <button
              type="button"
              onClick={() => onDismiss(current)}
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white/90 transition-colors"
              title="إخفاء البانر"
              aria-label="إخفاء البانر"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
