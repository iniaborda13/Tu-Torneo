import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { CoverFraming, SportId } from '../types';
import {
  SPORTS_META,
  getSportDisplayName,
  isValidCoverImage,
  sanitizeCoverFraming,
} from '../utils/sports';

interface SportArtProps {
  sport: SportId;
  customSport?: string;
  coverImage?: string;
  coverFraming?: CoverFraming;
  className?: string;
}

const SPORT_FALLBACK_TONE: Record<SportId, string> = {
  basquet: 'from-[#7C2D12] to-[#1E293B]',
  basquet3x3: 'from-[#0F766E] to-[#1E293B]',
  futbol: 'from-[#0F5132] to-[#1E293B]',
  voley: 'from-[#1E3A5F] to-[#0F172A]',
  hockey: 'from-[#0C4A6E] to-[#1E293B]',
  pesca: 'from-[#115E59] to-[#334155]',
  newcom: 'from-[#334155] to-[#0F766E]',
  kayak: 'from-[#0E7490] to-[#1E293B]',
  tenis: 'from-[#9A3412] to-[#334155]',
  natacion: 'from-[#0369A1] to-[#0F172A]',
  otros: 'from-[#1E293B] to-[#0F766E]',
};

export function SportArt({
  sport,
  customSport,
  coverImage,
  coverFraming,
  className = '',
}: SportArtProps) {
  const safeCustom =
    coverImage && coverImage.trim().length > 0 && isValidCoverImage(coverImage)
      ? coverImage.trim()
      : '';
  const meta = SPORTS_META[sport];
  const displayName = getSportDisplayName(sport, customSport);
  const framing = sanitizeCoverFraming(coverFraming);
  const [customFailed, setCustomFailed] = useState(false);
  const [defaultFailed, setDefaultFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [safeCustom]);

  useEffect(() => {
    setDefaultFailed(false);
  }, [sport]);

  const activeSrc = safeCustom && !customFailed ? safeCustom : meta.image && !defaultFailed ? meta.image : '';
  const activeAlt =
    safeCustom && !customFailed
      ? `Portada de ${displayName}`
      : `Imagen del deporte ${displayName}`;
  const onActiveError = () => {
    if (safeCustom && !customFailed) {
      setCustomFailed(true);
    } else {
      setDefaultFailed(true);
    }
  };

  if (activeSrc) {
    if (framing.fit === 'contain') {
      return (
        <div className={`relative w-full h-full overflow-hidden bg-slate-900 ${className}`}>
          <img
            src={activeSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-45 pointer-events-none select-none"
          />
          <img
            src={activeSrc}
            alt={activeAlt}
            referrerPolicy="no-referrer"
            onError={onActiveError}
            draggable={false}
            className="relative z-10 w-full h-full object-contain select-none"
          />
        </div>
      );
    }

    return (
      <img
        src={activeSrc}
        alt={activeAlt}
        referrerPolicy="no-referrer"
        onError={onActiveError}
        draggable={false}
        style={{
          objectPosition: `${framing.x}% ${framing.y}%`,
          transformOrigin: `${framing.x}% ${framing.y}%`,
          transform: framing.zoom > 1 ? `scale(${framing.zoom})` : undefined,
        }}
        className={`object-cover w-full h-full select-none ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${SPORT_FALLBACK_TONE[sport]} flex flex-col items-center justify-center p-6 text-white relative overflow-hidden ${className}`}
      aria-label={`Categoría ${displayName}`}
    >
      <svg
        className="absolute inset-0 w-full h-full opacity-15"
        viewBox="0 0 400 300"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="200" cy="150" r="95" stroke="currentColor" strokeWidth="1.5" />
        <line x1="200" y1="0" x2="200" y2="300" stroke="currentColor" strokeWidth="1" />
        <rect x="24" y="24" width="352" height="252" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="200" cy="150" r="24" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <Trophy className="w-7 h-7 opacity-90 mb-2 relative z-10" strokeWidth={1.6} aria-hidden="true" />
      <span className="font-display text-2xl font-bold tracking-wide relative z-10 text-center">
        {displayName}
      </span>
    </div>
  );
}
