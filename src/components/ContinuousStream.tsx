import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Surah } from '../types/music';
import { QURAN_SURAHS } from '../data/quranMetadata';
import { ALL_RECITERS, type ReciterItem } from '../data/allReciters';
import { ReciterCombobox } from './ReciterCombobox';
import { ReciterStyleSelector } from './ReciterStyleSelector';
import {
  getImmediateReciterStyles,
  getReciterStyleVariants,
  applyStyleToReciter,
  type ReciterStyleVariant
} from '../services/reciterStylesService';
import { useLanguage } from '../services/i18n';
import { 
  Radio, 
  Play, 
  Shuffle, 
  User, 
  RotateCw, 
  ChevronDown,
  Search,
  X
} from 'lucide-react';

export type StreamReciter = ReciterItem;
export const STREAM_RECITERS = ALL_RECITERS;

export interface PreloadedTrackData {
  track: Surah;
  audioEl: HTMLAudioElement;
  surahNum: number;
  reciterId: number;
}

export function reciterHasSurah(reciter: StreamReciter, surahNum: number): boolean {
  if (!reciter) return false;
  if (reciter.surahList) {
    const list = reciter.surahList.split(',').map(s => parseInt(s.trim(), 10));
    return list.includes(surahNum);
  }
  return reciter.surahTotal === 114;
}

export function getValidReciterForSurah(preferredReciter: StreamReciter, surahNum: number): StreamReciter {
  if (reciterHasSurah(preferredReciter, surahNum)) {
    return preferredReciter;
  }
  // Fall back to complete reciters that have all 114 surahs
  const ghamdi = ALL_RECITERS.find(r => r.id === 30);
  if (ghamdi && reciterHasSurah(ghamdi, surahNum)) return ghamdi;

  const alafasy = ALL_RECITERS.find(r => r.id === 123);
  if (alafasy && reciterHasSurah(alafasy, surahNum)) return alafasy;

  const anyComplete = ALL_RECITERS.find(r => r.surahTotal === 114);
  return anyComplete || preferredReciter;
}

export function getSurahFallbackUrls(surahNum: number, primaryUrl?: string, reciter?: StreamReciter): string[] {
  if (!primaryUrl) return [];
  const fallbacks: string[] = [];
  const paddedSurah = String(surahNum).padStart(3, '0');

  // 1. If reciter has known reliable mirrors of THE SAME RECITER:
  if (reciter) {
    const recName = (reciter.name || '').toLowerCase();
    const serverUrl = reciter.server || '';

    // Mishary Alafasy mirror on quranicaudio
    if (reciter.id === 123 || recName.includes('alafasy') || serverUrl.includes('/afs/')) {
      fallbacks.push(`https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/${paddedSurah}.mp3`);
    }
    // Saad Al-Ghamdi mirror on quranicaudio
    if (reciter.id === 30 || recName.includes('ghamdi') || serverUrl.includes('/s_gmd/')) {
      fallbacks.push(`https://download.quranicaudio.com/quran/sa3d_al-ghaamidee/complete/${paddedSurah}.mp3`);
    }
    // Minshawi Mojawwad / Murattal mirrors on quranicaudio
    if (reciter.id === 106 || reciter.id === 112 || recName.includes('minshawi')) {
      fallbacks.push(`https://download.quranicaudio.com/quran/muhammad_siddeeq_al-minshaawee/${paddedSurah}.mp3`);
    }
    // Al-Husary mirror on quranicaudio
    if (reciter.id === 118 || reciter.id === 119 || recName.includes('hussary') || recName.includes('husary')) {
      fallbacks.push(`https://download.quranicaudio.com/quran/mahmood_khaleel_al-husaree_iza3ah/${paddedSurah}.mp3`);
    }
    // AbdulBaset Murattal mirror on quranicaudio
    if (reciter.id === 51 || reciter.id === 62 || recName.includes('abdulbaset') || recName.includes('basit')) {
      fallbacks.push(`https://download.quranicaudio.com/quran/abdul_baasit_murattal/${paddedSurah}.mp3`);
    }
  }

  // 2. Retry URLs for the EXACT SAME audio file with cache-busting/query params
  // This bypasses any corrupted partial byte-range cached responses in the browser/proxy
  const sep = primaryUrl.includes('?') ? '&' : '?';
  fallbacks.push(`${primaryUrl}${sep}retry=1`);
  fallbacks.push(`${primaryUrl}${sep}retry=2`);

  // Under NO circumstance include any other reciter!
  return fallbacks.filter(url => url !== primaryUrl);
}

