import React, { useState, useEffect } from 'react';
import { Player, Rarity } from '../types';

interface PlayerPortraitProps {
  player: Pick<Player, 'id' | 'name' | 'shortName' | 'rarity' | 'imageUrl' | 'imageCredit'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showCredit?: boolean;
  priority?: number;
  className?: string;
}

function getRarityGlow(rarity: Rarity): string {
  switch (rarity) {
    case 'Shapeshifter':
      return 'from-emerald-400/35 via-fuchsia-500/20 to-transparent text-emerald-300/70';
    case 'Icon':
      return 'from-amber-400/25 via-yellow-500/10 to-transparent text-amber-300/60';
    case 'TOTY':
      return 'from-cyan-400/25 via-blue-500/10 to-transparent text-cyan-300/60';
    case 'UCL':
      return 'from-indigo-400/25 via-purple-500/10 to-transparent text-indigo-300/60';
    case 'Heroes':
      return 'from-red-500/25 via-amber-500/10 to-transparent text-red-300/60';
    default:
      return 'from-slate-400/20 via-slate-600/10 to-transparent text-slate-300/55';
  }
}

const StylizedSilhouette: React.FC<{ rarity: Rarity }> = ({ rarity }) => {
  const glow = getRarityGlow(rarity);
  return (
    <div className="w-full h-full flex items-end justify-center relative overflow-hidden">
      <div
        className={`absolute inset-x-2 bottom-1 top-2 bg-gradient-to-b ${glow} blur-md pointer-events-none`}
      />
      <svg
        viewBox="0 0 120 130"
        aria-hidden="true"
        className={`w-[78%] h-[88%] drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)] ${
          glow.split(' ').pop() || 'text-slate-400/60'
        }`}
        fill="currentColor"
      >
        <path d="M60 14c12.2 0 21.5 9.8 21.5 22.4 0 12.6-9.3 23.2-21.5 23.2S38.5 49 38.5 36.4C38.5 23.8 47.8 14 60 14zm0 50.5c22.5 0 41.2 14.2 46.8 38.2 1.2 5.2.6 15.3.6 15.3H12.6s-.6-10.1.6-15.3C18.8 78.7 37.5 64.5 60 64.5z" />
      </svg>
    </div>
  );
};

const wikiSummaryPortraitCache = new Map<string, string | null>();

export const PlayerPortrait: React.FC<PlayerPortraitProps> = ({
  player,
  size = 'md',
  showCredit = true,
  className = '',
}) => {
  const [activeImgSrc, setActiveImgSrc] = useState<string | undefined>(player.imageUrl);
  const [attemptedSummaryFallback, setAttemptedSummaryFallback] = useState(false);
  const [wikiError, setWikiError] = useState(false);
  const [showAttribution, setShowAttribution] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setActiveImgSrc(player.imageUrl);
    setAttemptedSummaryFallback(false);
    setWikiError(false);

    if (!player.imageUrl && player.name) {
      const cacheKey = player.name.trim();
      if (wikiSummaryPortraitCache.has(cacheKey)) {
        const cached = wikiSummaryPortraitCache.get(cacheKey);
        if (cached) {
          setActiveImgSrc(cached);
        } else {
          setWikiError(true);
        }
        return;
      }

      const slug = encodeURIComponent(cacheKey.replace(/\s+/g, '_'));
      fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { thumbnail?: { source?: string }; originalimage?: { source?: string } } | null) => {
          const fallbackUrl = data?.thumbnail?.source || data?.originalimage?.source || null;
          wikiSummaryPortraitCache.set(cacheKey, fallbackUrl);
          if (!cancelled) {
            if (fallbackUrl) {
              setActiveImgSrc(fallbackUrl);
            } else {
              setWikiError(true);
            }
          }
        })
        .catch(() => {
          wikiSummaryPortraitCache.set(cacheKey, null);
          if (!cancelled) setWikiError(true);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [player.imageUrl, player.name]);

  const handleImageError = async () => {
    if (!attemptedSummaryFallback && player.name) {
      setAttemptedSummaryFallback(true);
      const cacheKey = player.name.trim();
      if (wikiSummaryPortraitCache.has(cacheKey)) {
        const cached = wikiSummaryPortraitCache.get(cacheKey);
        if (cached && cached !== activeImgSrc) {
          setActiveImgSrc(cached);
          return;
        }
        setWikiError(true);
        return;
      }

      try {
        const slug = encodeURIComponent(cacheKey.replace(/\s+/g, '_'));
        const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`);
        if (res.ok) {
          const data = (await res.json()) as {
            thumbnail?: { source?: string };
            originalimage?: { source?: string };
          };
          const fallbackUrl = data?.thumbnail?.source || data?.originalimage?.source || null;
          wikiSummaryPortraitCache.set(cacheKey, fallbackUrl);
          if (fallbackUrl && fallbackUrl !== activeImgSrc) {
            setActiveImgSrc(fallbackUrl);
            return;
          }
        } else {
          wikiSummaryPortraitCache.set(cacheKey, null);
        }
      } catch {
        wikiSummaryPortraitCache.set(cacheKey, null);
      }
    }
    setWikiError(true);
  };

  const defaultSize = {
    xs: 'w-8 h-8',
    sm: 'w-20 h-16',
    md: 'w-24 h-20',
    lg: 'w-32 h-28',
  }[size];

  const sizeClass = className.includes('w-') && className.includes('h-') ? '' : defaultSize;

  return (
    <div
      className={`relative flex items-end justify-center overflow-visible ${sizeClass} ${className}`}
    >
      {activeImgSrc && !wikiError ? (
        <img
          src={activeImgSrc}
          alt={player.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            void handleImageError();
          }}
          className="w-full h-full object-cover object-top [mask-image:linear-gradient(to_bottom,black_80%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_80%,transparent_100%)] select-none pointer-events-none"
        />
      ) : (
        <StylizedSilhouette rarity={player.rarity} />
      )}

      {showCredit && player.imageCredit && (
        <div
          className="absolute bottom-0.5 right-0 z-30"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label={`Image attribution for ${player.name}`}
            title={player.imageCredit}
            onClick={(e) => {
              e.stopPropagation();
              setShowAttribution((prev) => !prev);
            }}
            className="w-4 h-4 rounded-full bg-slate-950/80 hover:bg-slate-900 border border-white/25 text-[9px] font-black text-slate-200 flex items-center justify-center shadow-md leading-none transition-colors"
          >
            ©
          </button>

          {showAttribution && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setShowAttribution(false);
              }}
              className="absolute bottom-5 right-0 z-40 w-44 rounded-lg bg-slate-950/95 border border-white/20 px-2 py-1.5 text-[9px] leading-snug text-slate-200 shadow-2xl backdrop-blur-md text-left"
            >
              <span className="block text-[8px] font-black uppercase tracking-wider text-cyan-300">
                Wikimedia Commons
              </span>
              <span className="block text-slate-300 break-words mt-0.5">
                {player.imageCredit}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
