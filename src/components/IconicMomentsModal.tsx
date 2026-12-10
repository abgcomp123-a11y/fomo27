import React, { useEffect, useState } from 'react';
import { Crown, ExternalLink, Film, Play, X } from 'lucide-react';

export interface IconicMomentItem {
  id: string;
  videoId: string;
  title: string;
  subtitle: string;
  playerName: string;
  year: string;
  ovr: number;
  playstyleHighlight: string;
  embedDisabled?: boolean;
}

const YT_EMBED = 'https://www.youtube-nocookie.com' + '/embed/';
const YT_WATCH = 'https://youtu.be';

export const ICONIC_MOMENTS: IconicMomentItem[] = [
  {
    id: 'ronaldo-bicycle',
    videoId: 'T8vcb08cHnI',
    title: 'Ronaldo Bicycle Kick',
    subtitle: 'vs Juventus • 2018 UCL Quarter-Final',
    playerName: 'Cristiano Ronaldo',
    year: '2018',
    ovr: 125,
    playstyleHighlight: 'Power Shot+',
  },
  {
    id: 'too-far-for-ronaldo',
    videoId: 'FicvGCYBbAQ',
    title: 'Too Far For Ronaldo...',
    subtitle: '35+ Yard Free Kick vs Arsenal • 2009 UCL Semi-Final',
    playerName: 'Cristiano Ronaldo',
    year: '2009',
    ovr: 124,
    playstyleHighlight: 'Power Shot+',
  },
  {
    id: 'ronaldo-porto-puskas',
    videoId: '_aHvw2kbTvo',
    title: 'Ronaldo 40-Yard Puskás Rocket',
    subtitle: 'vs FC Porto • 2009 Puskás Award Winner',
    playerName: 'Cristiano Ronaldo',
    year: '2009',
    ovr: 125,
    playstyleHighlight: 'Power Shot+',
  },
  {
    id: 'iniesta-final',
    videoId: '8EuRR3G8M30',
    title: 'Iniesta World Cup Final Winner',
    subtitle: '116th-Minute Volley vs Netherlands • 2010 Final',
    playerName: 'Andrés Iniesta',
    year: '2010',
    ovr: 124,
    playstyleHighlight: 'Incisive Pass+',
    embedDisabled: true,
  },
  {
    id: 'zizou-volley',
    videoId: 'stIgmTVfCAI',
    title: 'ZIZOUUU! Champions League Volley',
    subtitle: 'Left-Foot Volley vs Leverkusen • 2002 UCL Final',
    playerName: 'Zinedine Zidane',
    year: '2002',
    ovr: 125,
    playstyleHighlight: 'Finesse Expert+',
  },
  {
    id: 'carlos-france-freekick',
    videoId: 'P5LT4RPAiZY',
    title: 'Roberto Carlos Impossible Free Kick',
    subtitle: 'Banana Swerve vs France • 1997 Tournoi de France',
    playerName: 'Roberto Carlos',
    year: '1997',
    ovr: 124,
    playstyleHighlight: 'Finesse Expert+',
  },
  {
    id: 'neymar-puskas',
    videoId: '1wvwSER_w-M',
    title: 'Neymar Jr. Puskás Solo Goal',
    subtitle: 'Santos vs Flamengo • 2011 Puskás Winner',
    playerName: 'Neymar Jr.',
    year: '2011',
    ovr: 124,
    playstyleHighlight: 'Trickster+',
  },
  {
    id: 'zlatan-england-bicycle',
    videoId: 'Xh_KNH8QqSw',
    title: 'Zlatan 30-Yard Bicycle Kick',
    subtitle: 'vs England • 2013 Puskás Award Winner',
    playerName: 'Zlatan Ibrahimović',
    year: '2012',
    ovr: 125,
    playstyleHighlight: 'Power Shot+',
  },
  {
    id: 'rooney-bicycle',
    videoId: 'k1mO4iJhcdA',
    title: "Rooney Iconic Manchester Derby Bicycle Kick",
    subtitle: 'vs Manchester City • 2011 Premier League',
    playerName: 'Wayne Rooney',
    year: '2011',
    ovr: 125,
    playstyleHighlight: 'Power Shot+',
  },
  {
    id: 'aguero-moment',
    videoId: 'AjhR35_Y03k',
    title: "AGUEROOO! 93:20 Title Winner",
    subtitle: 'vs Queens Park Rangers • 2012 Premier League Final',
    playerName: 'Sergio Agüero',
    year: '2012',
    ovr: 125,
    playstyleHighlight: 'Finesse Expert+',
  },
];

interface IconicMomentsModalProps {
  onClose: () => void;
}