export function buildSurahAudioUrl(surahNum: number, reciter: StreamReciter): string {
  const validReciter = getValidReciterForSurah(reciter, surahNum);
  const paddedSurah = String(surahNum).padStart(3, '0');
  const server = validReciter.server
    ? (validReciter.server.endsWith('/') ? validReciter.server : `${validReciter.server}/`)
    : 'https://server8.mp3quran.net/afs/';
  return `${server}${paddedSurah}.mp3`;
}

export async function fetchSurahTrack(surahNum: number, reciter: StreamReciter): Promise<Surah> {
  const validReciter = getValidReciterForSurah(reciter, surahNum);
  const surahMeta = QURAN_SURAHS.find(s => s.id === surahNum) || QURAN_SURAHS[0];
  const audioUrl = buildSurahAudioUrl(surahNum, validReciter);
  const fallbackUrls = getSurahFallbackUrls(surahNum, audioUrl, validReciter);
  // Real audio duration is resolved on loadedmetadata before playback begins
  const estimatedDuration = 0;

  return {
    id: `stream-surah-${surahNum}-${Date.now()}`,
    title: `Surah ${surahMeta.id}. ${surahMeta.name} (${surahMeta.nameArabic})`,
    artist: validReciter.nameArabic ? `${validReciter.nameArabic} (${validReciter.name})` : validReciter.name,
    genre: 'cozy',
    tempo: 60,
    key: 'C',
    lyrics: [],
    chords: [],
    seed: Math.random(),
    duration: estimatedDuration,
    audioUrl,
    fallbackUrls,
    isStreamTrack: true,
    chapterId: surahNum,
    reciterId: validReciter.id
  };
}

/**
 * Predictively preloads the next surah's audio in the background.
 * Buffers audio data and resolves exact duration before the track starts playing.
 * Automatically tries fallback URLs if the primary URL fails to load.
 */
export function preloadSurahTrack(
  surahNum: number, 
  reciter: StreamReciter,
  onMetadataLoaded?: (duration: number) => void
): PreloadedTrackData {
  const validReciter = getValidReciterForSurah(reciter, surahNum);
  const surahMeta = QURAN_SURAHS.find(s => s.id === surahNum) || QURAN_SURAHS[0];
  const audioUrl = buildSurahAudioUrl(surahNum, validReciter);
  const fallbackUrls = getSurahFallbackUrls(surahNum, audioUrl, validReciter);
  // Real audio duration is resolved on loadedmetadata before playback begins
  const estimatedDuration = 0;

  const track: Surah = {
    id: `stream-surah-${surahNum}-${Date.now()}`,
    title: `Surah ${surahMeta.id}. ${surahMeta.name} (${surahMeta.nameArabic})`,
    artist: validReciter.nameArabic ? `${validReciter.nameArabic} (${validReciter.name})` : validReciter.name,
    genre: 'cozy',
    tempo: 60,
    key: 'C',
    lyrics: [],
    chords: [],
    seed: Math.random(),
    duration: estimatedDuration,
    audioUrl,
    fallbackUrls,
    isStreamTrack: true,
    chapterId: surahNum,
    reciterId: validReciter.id
  };

  const audioEl = new Audio();
  audioEl.crossOrigin = "anonymous";
  audioEl.preload = "auto";
  audioEl.src = audioUrl;

  let fallbackIdx = 0;
  const tryNextPreloadFallback = () => {
    if (fallbackIdx < fallbackUrls.length) {
      const nextUrl = fallbackUrls[fallbackIdx++];
      track.audioUrl = nextUrl;
      audioEl.src = nextUrl;
      audioEl.load();
    }
  };

  audioEl.addEventListener('loadedmetadata', () => {
    if (audioEl.duration && audioEl.duration > 0 && audioEl.duration !== Infinity) {
      track.duration = audioEl.duration;
      if (onMetadataLoaded) {
        onMetadataLoaded(audioEl.duration);
      }
    }
  });

  audioEl.addEventListener('error', () => {
    tryNextPreloadFallback();
  });

  audioEl.load();

  return {
    track,
    audioEl,
    surahNum,
    reciterId: validReciter.id
  };
}

