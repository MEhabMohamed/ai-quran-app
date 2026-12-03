import React from 'react';
import type { Surah } from '../types/music';
import { Play, X, ListMusic, Repeat, Repeat1 } from 'lucide-react';
import { useLanguage } from '../services/i18n';

export type RepeatMode = 'none' | 'one' | 'all';

interface PlaylistManagerProps {
  surahs: Surah[];
  currentSurah: Surah | null;
  isPlaying: boolean;
  repeatMode: RepeatMode;
  onSetRepeatMode: (mode: RepeatMode) => void;
  onSelectSurah: (surah: Surah) => void;
  onRemoveSurah: (surahId: string) => void;
}

export const PlaylistManager: React.FC<PlaylistManagerProps> = ({
  surahs,
  currentSurah,
  isPlaying,
  repeatMode,
  onSetRepeatMode,
  onSelectSurah,
  onRemoveSurah
}) => {
  const { t, language } = useLanguage();

  // Format seconds to MM:SS (or H:MM:SS for surahs >= 1 hour)
  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs) || secs <= 0) return '--:--';
    const total = Math.floor(secs);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const remaining = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(remaining)}` : `${pad(mins)}:${pad(remaining)}`;
  };

  return (
    <div className="w-full h-full flex flex-col gap-3 min-h-[220px]">
      <div className="flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap pb-1 border-b border-[var(--border-color)]/30">
        <div className="flex items-center gap-2">
          <ListMusic className="w-5 h-5 text-[var(--accent-secondary)]" />
          <h2 className="text-md font-bold uppercase tracking-wider">{t.playlistTitle}</h2>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/30 border border-[var(--border-color)] text-theme-muted">
            {surahs.length}
          </span>
        </div>

        {/* Two Repeating Functionality Buttons: Repeat One and Repeat All */}
        <div className="flex items-center gap-1.5" id="playlist-repeat-actions">
          {/* Button 1: Repeat Current Playing Track */}
          <button
            type="button"
            id="btn-playlist-repeat-one"
            onClick={() => onSetRepeatMode(repeatMode === 'one' ? 'none' : 'one')}
            title={t.btnRepeatOne}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
              repeatMode === 'one'
                ? 'btn-active shadow-sm border-[var(--accent-primary)]'
                : 'bg-[var(--bg-panel)] border-[var(--border-color)] text-theme-muted hover:text-theme-primary hover:border-[var(--accent-secondary)]'
            }`}
          >
            <Repeat1 className="w-3.5 h-3.5" />
            <span className="text-[11px]">{language === 'ar' ? 'المقطع' : 'One'}</span>
          </button>

          {/* Button 2: Repeat Entire Playlist */}
          <button
            type="button"
            id="btn-playlist-repeat-all"
            onClick={() => onSetRepeatMode(repeatMode === 'all' ? 'none' : 'all')}
            title={t.btnRepeatAll}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
              repeatMode === 'all'
                ? 'btn-active shadow-sm border-[var(--accent-primary)]'
                : 'bg-[var(--bg-panel)] border-[var(--border-color)] text-theme-muted hover:text-theme-primary hover:border-[var(--accent-secondary)]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span className="text-[11px]">{language === 'ar' ? 'الكل' : 'All'}</span>
          </button>
        </div>
      </div>

      {/* Surahs List */}
      <div
        className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1"
        id="playlist-tracks-container"
      >
        {surahs.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-theme-muted text-sm border border-[var(--border-color)]/30 rounded-xl bg-black/10">
            <span className="mb-2 font-medium">{t.playlistEmpty}</span>
            <span className="text-xs">{t.playlistEmptySub}</span>
          </div>
        ) : (
          surahs.map((surah) => {
            const isActive = currentSurah?.id === surah.id;
            return (
              <div
                key={surah.id}
                id={`playlist-item-${surah.id}`}
                className={`flex items-center justify-between p-3.5 transition-all duration-300 select-none group rounded-xl border ${isActive
                    ? 'bg-[var(--accent-primary)]/10 border-[var(--accent-secondary)]/50 shadow-[0_0_12px_rgba(var(--accent-secondary),0.12)]'
                    : 'bg-black/20 hover:bg-white/5 border-[var(--border-color)]/30 hover:border-[var(--border-color)]/60'
                  }`}
              >
                {/* Track Details Button */}
                <button
                  onClick={() => onSelectSurah(surah)}
                  className="flex-1 flex items-center gap-3.5 text-left overflow-hidden mr-2 bg-transparent border-0 p-0 cursor-pointer"
                >
                  {/* Indicator Icon / Equalizer */}
                  <div className="flex-shrink-0 w-8 h-8 flex items-center justify-center relative">
                    {isActive ? (
                      isPlaying ? (
                        /* Minimalist CSS Equalizer Animation */
                        <div className="flex gap-0.5 items-end h-3" id="mini-equalizer">
                          <span className="w-0.5 bg-theme-primary rounded-full animate-eq-bar-1" />
                          <span className="w-0.5 bg-theme-primary/80 rounded-full animate-eq-bar-2" />
                          <span className="w-0.5 bg-theme-primary/60 rounded-full animate-eq-bar-3" />
                        </div>
                      ) : (
                        /* Minimalist CSS Equalizer Animation (Paused/Static) */
                        <div className="flex gap-0.5 items-end h-3" id="mini-equalizer">
                          <span className="w-0.5 bg-theme-primary rounded-full h-1" />
                          <span className="w-0.5 bg-theme-primary/80 rounded-full h-2.5" />
                          <span className="w-0.5 bg-theme-primary/60 rounded-full h-1.5" />
                        </div>
                      )
                    ) : (
                      <div className="w-8 h-8 rounded-full border bg-white/5 border-white/10 group-hover:bg-white/10 group-hover:border-white/25 flex items-center justify-center relative overflow-hidden transition-all">
                        <Play className="w-3.5 h-3.5 transition-colors fill-current text-theme-primary" />
                      </div>
                    )}
                  </div>

                  {/* Title and artist */}
                  <div className="flex-1 overflow-hidden">
                    <p className="text-sm font-semibold truncate text-theme-primary">
                      {surah.title}
                    </p>
                    <p className="text-[11px] text-theme-muted truncate">
                      {surah.artist}
                    </p>
                  </div>

                </button>

                {/* Duration and remove actions */}
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono transition-all text-theme-muted">
                    {formatTime(surah.duration)}
                  </span>

                  <button
                    onClick={() => onRemoveSurah(surah.id)}
                    id={`btn-remove-surah-${surah.id}`}
                    title={t.removeTrack}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded border transition-all duration-300 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Inject Equalizer animations style */}
      <style>{`
        @keyframes eq1 {
          0%, 100% { height: 3px; }
          50% { height: 12px; }
        }
        @keyframes eq2 {
          0%, 100% { height: 10px; }
          50% { height: 4px; }
        }
        @keyframes eq3 {
          0%, 100% { height: 4px; }
          50% { height: 11px; }
        }
        .animate-eq-bar-1 { animation: eq1 0.8s ease-in-out infinite; }
        .animate-eq-bar-2 { animation: eq2 0.6s ease-in-out infinite; }
        .animate-eq-bar-3 { animation: eq3 0.7s ease-in-out infinite; }
      `}</style>
    </div>
  );
};