export const IconicMomentsModal: React.FC<IconicMomentsModalProps> = ({ onClose }) => {
  const [selectedId, setSelectedId] = useState<string>(ICONIC_MOMENTS[0].id);
  const selected = ICONIC_MOMENTS.find((m) => m.id === selectedId) || ICONIC_MOMENTS[0];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/88 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="iconic-theater-title"
    >
      <div className="bg-gradient-to-b from-[#0d1018] via-[#090c14] to-[#05070c] border border-amber-500/45 rounded-3xl w-[96vw] max-w-6xl max-h-[85dvh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.92)] text-white overflow-hidden">
        {/* Header Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-amber-500/25 bg-black/50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/55 flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2
                id="iconic-theater-title"
                className="text-sm sm:text-lg font-black text-amber-200 tracking-tight truncate"
              >
                Iconic Moments Theater
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {ICONIC_MOMENTS.length} Legendary Highlights · Archive Screening Room
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-300 hover:text-amber-200 transition-colors cursor-pointer shrink-0"
            aria-label="Close Iconic Moments Theater"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Column Landscape Theater Body */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Left Column (65% width — Video Stage & Card Badge) */}
          <div className="sm:w-[65%] p-3.5 sm:p-5 flex flex-col justify-between gap-3 min-h-0 overflow-y-auto [-webkit-overflow-scrolling:touch]">
            <div className="flex flex-col gap-3 min-h-0">
              {/* 16:9 Video Stage */}
              <div className="w-full aspect-video max-h-[54dvh] bg-black rounded-2xl border border-amber-500/35 overflow-hidden shadow-[0_10px_35px_rgba(0,0,0,0.85)] shrink-0 relative">
                {selected.embedDisabled ? (
                  <div className="relative w-full h-full bg-gradient-to-br from-[#121722] via-[#090d16] to-black flex items-center justify-center overflow-hidden">
                    <img
                      src={`https://i.ytimg.com/vi/${selected.videoId}/hqdefault.jpg`}
                      alt={selected.title}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/35" />
                    <div className="relative z-10 max-w-md px-5 py-4 text-center flex flex-col items-center gap-3">
                      <p className="text-xs font-bold text-amber-200/95">
                        Third-party embedding is restricted by the official broadcaster for this clip.
                      </p>
                      <a
                        href={`${YT_WATCH}/${selected.videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm shadow-[0_0_28px_rgba(251,191,36,0.45)] transition-all whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current shrink-0" />
                        <span>
                          {selected.id === 'iniesta-final'
                            ? "Watch Iniesta's Goal on YouTube ↗"
                            : `Watch ${selected.playerName}'s Goal on YouTube ↗`}
                        </span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <iframe
                    key={selected.id}
                    src={YT_EMBED + selected.videoId + '?rel=0&modestbranding=1'}
                    title={selected.title}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full rounded-xl"
                  />
                )}
              </div>

              {/* Selected Moment Iconic Card Info & Fallback Watch Link */}
              <div className="rounded-2xl bg-[#0e131e] border border-amber-500/30 px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-black text-amber-300 tabular-nums">
                    <span>{selected.ovr} OVR</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-white">{selected.playerName}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-amber-200">{selected.playstyleHighlight}</span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-white truncate mt-0.5">
                    {selected.title}
                  </h3>
                  <p className="text-xs text-slate-400 truncate">{selected.subtitle}</p>
                </div>

                <a
                  href={`${YT_WATCH}/${selected.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-xs font-black text-amber-200 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>Open in YouTube ↗</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          {/* Right Column (35% width — Scrollable Moment Selector) */}
          <div className="sm:w-[35%] border-t sm:border-t-0 sm:border-l border-amber-500/20 bg-black/35 flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Film className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="text-xs font-black text-amber-200 tracking-wide">
                  Moment Selector
                </span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {ICONIC_MOMENTS.findIndex((m) => m.id === selected.id) + 1}/{ICONIC_MOMENTS.length}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto [-webkit-overflow-scrolling:touch] p-2.5 sm:p-3 space-y-2">
              {ICONIC_MOMENTS.map((moment, idx) => {
                const isActive = moment.id === selected.id;
                return (
                  <button
                    key={moment.id}
                    type="button"
                    onClick={() => setSelectedId(moment.id)}
                    className={`w-full text-left rounded-xl p-2.5 sm:p-3 border transition-all cursor-pointer flex items-start gap-2.5 ${
                      isActive
                        ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-slate-900 border-amber-400/75 shadow-[0_0_18px_rgba(245,158,11,0.18)]'
                        : 'bg-[#0c111b]/85 border-slate-800/90 hover:border-amber-500/45 hover:bg-[#111726]'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-mono font-black tabular-nums ${
                        isActive
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-900 border border-slate-700 text-amber-300'
                      }`}
                    >
                      {isActive ? <Play className="w-3.5 h-3.5 fill-current" /> : idx + 1}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span className={`font-black truncate ${isActive ? 'text-amber-300' : 'text-amber-200/85'}`}>
                          {moment.playerName}
                        </span>
                        <span className="font-mono font-bold text-slate-400 shrink-0">
                          {moment.year}
                        </span>
                      </div>
                      <p className="text-xs font-black text-white truncate mt-0.5">
                        {moment.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {moment.ovr} OVR · {moment.playstyleHighlight}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