function normalizeArabic(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .trim();
}

interface ContinuousStreamProps {
  isStreaming: boolean;
  currentStreamSurah?: number;
  currentStreamReciter?: StreamReciter | null;
  reciterMode?: 'single' | 'shuffle';
  isPlaying?: boolean;
  onStartStream: (startSurah: number, mode: 'single' | 'shuffle', reciter: StreamReciter) => void;
  onPauseResumeStream?: () => void;
  onStopStream?: () => void;
  onNextStreamSurah?: () => void;
  onPrevStreamSurah?: () => void;
}

export const ContinuousStream: React.FC<ContinuousStreamProps> = ({
  isStreaming,
  onStartStream
}) => {
  const { t, language } = useLanguage();

  const [startingSurahId, setStartingSurahId] = useState<number>(1);
  const [selectedReciterMode, setSelectedReciterMode] = useState<'single' | 'shuffle'>('single');
  const [selectedReciterId, setSelectedReciterId] = useState<number>(30); // Default: 30 - Saad Al-Ghamdi / سعد الغامدي

  // Dropdown states
  const [isSurahDropdownOpen, setIsSurahDropdownOpen] = useState(false);
  const [isSurahFocused, setIsSurahFocused] = useState(false);
  const [surahSearchText, setSurahSearchText] = useState('');
  const [openSurahUpward, setOpenSurahUpward] = useState(false);
  const [surahDropdownMaxHeight, setSurahDropdownMaxHeight] = useState(240);

  const surahDropdownRef = useRef<HTMLDivElement | null>(null);
  const surahInputRef = useRef<HTMLInputElement | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (surahDropdownRef.current && !surahDropdownRef.current.contains(e.target as Node)) {
        setIsSurahDropdownOpen(false);
        setIsSurahFocused(false);
        setSurahSearchText('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Smart dropdown flip: if not enough room below, open upward
  const checkPosition = useCallback(() => {
    if (surahDropdownRef.current) {
      const rect = surahDropdownRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      const shouldOpenUp = (spaceBelow < 300 && spaceAbove > spaceBelow) || (spaceBelow < 240 && spaceAbove > 140);
      setOpenSurahUpward(shouldOpenUp);

      const availableHeight = shouldOpenUp
        ? Math.min(280, Math.max(140, spaceAbove - 20))
        : Math.min(280, Math.max(140, spaceBelow - 20));
      setSurahDropdownMaxHeight(availableHeight);
    }
  }, []);

  useEffect(() => {
    if (isSurahDropdownOpen) {
      checkPosition();
      window.addEventListener('resize', checkPosition);
      window.addEventListener('scroll', checkPosition, true);
      return () => {
        window.removeEventListener('resize', checkPosition);
        window.removeEventListener('scroll', checkPosition, true);
      };
    }
  }, [isSurahDropdownOpen, checkPosition]);

  const baseReciter = ALL_RECITERS.find(r => r.id === selectedReciterId) || ALL_RECITERS[0];
  const [reciterVariants, setReciterVariants] = useState<ReciterStyleVariant[]>(() =>
    getImmediateReciterStyles(baseReciter)
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(() => {
    const initial = getImmediateReciterStyles(baseReciter);
    return initial[0]?.id || null;
  });
  const [loadingVariants, setLoadingVariants] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const immediate = getImmediateReciterStyles(baseReciter);
    setReciterVariants(immediate);
    setSelectedVariantId(immediate[0]?.id || null);
    setLoadingVariants(true);

    getReciterStyleVariants(baseReciter)
      .then((variants) => {
        if (!active) return;
        setReciterVariants(variants);
        setSelectedVariantId((prev) =>
          prev && variants.some((v) => v.id === prev) ? prev : (variants[0]?.id || null)
        );
      })
      .finally(() => {
        if (active) setLoadingVariants(false);
      });

    return () => {
      active = false;
    };
  }, [baseReciter]);

  const activeStyleVariant = reciterVariants.find(v => v.id === selectedVariantId) || reciterVariants[0] || null;
  const selectedReciter = applyStyleToReciter(baseReciter, activeStyleVariant);
  const startingSurah = QURAN_SURAHS.find(s => s.id === startingSurahId) || QURAN_SURAHS[0];

  // Filtered surahs for starting picker
  const filteredSurahs = QURAN_SURAHS.filter(s => {
    if (!surahSearchText.trim()) return true;
    const query = surahSearchText.toLowerCase().trim();
    const normQuery = normalizeArabic(query);
    const normSurahArabic = normalizeArabic(s.nameArabic);
    return (
      String(s.id).includes(query) ||
      s.name.toLowerCase().includes(query) ||
      s.nameArabic.toLowerCase().includes(query) ||
      normSurahArabic.includes(normQuery)
    );
  });

  const displaySurahValue = isSurahFocused
    ? surahSearchText
    : `${startingSurah.id}. ${startingSurah.name} (${startingSurah.nameArabic})`;

  const handleStart = () => {
    onStartStream(startingSurahId, selectedReciterMode, selectedReciter);
  };

  return (
    <div className="flex flex-col gap-4 w-full" id="continuous-stream-panel">
      {/* Description Header Banner */}
      <div className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] relative overflow-hidden shadow-sm select-none">
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--accent-primary)]/12 via-[var(--accent-secondary)]/8 to-[var(--accent-tertiary)]/10 pointer-events-none" />
        <div className="flex items-start gap-3 relative z-10">
          <div className="p-2 rounded-lg bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] mt-0.5 shrink-0">
            <Radio className="w-5 h-5 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold tracking-wide text-theme-primary flex items-center gap-2 flex-wrap">
              <span>{t.streamTitle}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-secondary)]/20 text-[var(--accent-secondary)] font-mono uppercase tracking-wider font-semibold">
                114 ➔ 1 Loop
              </span>
            </h3>
            <p className="text-xs stream-banner-desc mt-1.5 leading-relaxed font-medium">
              {t.streamSubtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Configuration Deck: Positioned at Top so Comboboxes are fully visible */}
      <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] flex flex-col gap-4">
        
        {/* Starting Surah Selector Combobox */}
        <div ref={surahDropdownRef} className="flex flex-col gap-1.5 relative">
          <label className="text-[11px] font-mono text-theme-muted uppercase tracking-wider flex items-center justify-between select-none">
            <span className="flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
              {t.streamStartingSurah}
            </span>
            <span className="text-[10px] text-[var(--accent-secondary)] font-mono">
              {startingSurah.id} / 114
            </span>
          </label>

          <div className="combobox-input-wrapper">
            <div className="combobox-search-icon">
              <Search className="w-3.5 h-3.5" />
            </div>

            <input
              ref={surahInputRef}
              type="text"
              value={displaySurahValue}
              onChange={(e) => {
                setSurahSearchText(e.target.value);
                if (!isSurahDropdownOpen) setIsSurahDropdownOpen(true);
              }}
              onFocus={() => {
                setIsSurahFocused(true);
                setIsSurahDropdownOpen(true);
                setSurahSearchText('');
                setTimeout(() => {
                  surahDropdownRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }, 50);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setIsSurahDropdownOpen(false);
                  setIsSurahFocused(false);
                  setSurahSearchText('');
                  surahInputRef.current?.blur();
                } else if (e.key === 'Enter') {
                  if (filteredSurahs.length > 0) {
                    setStartingSurahId(filteredSurahs[0].id);
                    setIsSurahDropdownOpen(false);
                    setIsSurahFocused(false);
                    setSurahSearchText('');
                    surahInputRef.current?.blur();
                  }
                }
              }}
              placeholder={t.searchSurahs}
              className="combobox-input-field"
              id="stream-starting-surah-input"
              autoComplete="off"
            />

            <div className="combobox-actions-group">
              {(isSurahFocused && surahSearchText) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSurahSearchText('');
                    surahInputRef.current?.focus();
                  }}
                  className="combobox-icon-btn"
                  title={language === 'ar' ? 'مسح' : 'Clear'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !isSurahDropdownOpen;
                  setIsSurahDropdownOpen(next);
                  if (next) {
                    setIsSurahFocused(true);
                    setSurahSearchText('');
                    setTimeout(() => surahInputRef.current?.focus(), 0);
                  } else {
                    setIsSurahFocused(false);
                    setSurahSearchText('');
                  }
                }}
                className="combobox-icon-btn"
                title={isSurahDropdownOpen ? "Close Surah List" : "Toggle Surah List"}
              >
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isSurahDropdownOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>

            {/* Surah Dropdown List with Smart Upward/Downward flip */}
            {isSurahDropdownOpen && (
              <div
                className={`reciter-combobox-dropdown flex flex-col gap-1 overflow-y-auto border border-[var(--border-color)] rounded-xl p-1.5 shadow-2xl absolute left-0 right-0 quran-reader-scroll ${
                  openSurahUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                }`}
                style={{ 
                  zIndex: 9999, 
                  backgroundColor: 'var(--bg-primary)',
                  maxHeight: `${surahDropdownMaxHeight}px`
                }}
              >
                <div className="flex flex-col gap-1 overflow-y-auto max-h-52 pr-1 quran-reader-scroll">
                  {filteredSurahs.length === 0 ? (
                    <div className="p-3 text-center text-xs text-theme-muted select-none">
                      {language === 'ar' ? 'لم يتم العثور على سور' : 'No surahs found'}
                    </div>
                  ) : (
                    filteredSurahs.map(s => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setStartingSurahId(s.id);
                          setIsSurahDropdownOpen(false);
                          setIsSurahFocused(false);
                          setSurahSearchText('');
                        }}
                        className={`flex items-center justify-between p-2 rounded-lg text-xs text-start transition-all cursor-pointer ${
                          startingSurahId === s.id
                            ? 'bg-[var(--accent-primary)] text-white font-bold'
                            : 'hover:bg-white/10 text-theme-primary'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono w-5 opacity-70">{s.id}.</span>
                          <span>{s.name}</span>
                        </div>
                        <span className="font-serif opacity-85">{s.nameArabic}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Reciter Mode: Single Reciter vs Reciter Shuffle */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-mono text-theme-muted uppercase tracking-wider select-none">
            {t.streamReciterMode}
          </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedReciterMode('single')}
                className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  selectedReciterMode === 'single'
                    ? 'btn-active shadow-sm'
                    : 'bg-[var(--bg-input)] border-[var(--border-color)] text-theme-muted hover:border-[var(--accent-secondary)]'
                }`}
              >
                <User className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>{t.streamSingleReciter}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedReciterMode('shuffle')}
                className={`flex-1 py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  selectedReciterMode === 'shuffle'
                    ? 'btn-active shadow-sm'
                    : 'bg-[var(--bg-input)] border-[var(--border-color)] text-theme-muted hover:border-[var(--accent-secondary)]'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
                <span>{t.streamShuffleReciter}</span>
              </button>
            </div>
        </div>

        {/* Reciter Selector Combobox & Style Selector */}
        {selectedReciterMode === 'single' && (
          <>
            <ReciterCombobox
              selectedReciterId={selectedReciterId}
              onSelectReciter={(reciter) => setSelectedReciterId(reciter.id)}
              reciters={ALL_RECITERS}
              label={t.selectReciter}
              placeholder={t.searchReciter}
              id="stream-reciter-combobox"
            />
            <ReciterStyleSelector
              variants={reciterVariants}
              selectedVariantId={selectedVariantId}
              onSelectVariant={(variant) => setSelectedVariantId(variant.id)}
              isLoading={loadingVariants}
            />
          </>
        )}

        {/* Start / Switch Stream Button */}
        <button
          type="button"
          onClick={handleStart}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-tertiary)] to-[var(--accent-secondary)] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{isStreaming ? (language === 'ar' ? 'تحديث وتشغيل البث' : 'Update & Play Stream') : t.streamStartBtn}</span>
        </button>
      </div>
    </div>
  );
};
