import React, { useState, useEffect, useMemo } from 'react';
import {
  Book,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  RotateCw,
  X,
  BookOpen,
  Info,
  Play,
  Sparkles,
  Hand
} from 'lucide-react';
import { QURAN_SURAHS, type SurahMeta } from '../data/quranMetadata';
import {
  TAFSEER_AUTHORS,
  fetchTafseer,
  fetchAsbabNuzul,
  type TafseerAyahData
} from '../services/TafseerService';
import {
  MUSHAF_IMAGE_WIDTH,
  MUSHAF_IMAGE_HEIGHT,
  getMushafPageImageUrls,
  getPageAyahRects,
  type AyahRect
} from '../services/mushafPageService';
import { useLanguage } from '../services/i18n';

interface QuranPageViewerProps {
  onPlaySurah?: (surahNumber: number) => void;
  onOpenTafseer?: (surahNumber: number, ayahNumber: number) => void;
}

export const QuranPageViewer: React.FC<QuranPageViewerProps> = ({
  onPlaySurah,
  onOpenTafseer
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [currentPage, setCurrentPage] = useState<number>(() => {
    const saved = localStorage.getItem('quran_last_page');
    const parsed = saved ? parseInt(saved, 10) : 1;
    return !isNaN(parsed) && parsed >= 1 && parsed <= 604 ? parsed : 1;
  });

  // Page image & fallback state
  const [imageUrlIndex, setImageUrlIndex] = useState<number>(0);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);

  // Clickable ayah bounding boxes for the current page
  const [ayahRects, setAyahRects] = useState<AyahRect[]>([]);
  const [hoveredAyahKey, setHoveredAyahKey] = useState<string | null>(null);
  const [selectedAyah, setSelectedAyah] = useState<{ surah: number; ayah: number } | null>(null);

  // Inline Tafseer panel state (shown when an ayah on the page image is clicked)
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>(TAFSEER_AUTHORS[0].id);
  const [inlineTafseer, setInlineTafseer] = useState<TafseerAyahData | null>(null);
  const [tafseerLoading, setTafseerLoading] = useState<boolean>(false);

  // Inline Asbab Al-Nuzul panel state (compact non-blocking panel, never covers the screen)
  const [isAsbabOpen, setIsAsbabOpen] = useState<boolean>(false);
  const [asbabTarget, setAsbabTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [asbabText, setAsbabText] = useState<string | null>(null);
  const [asbabLoading, setAsbabLoading] = useState<boolean>(false);

  // Index & Expanded states
  const [isIndexOpen, setIsIndexOpen] = useState<boolean>(false);
  const [surahFilterQuery, setSurahFilterQuery] = useState<string>('');
  const [inputPageNumber, setInputPageNumber] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  const imageUrls = useMemo(() => getMushafPageImageUrls(currentPage), [currentPage]);
  const activeImageUrl = imageUrls[Math.min(imageUrlIndex, imageUrls.length - 1)];

  // Persist last read page
  useEffect(() => {
    try {
      localStorage.setItem('quran_last_page', String(currentPage));
    } catch {
      // ignore
    }
  }, [currentPage]);

  // Reset image fallback & load clickable ayah coordinates whenever page changes
  useEffect(() => {
    let cancelled = false;
    setImageUrlIndex(0);
    setImageLoaded(false);
    setImageError(false);
    setHoveredAyahKey(null);
    setSelectedAyah(null);
    setInlineTafseer(null);
    setIsAsbabOpen(false);

    getPageAyahRects(currentPage).then((rects) => {
      if (!cancelled) {
        setAyahRects(rects);
      }
    });

    // Preload adjacent page images for instant flipping
    if (currentPage < 604) {
      const nextImg = new Image();
      nextImg.src = getMushafPageImageUrls(currentPage + 1)[0];
    }
    if (currentPage > 1) {
      const prevImg = new Image();
      prevImg.src = getMushafPageImageUrls(currentPage - 1)[0];
    }

    return () => {
      cancelled = true;
    };
  }, [currentPage]);

  // Fetch inline Tafseer whenever an ayah is clicked, author changes, or language changes
  useEffect(() => {
    if (!selectedAyah) return;
    let cancelled = false;
    setTafseerLoading(true);

    fetchTafseer(selectedAyah.surah, selectedAyah.ayah, selectedAuthorId, language)
      .then((data) => {
        if (!cancelled) {
          setInlineTafseer(data);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTafseerLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedAyah, selectedAuthorId, language]);

  // Determine Surahs present on the current page from rects (or metadata fallback)
  const pageSurahs = useMemo(() => {
    const ids = new Set<number>();
    for (const r of ayahRects) {
      ids.add(r.surah);
    }
    if (ids.size === 0) {
      // Fallback lookup from QURAN_SURAHS starting page
      let matched = QURAN_SURAHS[0];
      for (const s of QURAN_SURAHS) {
        if (s.page <= currentPage) matched = s;
        else break;
      }
      ids.add(matched.id);
    }
    return Array.from(ids)
      .map((id) => QURAN_SURAHS.find((s) => s.id === id))
      .filter((s): s is SurahMeta => Boolean(s));
  }, [ayahRects, currentPage]);

  // Group rects by ayah key ("surah:ayah") so hovering/clicking highlights the whole ayah cleanly
  const groupedAyahRects = useMemo(() => {
    const map = new Map<string, { surah: number; ayah: number; rects: AyahRect[] }>();
    for (const rect of ayahRects) {
      const key = `${rect.surah}:${rect.ayah}`;
      let entry = map.get(key);
      if (!entry) {
        entry = { surah: rect.surah, ayah: rect.ayah, rects: [] };
        map.set(key, entry);
      }
      entry.rects.push(rect);
    }
    return Array.from(map.entries());
  }, [ayahRects]);

  const handleOpenAsbabNuzul = async (surahNum: number, ayahNum: number) => {
    setAsbabTarget({ surah: surahNum, ayah: ayahNum });
    setIsAsbabOpen(true);
    setAsbabLoading(true);
    try {
      const text = await fetchAsbabNuzul(surahNum, ayahNum, language);
      setAsbabText(text);
    } catch {
      setAsbabText(isEn ? 'Unable to load Revelation reasons right now.' : 'يتعذر تحميل سبب النزول لهذا النص.');
    } finally {
      setAsbabLoading(false);
    }
  };

  // Re-fetch Revelation reasons in the active language if user toggles language while open
  useEffect(() => {
    if (!isAsbabOpen || !asbabTarget) return;
    let cancelled = false;
    setAsbabLoading(true);
    fetchAsbabNuzul(asbabTarget.surah, asbabTarget.ayah, language)
      .then((text) => {
        if (!cancelled) setAsbabText(text);
      })
      .finally(() => {
        if (!cancelled) setAsbabLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [language, isAsbabOpen, asbabTarget]);

  const handleAyahClick = (surah: number, ayah: number) => {
    setSelectedAyah({ surah, ayah });
    setIsAsbabOpen(false);
  };

  const jumpToPage = (pageNum: number) => {
    if (pageNum >= 1 && pageNum <= 604) {
      setCurrentPage(pageNum);
      setIsIndexOpen(false);
      setInputPageNumber('');
    }
  };

  const jumpToSurah = (surah: SurahMeta) => {
    jumpToPage(surah.page);
  };

  const selectedSurahMeta = selectedAyah
    ? QURAN_SURAHS.find((s) => s.id === selectedAyah.surah)
    : null;

  return (
    <div
      className={`flex flex-col gap-3 w-full transition-all duration-300 ${
        isExpanded
          ? 'fixed inset-0 z-50 p-3 md:p-6 bg-black/95 backdrop-blur-xl overflow-y-auto'
          : ''
      }`}
      id="quran-page-viewer-root"
    >
      {/* Top Controls Header */}
      <div className="flex flex-col gap-2 p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-sm relative z-30">
        {/* Row 1: Page Surah Info & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-arabic-title text-[var(--accent-secondary)]">
            <BookOpen className="w-4 h-4" />
            <span className="font-bold">
              {pageSurahs.map((s) => `سورة ${s.nameArabic}`).join(' • ')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {/* Inline Asbab Nuzul Toggle */}
            <button
              type="button"
              onClick={() => {
                if (isAsbabOpen) {
                  setIsAsbabOpen(false);
                  return;
                }
                const target =
                  selectedAyah ||
                  (ayahRects[0]
                    ? { surah: ayahRects[0].surah, ayah: ayahRects[0].ayah }
                    : { surah: pageSurahs[0]?.id || 1, ayah: 1 });
                handleOpenAsbabNuzul(target.surah, target.ayah);
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 shadow-sm cursor-pointer tafseer-action-btn ${
                isAsbabOpen ? 'is-active' : ''
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>{isEn ? 'Revelation reasons' : 'أسباب النزول'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsIndexOpen(true)}
              className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] hover:border-[var(--accent-primary)] text-theme-primary transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Book className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />
              <span>الفهرس</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 text-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] hover:border-[var(--accent-secondary)] text-theme-muted hover:text-theme-primary transition-all cursor-pointer"
              title={isExpanded ? 'تصغير' : 'ملء الشاشة'}
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Row 2: Page Navigation & Jump */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed text-theme-primary transition-all flex items-center gap-1 text-xs cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 rotate-rtl" />
              <span className="hidden sm:inline">السابقة</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="text-theme-muted">صفحة</span>
              <span className="font-bold text-[var(--accent-secondary)] text-sm px-1.5 py-0.5 rounded bg-black/30 border border-[var(--border-color)]/50">
                {currentPage}
              </span>
              <span className="text-theme-muted">/ 604</span>
            </div>

            <button
              type="button"
              onClick={() => jumpToPage(currentPage + 1)}
              disabled={currentPage >= 604}
              className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed text-theme-primary transition-all flex items-center gap-1 text-xs cursor-pointer"
            >
              <span className="hidden sm:inline">التالية</span>
              <ChevronRight className="w-4 h-4 rotate-rtl" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 relative z-40">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const p = parseInt(inputPageNumber, 10);
                if (!isNaN(p)) jumpToPage(p);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={604}
                placeholder="صفحة"
                value={inputPageNumber}
                onChange={(e) => setInputPageNumber(e.target.value)}
                className="w-16 px-1.5 py-1 text-xs text-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] text-theme-primary placeholder-theme-muted focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                className="px-2 py-1 text-xs font-semibold rounded-lg bg-[var(--accent-primary)]/20 hover:bg-[var(--accent-primary)]/40 text-theme-primary border border-[var(--accent-primary)]/40 transition-all cursor-pointer"
              >
                انتقل
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Compact Inline Asbab Al-Nuzul Panel (Never covers the screen!) */}
      {isAsbabOpen && (
        <div
          className="rounded-xl p-3.5 shadow-lg flex flex-col gap-2 tafseer-asbab-card"
          id="inline-asbab-nuzul-panel"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-2">
            <div className="flex items-center gap-2 tafseer-title font-bold text-xs sm:text-sm">
              <Info className="w-4 h-4 shrink-0" />
              <span>
                {isEn ? 'Revelation reasons' : 'أسباب النزول'}
                {asbabTarget
                  ? isEn
                    ? ` — Surah ${QURAN_SURAHS.find((s) => s.id === asbabTarget.surah)?.name || asbabTarget.surah} (${asbabTarget.surah}:${asbabTarget.ayah})`
                    : ` — سورة ${QURAN_SURAHS.find((s) => s.id === asbabTarget.surah)?.nameArabic || asbabTarget.surah} (${asbabTarget.surah}:${asbabTarget.ayah})`
                  : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsAsbabOpen(false)}
              className="p-1 rounded-lg tafseer-action-btn cursor-pointer"
              title={isEn ? 'Close' : 'إغلاق'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className={`max-h-48 overflow-y-auto pr-1 font-serif text-xs sm:text-sm leading-relaxed tafseer-text-primary ${isEn ? 'text-left' : 'text-right'}`}
            dir={isEn ? 'ltr' : 'rtl'}
          >
            {asbabLoading ? (
              <div className="flex items-center justify-center gap-2 py-4 tafseer-title">
                <RotateCw className="w-4 h-4 animate-spin" />
                <span>{isEn ? 'Loading Revelation reasons...' : 'جاري تحميل أسباب النزول...'}</span>
              </div>
            ) : (
              <p className="whitespace-pre-line">{asbabText}</p>
            )}
          </div>
        </div>
      )}

      {/* Interactive Madani Mushaf Page Image + Clickable Ayah SVG Overlay */}
      <div
        className="relative rounded-2xl p-2 sm:p-4 shadow-2xl flex flex-col items-center justify-center overflow-hidden"
        id="quran-mushaf-display-container"
      >
        {/* Tap hint badge */}
        <div className="w-full flex items-center justify-between text-[11px] mushaf-hint-bar pb-2 mb-1 px-1 select-none">
          <span className="flex items-center gap-1 font-medium">
            <Hand className="w-3.5 h-3.5" />
            <span>انقر على أي آية في الصفحة لعرض تفسيرها</span>
          </span>
          <span className="font-mono font-bold">صفحة {currentPage}</span>
        </div>

        {/* Page Image Wrapper with Exact 1024x1656 Aspect Ratio Overlay */}
        <div
          className={`relative w-full mx-auto select-none ${
            isExpanded ? 'max-w-2xl' : 'max-w-[540px]'
          }`}
        >
          {!imageLoaded && !imageError && (
            <div className="w-full aspect-[1024/1656] flex flex-col items-center justify-center gap-2 bg-amber-50/80 rounded-xl">
              <div className="w-8 h-8 border-2 border-t-transparent border-amber-600 rounded-full animate-spin" />
              <span className="text-xs font-mono text-amber-900 animate-pulse">
                جاري تحميل صورة الصفحة {currentPage}...
              </span>
            </div>
          )}

          {imageError ? (
            <div className="w-full aspect-[1024/1656] flex flex-col items-center justify-center gap-3 bg-amber-50/90 rounded-xl p-6 text-center text-amber-950">
              <p className="text-sm font-bold">تعذر تحميل صورة صفحة المصحف حالياً</p>
              <button
                type="button"
                onClick={() => {
                  setImageUrlIndex(0);
                  setImageError(false);
                  setImageLoaded(false);
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : (
            <div className={`relative w-full ${imageLoaded ? 'block' : 'hidden'}`}>
              <img
                src={activeImageUrl}
                alt={`صفحة المصحف الشريف ${currentPage}`}
                className="w-full h-auto block rounded-lg shadow-sm"
                draggable={false}
                onLoad={() => setImageLoaded(true)}
                onError={() => {
                  if (imageUrlIndex + 1 < imageUrls.length) {
                    setImageUrlIndex((prev) => prev + 1);
                  } else {
                    setImageError(true);
                  }
                }}
              />

              {/* Pixel-Accurate Interactive Ayah Overlay */}
              {ayahRects.length > 0 && (
                <svg
                  viewBox={`0 0 ${MUSHAF_IMAGE_WIDTH} ${MUSHAF_IMAGE_HEIGHT}`}
                  className="absolute inset-0 w-full h-full"
                  preserveAspectRatio="none"
                  aria-label={`Clickable ayahs on page ${currentPage}`}
                >
                  {groupedAyahRects.map(([key, group]) => {
                    const isHovered = hoveredAyahKey === key;
                    const isSelected =
                      selectedAyah?.surah === group.surah &&
                      selectedAyah?.ayah === group.ayah;

                    const fillColor = isSelected
                      ? 'rgba(217, 119, 6, 0.28)'
                      : isHovered
                        ? 'rgba(245, 158, 11, 0.18)'
                        : 'transparent';

                    const strokeColor = isSelected
                      ? 'rgba(180, 83, 9, 0.65)'
                      : 'transparent';

                    return (
                      <g
                        key={key}
                        onClick={() => handleAyahClick(group.surah, group.ayah)}
                        onMouseEnter={() => setHoveredAyahKey(key)}
                        onMouseLeave={() => setHoveredAyahKey(null)}
                        className="cursor-pointer transition-colors"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleAyahClick(group.surah, group.ayah);
                          }
                        }}
                      >
                        <title>{`سورة ${QURAN_SURAHS.find((s) => s.id === group.surah)?.nameArabic || group.surah} — الآية ${group.ayah} (انقر لعرض التفسير)`}</title>
                        {group.rects.map((r, idx) => (
                          <rect
                            key={`${key}-${idx}`}
                            x={r.x}
                            y={r.y}
                            width={r.width}
                            height={r.height}
                            rx={6}
                            ry={6}
                            fill={fillColor}
                            stroke={strokeColor}
                            strokeWidth={isSelected ? 2 : 0}
                          />
                        ))}
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Inline Clicked Ayah Tafseer Drawer (Non-blocking, directly below the Mushaf page) */}
      {selectedAyah && (
        <div
          className="rounded-2xl p-4 shadow-xl flex flex-col gap-3 tafseer-surface"
          id="mushaf-inline-tafseer-panel"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] pb-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 tafseer-title" />
              <span className="font-bold tafseer-title text-sm">
                {isEn
                  ? `Surah ${selectedSurahMeta?.name || selectedAyah.surah} — Ayah ${selectedAyah.ayah}`
                  : `سورة ${selectedSurahMeta?.nameArabic || selectedAyah.surah} — الآية ${selectedAyah.ayah}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleOpenAsbabNuzul(selectedAyah.surah, selectedAyah.ayah)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg tafseer-action-btn text-[11px] font-bold cursor-pointer"
              >
                <Info className="w-3.5 h-3.5 tafseer-title" />
                <span>{isEn ? 'Revelation reasons' : 'أسباب النزول'}</span>
              </button>

              {onOpenTafseer && (
                <button
                  type="button"
                  onClick={() => onOpenTafseer(selectedAyah.surah, selectedAyah.ayah)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg tafseer-action-btn is-active text-[11px] font-bold cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Full Tafseer Page' : 'صفحة التفسير الكاملة'}</span>
                </button>
              )}

              {onPlaySurah && (
                <button
                  type="button"
                  onClick={() => onPlaySurah(selectedAyah.surah)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg tafseer-action-btn text-[11px] font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 tafseer-title" />
                  <span>{isEn ? 'Recite Surah' : 'تلاوة السورة'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedAyah(null)}
                className="p-1 rounded-lg tafseer-action-btn cursor-pointer"
                title={isEn ? 'Close' : 'إغلاق'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scholar Quick Switcher */}
          <div className="flex flex-wrap gap-1.5">
            {TAFSEER_AUTHORS.map((author) => (
              <button
                key={author.id}
                type="button"
                onClick={() => setSelectedAuthorId(author.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer tafseer-author-btn ${
                  selectedAuthorId === author.id ? 'is-selected' : ''
                }`}
              >
                {isEn ? author.nameEnglish : author.nameArabic}
              </button>
            ))}
          </div>

          {/* Ayah Text + Tafseer Content */}
          <div className={`p-3.5 rounded-xl tafseer-body-box max-h-64 overflow-y-auto flex flex-col gap-2.5 ${isEn ? 'text-left' : 'text-right'}`}>
            {tafseerLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 tafseer-title text-xs">
                <RotateCw className="w-4 h-4 animate-spin" />
                <span>{isEn ? 'Loading Tafseer...' : 'جاري تحميل التفسير...'}</span>
              </div>
            ) : (
              <>
                {inlineTafseer?.arabicText && (
                  <p className="font-quran-arabic text-lg tafseer-title leading-loose border-b border-[var(--border-color)] pb-2 text-right" dir="rtl">
                    {inlineTafseer.arabicText}
                  </p>
                )}
                {isEn && inlineTafseer?.englishText && (
                  <p className="text-xs tafseer-text-muted italic border-b border-[var(--border-color)] pb-2" dir="ltr">
                    “{inlineTafseer.englishText}”
                  </p>
                )}
                <p className="font-serif text-sm leading-loose tafseer-text-primary whitespace-pre-line" dir={isEn ? 'ltr' : 'rtl'}>
                  {inlineTafseer?.tafseerText}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {/* Surah Index Modal */}
      {isIndexOpen && (
        <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="tafseer-modal-card rounded-2xl p-5 max-w-2xl w-full max-h-[85vh] flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3">
              <span className="font-bold tafseer-title text-base flex items-center gap-2">
                <Book className="w-5 h-5" />
                <span>فهرس سور القرآن الكريم</span>
              </span>
              <button
                type="button"
                onClick={() => setIsIndexOpen(false)}
                className="p-1 rounded-lg tafseer-action-btn cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              placeholder="ابحث باسم السورة أو رقم الصفحة..."
              value={surahFilterQuery}
              onChange={(e) => setSurahFilterQuery(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl tafseer-select-wrap focus:outline-none"
            />

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {QURAN_SURAHS.filter(
                (s) =>
                  !surahFilterQuery ||
                  s.name.toLowerCase().includes(surahFilterQuery.toLowerCase()) ||
                  s.nameArabic.includes(surahFilterQuery) ||
                  String(s.id) === surahFilterQuery ||
                  String(s.page) === surahFilterQuery
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpToSurah(s)}
                  className="p-3 rounded-xl tafseer-author-btn flex items-center justify-between text-right cursor-pointer transition-colors"
                >
                  <div>
                    <div className="font-bold tafseer-text-primary text-sm">
                      {s.id}. سورة {s.nameArabic}
                    </div>
                    <div className="text-[11px] tafseer-text-muted">
                      {s.name} • {s.verses} آيات
                    </div>
                  </div>
                  <span className="px-2 py-1 rounded tafseer-subpanel tafseer-title font-mono text-xs">
                    صفحة {s.page}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
