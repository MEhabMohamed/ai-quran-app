import React, { useState, useEffect, useMemo } from 'react';
import { 
  Book, 
  ChevronLeft, 
  ChevronRight, 
  Languages, 
  Maximize2,
  Minimize2, 
  RotateCw, 
  X, 
  BookOpen,
  Info,
  Play
} from 'lucide-react';
import { QURAN_SURAHS, type SurahMeta } from '../data/quranMetadata';
import { fetchAsbabNuzul } from '../services/TafseerService';

export type QuranVersion = 'arabic' | 'english' | 'dual';

interface AyahData {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | any;
  surah: {
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    numberOfAyahs: number;
    revelationType: string;
  };
}

// In-memory cache across pages & editions for instant flipping
const pageCache: Record<string, AyahData[]> = {};

// Convert latin digits to Eastern Arabic numerals for Quranic ayah badges
function toArabicNumerals(num: number): string {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).replace(/[0-9]/g, (w) => arabicDigits[+w]);
}

interface QuranPageViewerProps {
  onPlaySurah?: (surahNumber: number) => void;
  onOpenTafseer?: (surahNumber: number, ayahNumber: number) => void;
}

export const QuranPageViewer: React.FC<QuranPageViewerProps> = ({
  onPlaySurah,
  onOpenTafseer
}) => {
  const [currentPage, setCurrentPage] = useState<number>(() => {
    const saved = localStorage.getItem('quran_last_page');
    const parsed = saved ? parseInt(saved, 10) : 1;
    return (!isNaN(parsed) && parsed >= 1 && parsed <= 604) ? parsed : 1;
  });

  const [version, setVersion] = useState<QuranVersion>('arabic');
  const [ayahsArabic, setAyahsArabic] = useState<AyahData[]>([]);
  const [ayahsEnglish, setAyahsEnglish] = useState<AyahData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Jump / Index Modal states
  const [isIndexOpen, setIsIndexOpen] = useState<boolean>(false);
  const [surahFilterQuery, setSurahFilterQuery] = useState<string>('');
  const [inputPageNumber, setInputPageNumber] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Ayah Action Modal / Popup
  const [activeAyahMenu, setActiveAyahMenu] = useState<{ surah: number; ayah: number; text: string } | null>(null);

  // Asbab Al-Nuzul Modal / Box State
  const [asbabText, setAsbabText] = useState<string | null>(null);
  const [isAsbabOpen, setIsAsbabOpen] = useState<boolean>(false);
  const [asbabLoading, setAsbabLoading] = useState<boolean>(false);

  // Save current page to local storage
  // Save current page to local storage
  useEffect(() => {
    try {
      localStorage.setItem('quran_last_page', String(currentPage));
    } catch {
      // ignore
    }
  }, [currentPage]);

  // Fetch page data for both Arabic and English versions
  useEffect(() => {
    let isCancelled = false;

    const fetchPage = async () => {
      setIsLoading(true);
      setLoadError(null);

      const arabicKey = `arabic_${currentPage}`;
      const englishKey = `english_${currentPage}`;

      let arabicData = pageCache[arabicKey];
      let englishData = pageCache[englishKey];

      try {
        const promises: Promise<any>[] = [];

        if (!arabicData) {
          promises.push(
            fetch(`https://api.alquran.cloud/v1/page/${currentPage}/quran-uthmani`)
              .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
              })
              .then(json => {
                if (json.code === 200 && json.data?.ayahs) {
                  pageCache[arabicKey] = json.data.ayahs;
                  return { type: 'arabic', data: json.data.ayahs };
                }
                throw new Error(json.status || 'Failed to fetch Arabic page');
              })
          );
        }

        if (!englishData) {
          promises.push(
            fetch(`https://api.alquran.cloud/v1/page/${currentPage}/en.sahih`)
              .then(res => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
              })
              .then(json => {
                if (json.code === 200 && json.data?.ayahs) {
                  pageCache[englishKey] = json.data.ayahs;
                  return { type: 'english', data: json.data.ayahs };
                }
                throw new Error(json.status || 'Failed to fetch English page');
              })
          );
        }

        if (promises.length > 0) {
          const results = await Promise.allSettled(promises);
          if (isCancelled) return;

          for (const res of results) {
            if (res.status === 'fulfilled') {
              if (res.value.type === 'arabic') arabicData = res.value.data;
              if (res.value.type === 'english') englishData = res.value.data;
            }
          }
        }

        if (!isCancelled) {
          if (arabicData) setAyahsArabic(arabicData);
          if (englishData) setAyahsEnglish(englishData);

          if (!arabicData && !englishData) {
            setLoadError('Unable to load verses from API. Please check your internet connection.');
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          setLoadError(err.message || 'Error fetching page verses.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchPage();

    return () => {
      isCancelled = true;
    };
  }, [currentPage]);

  // Load Asbab Nuzul for modal
  const handleOpenAsbabNuzul = async (surahNum: number, ayahNum: number) => {
    setIsAsbabOpen(true);
    setAsbabLoading(true);
    try {
      const text = await fetchAsbabNuzul(surahNum, ayahNum);
      setAsbabText(text);
    } catch {
      setAsbabText("يتعذر تحميل سبب النزول لهذا النص.");
    } finally {
      setAsbabLoading(false);
    }
  };

  // Handle jump to specific page
  const jumpToPage = (pageNum: number) => {
    if (pageNum >= 1 && pageNum <= 604) {
      setCurrentPage(pageNum);
      setIsIndexOpen(false);
      setInputPageNumber('');
      setActiveAyahMenu(null);
      setIsAsbabOpen(false);
    }
  };

  // Handle jump to specific Surah
  const jumpToSurah = (surah: SurahMeta) => {
    jumpToPage(surah.page);
  };

  // Surahs present on current page
  const currentSurahs = useMemo(() => {
    const list = ayahsArabic.length > 0 ? ayahsArabic : ayahsEnglish;
    const map = new Map<number, { id: number; name: string; englishName: string }>();
    for (const a of list) {
      if (!map.has(a.surah.number)) {
        map.set(a.surah.number, {
          id: a.surah.number,
          name: a.surah.name,
          englishName: a.surah.englishName
        });
      }
    }
    return Array.from(map.values());
  }, [ayahsArabic, ayahsEnglish]);

  // Current Juz & Hizb info
  const pageMeta = useMemo(() => {
    const source = ayahsArabic[0] || ayahsEnglish[0];
    if (!source) return { juz: 1, hizb: 1 };
    return {
      juz: source.juz,
      hizb: source.hizbQuarter
    };
  }, [ayahsArabic, ayahsEnglish]);

  // Helper to clean Arabic bismillah when rendered inside verse 1
  const cleanArabicText = (ayah: AyahData) => {
    let text = ayah.text.trim();
    const bismillahPrefix = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
    if (ayah.numberInSurah === 1 && ayah.surah.number !== 1 && ayah.surah.number !== 9) {
      if (text.startsWith(bismillahPrefix)) {
        text = text.substring(bismillahPrefix.length).trim();
      }
    }
    return text;
  };

  return (
    <div className={`flex flex-col gap-3 w-full transition-all duration-300 ${isExpanded ? 'fixed inset-0 z-50 p-4 md:p-8 bg-black/90 backdrop-blur-xl overflow-y-auto' : ''}`} id="quran-page-viewer-root">

      {/* Top Controls Header */}
      <div className="flex flex-col gap-2 p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-sm relative z-30">
        
        {/* Row 1: Version Selector & Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          
          {/* Version Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => setVersion('arabic')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                version === 'arabic' ? 'btn-active shadow-sm' : 'bg-transparent text-theme-muted hover:text-theme-primary'
              }`}
            >
              المصحف
            </button>
            <button
              type="button"
              onClick={() => setVersion('english')}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-all ${
                version === 'english' ? 'btn-active shadow-sm' : 'bg-transparent text-theme-muted hover:text-theme-primary'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setVersion('dual')}
              className={`px-2 py-1 rounded text-[11px] font-semibold transition-all flex items-center gap-1 ${
                version === 'dual' ? 'btn-active shadow-sm' : 'bg-transparent text-theme-muted hover:text-theme-primary'
              }`}
            >
              <Languages className="w-3 h-3" /> مزدوج
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 ml-auto">
            {/* Asbab Nuzul Optional Toggle for Page */}
            <button
              type="button"
              onClick={() => {
                const firstAyah = ayahsArabic[0] || ayahsEnglish[0];
                if (firstAyah) {
                  handleOpenAsbabNuzul(firstAyah.surah.number, firstAyah.numberInSurah);
                }
              }}
              className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/30 transition-all flex items-center gap-1 shadow-sm cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>أسباب النزول</span>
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
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Row 2: Page Jump Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60">
          
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => jumpToPage(currentPage - 1)}
              disabled={currentPage <= 1 || isLoading}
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
              disabled={currentPage >= 604 || isLoading}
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
                placeholder="انتقال"
                value={inputPageNumber}
                onChange={(e) => setInputPageNumber(e.target.value)}
                className="w-14 px-1.5 py-1 text-xs text-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] text-theme-primary placeholder-theme-muted focus:outline-none focus:border-[var(--accent-primary)]"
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

      {/* Main Quran Page Content Reader with Authentic Madani Mushaf Styling */}
      <div 
        className="relative bg-[#fbf8ee] text-[#1c1917] dark:bg-emerald-950/90 dark:text-amber-50 rounded-2xl p-4 md:p-8 border-4 border-amber-600/40 shadow-2xl overflow-hidden flex flex-col justify-between"
        id="quran-mushaf-display-container"
        style={{ minHeight: isExpanded ? 'calc(100vh - 180px)' : '480px' }}
      >
        {/* Authentic Islamic Golden Border Frame */}
        <div className="absolute inset-2 border-2 border-amber-500/30 rounded-xl pointer-events-none" />

        {/* Top Page Header (Surah Name Right, Juz/Hizb Left) */}
        <div className="flex items-center justify-between text-xs font-arabic-title text-amber-800 dark:text-amber-300 pb-3 border-b border-amber-500/30 mb-4 select-none">
          <span className="font-bold">سورة {currentSurahs[0]?.name || '...'}</span>
          <span className="text-[11px] font-mono">الجزء {pageMeta.juz} • الحزب {pageMeta.hizb}</span>
        </div>

        {/* Loading Spinner */}
        {isLoading && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 z-10">
            <div className="w-8 h-8 border-2 border-t-transparent border-amber-400 rounded-full animate-spin" />
            <span className="text-xs font-mono text-amber-200 animate-pulse">جاري تحميل الصفحة {currentPage}...</span>
          </div>
        )}

        {/* Verses Text Layout */}
        {!loadError && ayahsArabic.length > 0 && (
          <div className="flex-1 flex flex-col justify-center text-center leading-[2.6] font-quran-arabic text-xl md:text-2xl" dir="rtl">
            {ayahsArabic.map((ayah, idx) => {
              const isNewSurah = ayah.numberInSurah === 1;
              const showBismillah = isNewSurah && ayah.surah.number !== 1 && ayah.surah.number !== 9;
              const cleanedText = cleanArabicText(ayah);

              return (
                <React.Fragment key={ayah.number || idx}>
                  {/* Surah Header Banner */}
                  {isNewSurah && (
                    <div className="my-4 py-2 px-4 rounded-xl bg-gradient-to-r from-amber-700/20 via-amber-600/30 to-amber-700/20 border border-amber-500/40 text-center select-none shadow-sm">
                      <div className="font-arabic-title text-xl md:text-2xl font-bold text-amber-900 dark:text-amber-200">
                        سورة {ayah.surah.name}
                      </div>
                      <div className="text-xs font-mono text-amber-700 dark:text-amber-300/80 mt-0.5">
                        {ayah.surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} • {ayah.surah.numberOfAyahs} آيات
                      </div>
                      {showBismillah && (
                        <div className="font-quran-arabic text-lg text-amber-800 dark:text-amber-300 mt-2">
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </div>
                      )}
                    </div>
                  )}

                  {/* Clickable Ayah Token */}
                  <span
                    onClick={() => setActiveAyahMenu({ surah: ayah.surah.number, ayah: ayah.numberInSurah, text: cleanedText })}
                    className="inline cursor-pointer hover:bg-amber-500/20 hover:text-amber-900 dark:hover:text-amber-300 rounded px-1 transition-all py-0.5"
                    title={`انقر لعرض التفسير وأسباب النزول (الآية ${ayah.numberInSurah})`}
                  >
                    {cleanedText}
                    <span className="inline-flex items-center justify-center mx-1 text-amber-600 dark:text-amber-400 font-bold select-none text-base">
                      ﴿{toArabicNumerals(ayah.numberInSurah)}﴾
                    </span>
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* Bottom Page Footer (Page Number Centered) */}
        <div className="flex items-center justify-center pt-3 border-t border-amber-500/30 mt-4 text-xs font-mono font-bold text-amber-800 dark:text-amber-300 select-none">
          <span>{currentPage}</span>
        </div>

      </div>

      {/* Clicked Ayah Menu Modal */}
      {activeAyahMenu && (
        <div className="fixed inset-0 z-[200] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-emerald-950 border border-emerald-600 rounded-2xl p-6 max-w-lg w-full text-amber-100 shadow-2xl flex flex-col gap-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
              <span className="font-bold text-amber-300 text-sm">
                سورة {QURAN_SURAHS.find(s => s.id === activeAyahMenu.surah)?.nameArabic} - الآية {activeAyahMenu.ayah}
              </span>
              <button onClick={() => setActiveAyahMenu(null)} className="text-emerald-400 hover:text-amber-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="font-quran-arabic text-lg text-amber-200 text-right leading-relaxed bg-emerald-900/40 p-3 rounded-xl border border-emerald-800">
              {activeAyahMenu.text} ﴿{toArabicNumerals(activeAyahMenu.ayah)}﴾
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              <button
                onClick={() => {
                  const menu = activeAyahMenu;
                  setActiveAyahMenu(null);
                  if (onOpenTafseer) {
                    onOpenTafseer(menu.surah, menu.ayah);
                  }
                }}
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-amber-500/20 border border-amber-400 hover:bg-amber-500/30 text-amber-200 font-bold text-xs cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-amber-400" />
                <span>فتح التفسير</span>
              </button>

              <button
                onClick={() => {
                  const menu = activeAyahMenu;
                  setActiveAyahMenu(null);
                  handleOpenAsbabNuzul(menu.surah, menu.ayah);
                }}
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-emerald-900 border border-emerald-700 hover:bg-emerald-800 text-emerald-200 font-bold text-xs cursor-pointer"
              >
                <Info className="w-4 h-4 text-emerald-400" />
                <span>أسباب النزول</span>
              </button>

              {onPlaySurah && (
                <button
                  onClick={() => {
                    const menu = activeAyahMenu;
                    setActiveAyahMenu(null);
                    onPlaySurah(menu.surah);
                  }}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl bg-emerald-900 border border-emerald-700 hover:bg-emerald-800 text-emerald-200 font-bold text-xs cursor-pointer"
                >
                  <Play className="w-4 h-4 text-amber-400" />
                  <span>تلاوة السورة</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Asbab Nuzul Pop-up Modal */}
      {isAsbabOpen && (
        <div className="fixed inset-0 z-[200] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-emerald-950 border border-amber-500/50 rounded-2xl p-6 max-w-xl w-full text-amber-100 shadow-2xl flex flex-col gap-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
              <div className="flex items-center gap-2 text-amber-300 font-bold text-base">
                <Info className="w-5 h-5 text-amber-400" />
                <span>أسباب النزول (السياق التاريخي للآيات)</span>
              </div>
              <button onClick={() => setIsAsbabOpen(false)} className="text-emerald-400 hover:text-amber-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 bg-emerald-900/40 rounded-xl border border-emerald-800 min-h-[120px] text-right font-serif text-sm leading-relaxed text-emerald-100 max-h-[60vh] overflow-y-auto">
              {asbabLoading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-amber-300">
                  <RotateCw className="w-5 h-5 animate-spin" />
                  <span>جاري تحميل أسباب النزول...</span>
                </div>
              ) : (
                <p className="whitespace-pre-line">{asbabText}</p>
              )}
            </div>

            <button
              onClick={() => setIsAsbabOpen(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 text-amber-200 font-bold text-xs transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Index Modal */}
      {isIndexOpen && (
        <div className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-emerald-950 border border-emerald-700 rounded-2xl p-6 max-w-2xl w-full max-h-[85vh] flex flex-col gap-4 text-amber-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
              <span className="font-bold text-amber-300 text-base flex items-center gap-2">
                <Book className="w-5 h-5 text-amber-400" />
                <span>فهرس سور القرآن الكريم</span>
              </span>
              <button onClick={() => setIsIndexOpen(false)} className="text-emerald-400 hover:text-amber-200 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              placeholder="ابحث باسم السورة أو رقم الصفحة..."
              value={surahFilterQuery}
              onChange={(e) => setSurahFilterQuery(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-emerald-900/60 border border-emerald-700 text-amber-100 placeholder-emerald-400 focus:outline-none focus:border-amber-400"
            />

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {QURAN_SURAHS.filter(s =>
                !surahFilterQuery ||
                s.name.toLowerCase().includes(surahFilterQuery.toLowerCase()) ||
                s.nameArabic.includes(surahFilterQuery) ||
                String(s.id) === surahFilterQuery ||
                String(s.page) === surahFilterQuery
              ).map(s => (
                <button
                  key={s.id}
                  onClick={() => jumpToSurah(s)}
                  className="p-3 rounded-xl bg-emerald-900/40 hover:bg-emerald-800/60 border border-emerald-800 flex items-center justify-between text-right cursor-pointer transition-colors"
                >
                  <div>
                    <div className="font-bold text-amber-200 text-sm">{s.id}. سورة {s.nameArabic}</div>
                    <div className="text-[11px] text-emerald-300">{s.name} • {s.verses} آيات</div>
                  </div>
                  <span className="px-2 py-1 rounded bg-black/40 text-amber-400 font-mono text-xs">صفحة {s.page}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
