import { useEffect, useState, type ReactNode } from 'react';

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  alt?: string;
  sizeClass?: string;
  textClass?: string;
  className?: string;
  fallbackIcon?: ReactNode;
}

const AVATAR_GRADIENTS = [
  'from-[#5028E0] to-[#744BF7]',
  'from-[#0EA5E9] to-[#2563EB]',
  'from-[#10B981] to-[#059669]',
  'from-[#8B5CF6] to-[#6D28D9]',
  'from-[#F59E0B] to-[#D97706]',
  'from-[#EC4899] to-[#DB2777]',
];

function isProxyEligibleGoogleUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return /^(?:[a-z0-9-]+\.)*(?:googleusercontent\.com|ggpht\.com|gstatic\.com)$/i.test(
      parsed.hostname
    );
  } catch {
    return false;
  }
}

function pickGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

export function UserAvatar({
  src,
  name,
  alt,
  sizeClass = 'w-8 h-8',
  textClass = 'text-xs',
  className = '',
  fallbackIcon,
}: UserAvatarProps) {
  const cleanSrc =
    typeof src === 'string' && /^(?:https?:\/\/|data:image\/)/i.test(src.trim())
      ? src.trim()
      : '';

  const [stage, setStage] = useState<'direct' | 'proxy' | 'fallback'>(
    cleanSrc ? 'direct' : 'fallback'
  );

  useEffect(() => {
    setStage(cleanSrc ? 'direct' : 'fallback');
  }, [cleanSrc]);

  const trimmedName = (name || '').trim();
  const initial = trimmedName ? Array.from(trimmedName)[0]?.toUpperCase() || 'م' : '';
  const gradient = pickGradient(trimmedName || 'moeen');
  const displayAlt = alt || trimmedName || 'صورة المستخدم';

  if (stage !== 'fallback' && cleanSrc) {
    const activeSrc =
      stage === 'proxy'
        ? `/api/avatar?url=${encodeURIComponent(cleanSrc)}`
        : cleanSrc;

    return (
      <img
        src={activeSrc}
        alt={displayAlt}
        referrerPolicy="no-referrer"
        decoding="async"
        loading="lazy"
        onError={() => {
          if (stage === 'direct' && isProxyEligibleGoogleUrl(cleanSrc)) {
            setStage('proxy');
          } else {
            setStage('fallback');
          }
        }}
        className={`${sizeClass} rounded-full object-cover shrink-0 bg-indigo-100 dark:bg-slate-800 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={displayAlt}
      className={`${sizeClass} rounded-full bg-gradient-to-br ${gradient} text-white font-bold flex items-center justify-center shrink-0 select-none ${textClass} ${className}`}
    >
      {initial || fallbackIcon || 'م'}
    </div>
  );
}
