export function StopwatchArtwork() {
  return (
    <svg viewBox="0 0 96 96" className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 drop-shadow-sm" aria-hidden="true">
      <defs>
        <linearGradient id="swBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B2AD8" />
          <stop offset="100%" stopColor="#17126E" />
        </linearGradient>
        <linearGradient id="swFace" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E7EBFF" />
        </linearGradient>
        <linearGradient id="swTrail" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FF9E2C" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#FF7A00" />
        </linearGradient>
      </defs>
      {/* Speed trails */}
      <rect x="6" y="34" width="24" height="5" rx="2.5" fill="url(#swTrail)" />
      <rect x="2" y="45" width="26" height="5" rx="2.5" fill="url(#swTrail)" />
      <rect x="8" y="56" width="20" height="5" rx="2.5" fill="url(#swTrail)" />
      {/* Crown & side pushers */}
      <rect x="49" y="13" width="12" height="7" rx="2.5" fill="#1E187C" />
      <rect x="52" y="19" width="6" height="5" fill="#3B2AD8" />
      <rect x="74" y="25" width="7" height="7" rx="2" transform="rotate(35 74 25)" fill="#FF8E26" />
      {/* Main clock */}
      <circle cx="55" cy="53" r="30" fill="url(#swBody)" />
      <circle cx="55" cy="53" r="24" fill="url(#swFace)" />
      {/* Ticks */}
      <circle cx="55" cy="33" r="1.7" fill="#4E38E8" />
      <circle cx="55" cy="73" r="1.7" fill="#4E38E8" />
      <circle cx="35" cy="53" r="1.7" fill="#4E38E8" />
      <circle cx="75" cy="53" r="1.7" fill="#4E38E8" />
      {/* Hands */}
      <path d="M55 53 L55 37" stroke="#2D1FB8" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M55 53 L68 46" stroke="#FF7E1D" strokeWidth="3" strokeLinecap="round" />
      <circle cx="55" cy="53" r="3.5" fill="#FF7E1D" />
    </svg>
  );
}

export function BooksArtwork() {
  return (
    <svg viewBox="0 0 96 96" className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 drop-shadow-sm" aria-hidden="true">
      <defs>
        <linearGradient id="bookViolet" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#9461FF" />
          <stop offset="100%" stopColor="#5C2CE6" />
        </linearGradient>
        <linearGradient id="bookOrange" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFB057" />
          <stop offset="100%" stopColor="#F56E28" />
        </linearGradient>
        <linearGradient id="bookBlue" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#529DFF" />
          <stop offset="100%" stopColor="#2654D8" />
        </linearGradient>
      </defs>
      {/* Bottom blue book */}
      <path d="M16 62 L64 52 L82 65 L34 76 Z" fill="url(#bookBlue)" />
      <path d="M16 62 L34 76 L34 83 L16 69 Z" fill="#1D3EA8" />
      <path d="M34 76 L82 65 L80 72 L34 83 Z" fill="#E8EEFF" />
      {/* Middle orange book */}
      <path d="M14 48 L62 38 L80 51 L32 62 Z" fill="url(#bookOrange)" />
      <path d="M14 48 L32 62 L32 69 L14 55 Z" fill="#C94E14" />
      <path d="M32 62 L80 51 L78 58 L32 69 Z" fill="#FFF3E8" />
      {/* Top violet book */}
      <path d="M18 33 L65 22 L82 35 L35 46 Z" fill="url(#bookViolet)" />
      <path d="M18 33 L35 46 L35 53 L18 40 Z" fill="#461EC4" />
      <path d="M35 46 L82 35 L80 42 L35 53 Z" fill="#F2EEFF" />
      {/* Cover highlight */}
      <path d="M38 30 L59 25 L66 30 L45 35 Z" fill="#FFFFFF" fillOpacity="0.28" />
    </svg>
  );
}

export function HeadphonesArtwork() {
  return (
    <svg viewBox="0 0 96 96" className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 drop-shadow-sm" aria-hidden="true">
      <defs>
        <linearGradient id="hpBand" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="50%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="hpCup" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      {/* Sound waves */}
      <path d="M15 48 Q10 55 15 62" fill="none" stroke="#10B981" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <path d="M81 48 Q86 55 81 62" fill="none" stroke="#10B981" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      {/* Headband */}
      <path d="M24 52 C24 27, 72 27, 72 52" fill="none" stroke="url(#hpBand)" strokeWidth="8.5" strokeLinecap="round" />
      <path d="M32 33 C42 26, 54 26, 64 33" fill="none" stroke="#93C5FD" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
      {/* Left earcup */}
      <rect x="17" y="45" width="14" height="26" rx="7" fill="url(#hpCup)" />
      <rect x="27" y="48" width="6" height="20" rx="3" fill="#0F172A" />
      {/* Right earcup */}
      <rect x="65" y="45" width="14" height="26" rx="7" fill="url(#hpCup)" />
      <rect x="63" y="48" width="6" height="20" rx="3" fill="#0F172A" />
    </svg>
  );
}

export function PdfDocumentArtwork() {
  return (
    <svg viewBox="0 0 96 96" className="w-16 h-16 sm:w-[72px] sm:h-[72px] shrink-0 drop-shadow-sm" aria-hidden="true">
      <defs>
        <linearGradient id="docBack" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="docFront" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* Back sheet */}
      <rect x="30" y="14" width="44" height="58" rx="8" transform="rotate(7 52 43)" fill="url(#docBack)" opacity="0.7" />
      {/* Front sheet */}
      <rect x="22" y="20" width="46" height="60" rx="8" fill="url(#docFront)" />
      {/* Text lines */}
      <rect x="30" y="30" width="26" height="4" rx="2" fill="#E0F2FE" />
      <rect x="30" y="38" width="30" height="3.5" rx="1.75" fill="#BAE6FD" />
      <rect x="30" y="45" width="20" height="3.5" rx="1.75" fill="#BAE6FD" />
      {/* PDF Badge */}
      <rect x="28" y="55" width="34" height="16" rx="5" fill="#FFFFFF" />
      <text
        x="45"
        y="66.5"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill="#1D4ED8"
        fontFamily="system-ui, sans-serif"
      >
        PDF
      </text>
    </svg>
  );
}
