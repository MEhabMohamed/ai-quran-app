import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
  getEnglishQuranPage,
  type AyahRect,
  type EnglishPageAyah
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
  const [pageTurnDir, setPageTurnDir] = useState<'next' | 'prev' | 'none'>('none');

  // Arabic Mushaf page image & fallback state
  const [imageUrlIndex, setImageUrlIndex] = useState<number>(0);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);

  // English Quran page API state
  const [englishAyahs, setEnglishAyahs] = useState<EnglishPageAyah[]>([]);
  const [englishLoading, setEnglishLoading] = useState<boolean>(false);
  const [englishError, setEnglishError] = useState<boolean>(false);

  // Clickable ayah bounding boxes for the current page (Arabic Mushaf mode)
  const [ayahRects, setAyahRects] = useState<AyahRect[]>([]);
  const [hoveredAyahKey, setHoveredAyahKey] = useState<string | null>(null);
  const [selectedAyah, setSelectedAyah] = useState<{ surah: number; ayah: number } | null>(null);

  // Inline Tafseer panel state (shown when an ayah is clicked)
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>(TAFSEER_AUTHORS[0].id);
  const [inlineTafseer, setInlineTafseer] = useState<TafseerAyahData | null>(null);
  const [tafseerLoading, setTafseerLoading] = useState<boolean>(false);
  const inlineTafseerRef = useRef<HTMLDivElement | null>(null);

  // Inline Revelation reasons (Asbab Al-Nuzul) panel state
  const [isAsbabOpen, setIsAsbabOpen] = useState<boolean>(false);
  const [asbabTarget, setAsbabTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [asbabText, setAsbabText] = useState<string | null>(null);
  const [asbabLoading, setAsbabLoading] = useState<boolean>(false);

  // Index & Expanded (separate fullscreen overlay) states
  const [isIndexOpen, setIsIndexOpen] = useState<boolean>(false);
  const [surahFilterQuery, setSurahFilterQuery] = useState<string>('');
  const [inputPageNumber, setInputPageNumber] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Swipe gesture tracking (touch & pointer)
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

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

  // Allow Escape key to exit fullscreen overlay or close Surah Index modal
  useEffect(() => {
    if (!isExpanded && !isIndexOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isIndexOpen) setIsIndexOpen(false);
        else if (isExpanded) setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isExpanded, isIndexOpen]);

  // Lock background page scroll while Surah Index modal is open so mobile touch scrolling stays inside the modal
  useEffect(() => {
    if (!isIndexOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isIndexOpen]);

  // Reset image fallback & load page data whenever page or language changes
  useEffect(() => {
    let cancelled = false;
    setImageUrlIndex(0);
    setImageLoaded(false);
    setImageError(false);
    setHoveredAyahKey(null);
    setSelectedAyah(null);
    setInlineTafseer(null);
    setIsAsbabOpen(false);

    if (isEn) {
      setEnglishLoading(true);
      setEnglishError(false);
      getEnglishQuranPage(currentPage)
        .then((ayahs) => {
          if (!cancelled) {
            setEnglishAyahs(ayahs);
            setEnglishError(ayahs.length === 0);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEnglishAyahs([]);
            setEnglishError(true);
          }
        })
        .finally(() => {
          if (!cancelled) setEnglishLoading(false);
        });

      // Preload adjacent English pages for instant flipping
      if (currentPage < 604) getEnglishQuranPage(currentPage + 1).catch(() => {});
      if (currentPage > 1) getEnglishQuranPage(currentPage - 1).catch(() => {});
    } else {
      getPageAyahRects(currentPage).then((rects) => {
        if (!cancelled) {
          setAyahRects(rects);
        }
      });

      // Preload adjacent Arabic Mushaf page images for instant flipping
      if (currentPage < 604) {
        const nextImg = new Image();
        nextImg.src = getMushafPageImageUrls(currentPage + 1)[0];
      }
      if (currentPage > 1) {
        const prevImg = new Image();
        prevImg.src = getMushafPageImageUrls(currentPage - 1)[0];
      }
    }

    return () => {
      cancelled = true;
    };
  }, [currentPage, isEn]);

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

  // Auto-scroll smoothly to the inline Tafseer panel whenever an ayah is selected
  useEffect(() => {
    if (!selectedAyah) return;
    const timer = window.setTimeout(() => {
      inlineTafseerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedAyah]);

  // Determine Surahs present on the current page
  const pageSurahs = useMemo(() => {
    const ids = new Set<number>();
    if (isEn) {
      for (const a of englishAyahs) ids.add(a.surah);
    } else {
      for (const r of ayahRects) ids.add(r.surah);
    }
    if (ids.size === 0) {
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
  }, [ayahRects, englishAyahs, currentPage, isEn]);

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
    setSelectedAyah((prev) =>
      prev && prev.surah === surah && prev.ayah === ayah ? null : { surah, ayah }
    );
    setIsAsbabOpen(false);
  };

  const jumpToPage = useCallback((pageNum: number) => {
    if (pageNum >= 1 && pageNum <= 604) {
      setCurrentPage((prev) => {
        if (pageNum > prev) setPageTurnDir('next');
        else if (pageNum < prev) setPageTurnDir('prev');
        return pageNum;
      });
      setIsIndexOpen(false);
      setInputPageNumber('');
    }
  }, []);

  const jumpToSurah = (surah: SurahMeta) => {
    jumpToPage(surah.page);
  };

  // Natural book swipe:
  // - Arabic (RTL): swipe Left->Right (dx > 0) = Next page (+1), Right->Left (dx < 0) = Previous page (-1)
  // - English (LTR): swipe Right->Left (dx < 0) = Next page (+1), Left->Right (dx > 0) = Previous page (-1)
  const handleSwipeStart = (clientX: number, clientY: number) => {
    swipeStartRef.current = { x: clientX, y: clientY, time: Date.now() };
  };

  const handleSwipeEnd = (clientX: number, clientY: number) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;

    const dx = clientX - start.x;
    const dy = clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > 900) return;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.25) return;

    const goingNext = isEn ? dx < 0 : dx > 0;
    if (goingNext && currentPage < 604) {
      jumpToPage(currentPage + 1);
    } else if (!goingNext && currentPage > 1) {
      jumpToPage(currentPage - 1);
    }
  };

  const selectedSurahMeta = selectedAyah
    ? QURAN_SURAHS.find((s) => s.id === selectedAyah.surah)
    : null;

  // Reusable Inline Tafseer Card (rendered directly under the clicked Ayah in English mode, or directly under the Mushaf image in Arabic mode)
  const renderInlineTafseerPanel = () => {
    if (!selectedAyah) return null;
    return (
      <div
        ref={inlineTafseerRef}
        className="rounded-2xl p-4 shadow-xl flex flex-col gap-3 tafseer-surface my-2"
        id="mushaf-inline-tafseer-panel"
        onClick={(e) => e.stopPropagation()}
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
                onClick={() => {
                  setIsExpanded(false);
                  onOpenTafseer(selectedAyah.surah, selectedAyah.ayah);
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg tafseer-action-btn is-active text-[11px] font-bold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isEn ? 'Full Tafseer Page' : 'صفحة التفسير الكاملة'}</span>
              </button>
            )}

            {onPlaySurah && (
              <button
                type="button"
                onClick={() => {
                  setIsExpanded(false);
                  onPlaySurah(selectedAyah.surah);
                }}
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
    );
  };

  const viewerContent = (
    <div
      className={`flex flex-col gap-3 w-full transition-all duration-300 ${
        isExpanded ? 'max-w-4xl mx-auto p-3 md:p-6' : ''
      }`}
      id="quran-page-viewer-root"
    >
      {/* Prominent Return-to-Normal-Mode Banner directly over the page when expanded */}
      {isExpanded && (
        <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] shadow-lg">
          <div className="flex items-center gap-2 text-xs font-bold tafseer-title">
            <BookOpen className="w-4 h-4" />
            <span>
              {pageSurahs.map((s) => (isEn ? `Surah ${s.name}` : `سورة ${s.nameArabic}`)).join(' • ')}
              {' — '}
              {isEn ? `Page ${currentPage} / 604` : `صفحة ${currentPage} / 604`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="px-3 py-1.5 text-xs font-bold rounded-lg tafseer-action-btn is-active flex items-center gap-1.5 cursor-pointer shadow-sm"
            id="exit-quran-fullscreen-btn"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Return to normal mode' : 'العودة للوضع العادي'}</span>
          </button>
        </div>
      )}

      {/* Top Controls Header */}
      <div className="flex flex-col gap-2 p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-sm relative z-30">
        {/* Row 1: Page Surah Info & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-arabic-title text-[var(--accent-secondary)]">
            <BookOpen className="w-4 h-4" />
            <span className="font-bold">
              {pageSurahs.map((s) => (isEn ? `Surah ${s.name}` : `سورة ${s.nameArabic}`)).join(' • ')}
            </span>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            {/* Inline Revelation reasons Toggle */}
            <button
              type="button"
              onClick={() => {
                if (isAsbabOpen) {
                  setIsAsbabOpen(false);
                  return;
                }
                const firstAyah = isEn
                  ? englishAyahs[0]
                    ? { surah: englishAyahs[0].surah, ayah: englishAyahs[0].ayah }
                    : null
                  : ayahRects[0]
                    ? { surah: ayahRects[0].surah, ayah: ayahRects[0].ayah }
                    : null;
                const target = selectedAyah || firstAyah || { surah: pageSurahs[0]?.id || 1, ayah: 1 };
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
              <span>{isEn ? 'Index' : 'الفهرس'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              className="p-1.5 text-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] hover:border-[var(--accent-secondary)] text-theme-muted hover:text-theme-primary transition-all cursor-pointer"
              title={
                isExpanded
                  ? isEn ? 'Return to normal mode' : 'العودة للوضع العادي'
                  : isEn ? 'Fullscreen' : 'ملء الشاشة'
              }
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
              <span className="hidden sm:inline">{isEn ? 'Previous' : 'السابقة'}</span>
            </button>

            <div className="flex items-center gap-1.5 text-xs font-mono">
              <span className="text-theme-muted">{isEn ? 'Page' : 'صفحة'}</span>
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
              <span className="hidden sm:inline">{isEn ? 'Next' : 'التالية'}</span>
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
                placeholder={isEn ? 'Page' : 'صفحة'}
                value={inputPageNumber}
                onChange={(e) => setInputPageNumber(e.target.value)}
                className="w-16 px-1.5 py-1 text-xs text-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] text-theme-primary placeholder-theme-muted focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                className="px-2 py-1 text-xs font-semibold rounded-lg bg-[var(--accent-primary)]/20 hover:bg-[var(--accent-primary)]/40 text-theme-primary border border-[var(--accent-primary)]/40 transition-all cursor-pointer"
              >
                {isEn ? 'Go' : 'انتقل'}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Compact Inline Revelation reasons Panel */}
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

      {/* Quran Page Container (Swipeable Left/Right) */}
      <div
        className="relative rounded-2xl p-2 sm:p-4 shadow-2xl flex flex-col items-center justify-center overflow-hidden"
        id="quran-mushaf-display-container"
        onTouchStart={(e) => {
          if (e.touches.length === 1) {
            handleSwipeStart(e.touches[0].clientX, e.touches[0].clientY);
          }
        }}
        onTouchEnd={(e) => {
          if (e.changedTouches.length === 1) {
            handleSwipeEnd(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse') {
            handleSwipeStart(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          if (e.pointerType === 'mouse') {
            handleSwipeEnd(e.clientX, e.clientY);
          }
        }}
      >
        {/* Tap & Swipe Hint Bar */}
        <div className="w-full flex items-center justify-between text-[11px] mushaf-hint-bar pb-2 mb-2 px-1 select-none">
          <span className="flex items-center gap-1 font-medium">
            <Hand className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? 'Click any ayah to view its Tafseer • Swipe to turn pages'
                : 'انقر على أي آية في الصفحة لعرض تفسيرها • اسحب لتقليب الصفحات'}
            </span>
          </span>
          <span className="font-mono font-bold">
            {isEn ? `Page ${currentPage}` : `صفحة ${currentPage}`}
          </span>
        </div>

        {isEn ? (
          /* English Quran Page (Corresponding AlQuran Cloud Page API) */
          <div
            key={`en-page-${currentPage}`}
            className={`w-full mx-auto ${isExpanded ? 'max-w-3xl' : 'max-w-[640px]'} text-left ${
              pageTurnDir === 'next'
                ? 'quran-page-turn-from-right'
                : pageTurnDir === 'prev'
                  ? 'quran-page-turn-from-left'
                  : ''
            }`}
            dir="ltr"
          >
            {englishLoading ? (
              <div className="w-full min-h-[420px] flex flex-col items-center justify-center gap-2 rounded-xl p-6">
                <RotateCw className="w-6 h-6 animate-spin text-amber-700" />
                <span className="text-xs font-mono">
                  Loading Quran Page {currentPage}...
                </span>
              </div>
            ) : englishError ? (
              <div className="w-full min-h-[320px] flex flex-col items-center justify-center gap-3 rounded-xl p-6 text-center">
                <p className="text-sm font-bold">Unable to load English Quran page right now.</p>
                <button
                  type="button"
                  onClick={() => {
                    setEnglishError(false);
                    setEnglishLoading(true);
                    getEnglishQuranPage(currentPage)
                      .then((ayahs) => {
                        setEnglishAyahs(ayahs);
                        setEnglishError(ayahs.length === 0);
                      })
                      .catch(() => setEnglishError(true))
                      .finally(() => setEnglishLoading(false));
                  }}
                  className="px-4 py-2 rounded-lg tafseer-action-btn is-active text-xs font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2 py-2 px-1 sm:px-3">
                {englishAyahs.map((item, idx) => {
                  const prevItem = idx > 0 ? englishAyahs[idx - 1] : null;
                  const showSurahHeader = !prevItem || prevItem.surah !== item.surah;
                  const isSelected =
                    selectedAyah?.surah === item.surah && selectedAyah?.ayah === item.ayah;

                  return (
                    <React.Fragment key={`${item.surah}:${item.ayah}`}>
                      {showSurahHeader && (
                        <div className="mt-2 mb-1 py-2 px-3 rounded-xl border border-amber-600/30 bg-amber-500/10 text-center">
                          <div className="text-sm sm:text-base font-bold text-[#1f1205]">
                            Surah {item.surahName}
                          </div>
                          {item.ayah === 1 && item.surah !== 1 && item.surah !== 9 && (
                            <div className="text-xs italic opacity-80 mt-0.5 text-[#3b240d]">
                              In the name of Allah, the Entirely Merciful, the Especially Merciful.
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleAyahClick(item.surah, item.ayah)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer leading-relaxed text-sm sm:text-base font-serif ${
                          isSelected
                            ? 'border-amber-600 bg-amber-500/20 shadow-sm'
                            : 'border-transparent hover:border-amber-600/30 hover:bg-amber-500/10 bg-transparent'
                        }`}
                        style={{ color: '#111827' }}
                      >
                        <span className="inline-block font-mono text-xs font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-[#7c4a03] mr-2">
                          {item.surah}:{item.ayah}
                        </span>
                        <span>{item.text}</span>
                      </button>

                      {/* Tafseer panel rendered directly beneath the clicked Ayah */}
                      {isSelected && renderInlineTafseerPanel()}
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Arabic Madani Mushaf Page Image + Clickable Ayah SVG Overlay */
          <div
            key={`ar-page-${currentPage}`}
            className={`relative w-full mx-auto select-none ${
              isExpanded ? 'max-w-2xl' : 'max-w-[540px]'
            } ${
              pageTurnDir === 'next'
                ? 'quran-page-turn-from-left'
                : pageTurnDir === 'prev'
                  ? 'quran-page-turn-from-right'
                  : ''
            }`}
          >
            {!imageLoaded && !imageError && (
              <div className="w-full aspect-[1024/1656] flex flex-col items-center justify-center gap-2 rounded-xl">
                <div className="w-8 h-8 border-2 border-t-transparent border-amber-600 rounded-full animate-spin" />
                <span className="text-xs font-mono animate-pulse">
                  جاري تحميل صورة الصفحة {currentPage}...
                </span>
              </div>
            )}

            {imageError ? (
              <div className="w-full aspect-[1024/1656] flex flex-col items-center justify-center gap-3 rounded-xl p-6 text-center">
                <p className="text-sm font-bold">تعذر تحميل صورة صفحة المصحف حالياً</p>
                <button
                  type="button"
                  onClick={() => {
                    setImageUrlIndex(0);
                    setImageError(false);
                    setImageLoaded(false);
                  }}
                  className="px-4 py-2 rounded-lg tafseer-action-btn is-active text-xs font-bold cursor-pointer"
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
        )}
      </div>

      {/* Arabic Mode: Inline Clicked Ayah Tafseer Drawer directly below the Mushaf page (auto-scrolled into view) */}
      {!isEn && renderInlineTafseerPanel()}
    </div>
  );

  // Surah Index Modal rendered via Portal onto document.body with fixed viewport height, internal scrollbar, and accessible Close buttons
  const indexModal =
    isIndexOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            onClick={() => setIsIndexOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10050,
              backgroundColor: 'rgba(0, 0, 0, 0.78)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '0.75rem',
            }}
            id="surah-index-modal-backdrop"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="tafseer-modal-card rounded-2xl p-4 sm:p-5 shadow-2xl"
              style={{
                width: '100%',
                maxWidth: '42rem',
                height: '85dvh',
                maxHeight: '85dvh',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                overflow: 'hidden',
              }}
              id="surah-index-modal"
            >
              {/* Sticky Top Header with Close Button */}
              <div
                className="flex items-center justify-between border-b border-[var(--border-color)] pb-3"
                style={{ flexShrink: 0 }}
              >
                <span className="font-bold tafseer-title text-base flex items-center gap-2">
                  <Book className="w-5 h-5" />
                  <span>{isEn ? 'Holy Quran Surah Index' : 'فهرس سور القرآن الكريم'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsIndexOpen(false)}
                  className="px-2.5 py-1.5 rounded-lg tafseer-action-btn is-active cursor-pointer flex items-center gap-1 text-xs font-bold"
                  title={isEn ? 'Close' : 'إغلاق'}
                  id="surah-index-close-top"
                >
                  <X className="w-4 h-4" />
                  <span>{isEn ? 'Close' : 'إغلاق'}</span>
                </button>
              </div>

              {/* Search Input */}
              <input
                type="text"
                placeholder={
                  isEn
                    ? 'Search by Surah name or page number...'
                    : 'ابحث باسم السورة أو رقم الصفحة...'
                }
                value={surahFilterQuery}
                onChange={(e) => setSurahFilterQuery(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl tafseer-select-wrap focus:outline-none"
                style={{ flexShrink: 0 }}
              />

              {/* Scrollable Surahs List */}
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1"
                style={{
                  flex: '1 1 0%',
                  minHeight: 0,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  overscrollBehavior: 'contain',
                  alignContent: 'start',
                }}
                id="surah-index-scroll-list"
              >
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
                    className={`p-3 rounded-xl tafseer-author-btn flex items-center justify-between ${isEn ? 'text-left' : 'text-right'} cursor-pointer transition-colors`}
                  >
                    <div>
                      <div className="font-bold tafseer-text-primary text-sm">
                        {isEn ? `${s.id}. Surah ${s.name}` : `${s.id}. سورة ${s.nameArabic}`}
                      </div>
                      <div className="text-[11px] tafseer-text-muted">
                        {isEn ? `${s.nameArabic} • ${s.verses} verses` : `${s.name} • ${s.verses} آيات`}
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded tafseer-subpanel tafseer-title font-mono text-xs">
                      {isEn ? `Page ${s.page}` : `صفحة ${s.page}`}
                    </span>
                  </button>
                ))}
              </div>

              {/* Sticky Bottom Close Bar for easy mobile reach */}
              <div
                className="pt-2 border-t border-[var(--border-color)] flex justify-end"
                style={{ flexShrink: 0 }}
              >
                <button
                  type="button"
                  onClick={() => setIsIndexOpen(false)}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl tafseer-action-btn font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  id="surah-index-close-bottom"
                >
                  <X className="w-4 h-4" />
                  <span>{isEn ? 'Close Index' : 'إغلاق الفهرس'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  // When expanded, render via Portal onto document.body at top-most z-index so audio controllers never overlap it
  if (isExpanded && typeof document !== 'undefined') {
    return (
      <>
        {createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'var(--bg-primary)',
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {viewerContent}
          </div>,
          document.body
        )}
        {indexModal}
      </>
    );
  }

  return (
    <>
      {viewerContent}
      {indexModal}
    </>
  );
};
