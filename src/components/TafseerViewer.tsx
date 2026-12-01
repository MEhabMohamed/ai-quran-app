import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  User,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Search,
  BookMarked,
  Info,
  RotateCw,
  X
} from 'lucide-react';
import { QURAN_SURAHS } from '../data/quranMetadata';
import { TAFSEER_AUTHORS, fetchTafseer, fetchAsbabNuzul, type TafseerAuthor, type TafseerAyahData } from '../services/TafseerService';
import { useLanguage } from '../services/i18n';

interface TafseerViewerProps {
  initialSurah?: number;
  initialAyah?: number;
  onNavigateToQuranPages?: (surah: number, ayah: number) => void;
}

export const TafseerViewer: React.FC<TafseerViewerProps> = ({
  initialSurah = 1,
  initialAyah = 1,
  onNavigateToQuranPages
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [selectedSurah, setSelectedSurah] = useState<number>(initialSurah);
  const [selectedAyah, setSelectedAyah] = useState<number>(initialAyah);
  const [selectedAuthor, setSelectedAuthor] = useState<TafseerAuthor>(TAFSEER_AUTHORS[0]);

  const [tafseerData, setTafseerData] = useState<TafseerAyahData | null>(null);
  const [asbabText, setAsbabText] = useState<string | null>(null);
  const [showAsbab, setShowAsbab] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const currentSurahMeta = QURAN_SURAHS.find(s => s.id === selectedSurah) || QURAN_SURAHS[0];

  // Update selected surah/ayah when props change (e.g. clicked from Quran Page)
  useEffect(() => {
    setSelectedSurah(initialSurah);
    setSelectedAyah(initialAyah);
  }, [initialSurah, initialAyah]);

  // Load Tafseer text when surah, ayah, author, or language changes
  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setIsLoading(true);
      try {
        const data = await fetchTafseer(selectedSurah, selectedAyah, selectedAuthor.id, language);
        if (isMounted) {
          setTafseerData(data);
        }
      } catch (err) {
        console.error("Failed to load Tafseer:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    loadData();
    return () => { isMounted = false; };
  }, [selectedSurah, selectedAyah, selectedAuthor, language]);

  // Load Asbab Nuzul when toggled, ayah changes, or language changes
  useEffect(() => {
    if (showAsbab) {
      let isMounted = true;
      fetchAsbabNuzul(selectedSurah, selectedAyah, language).then(text => {
        if (isMounted) {
          setAsbabText(text);
        }
      });
      return () => { isMounted = false; };
    }
  }, [selectedSurah, selectedAyah, showAsbab, language]);

  const handleSurahChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const sNum = parseInt(e.target.value, 10);
    setSelectedSurah(sNum);
    setSelectedAyah(1);
    setShowAsbab(false);
  };

  const handleAyahChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const aNum = parseInt(e.target.value, 10);
    setSelectedAyah(aNum);
    setShowAsbab(false);
  };

  const handleAuthorChange = (authorId: string) => {
    const author = TAFSEER_AUTHORS.find(a => a.id === authorId) || TAFSEER_AUTHORS[0];
    setSelectedAuthor(author);
  };

  const handleNextAyah = () => {
    if (selectedAyah < currentSurahMeta.verses) {
      setSelectedAyah(prev => prev + 1);
    } else if (selectedSurah < 114) {
      setSelectedSurah(prev => prev + 1);
      setSelectedAyah(1);
    }
    setShowAsbab(false);
  };

  const handlePrevAyah = () => {
    if (selectedAyah > 1) {
      setSelectedAyah(prev => prev - 1);
    } else if (selectedSurah > 1) {
      const prevSurahNum = selectedSurah - 1;
      const prevMeta = QURAN_SURAHS.find(s => s.id === prevSurahNum) || QURAN_SURAHS[0];
      setSelectedSurah(prevSurahNum);
      setSelectedAyah(prevMeta.verses);
    }
    setShowAsbab(false);
  };

  return (
    <div className="w-full flex flex-col gap-5 p-3 sm:p-5 rounded-2xl shadow-2xl tafseer-surface" id="tafseer-viewer-root">

      {/* Top Header & Selectors Console */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-4 border-b border-[var(--border-color)]">

        {/* Title Badge */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl tafseer-action-btn is-active shadow-md">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold font-arabic-title tafseer-title">
              {isEn ? 'Holy Quran Tafseer' : 'تفسير القرآن الكريم'}
            </h2>
            <p className="text-xs tafseer-text-muted">
              {isEn ? 'Exegesis & Commentary of Holy Quran Verses' : 'تفسير وبيان آيات القرآن الكريم'}
            </p>
          </div>
        </div>

        {/* Surah & Ayah Selector Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Surah Selector */}
          <div className="flex items-center gap-1.5 tafseer-select-wrap rounded-lg px-3 py-1.5 text-xs">
            <Search className="w-3.5 h-3.5 tafseer-title" />
            <select
              value={selectedSurah}
              onChange={handleSurahChange}
              className="font-bold focus:outline-none cursor-pointer"
            >
              {QURAN_SURAHS.map(s => (
                <option key={s.id} value={s.id}>
                  {isEn
                    ? `${s.id}. Surah ${s.name} (${s.nameArabic})`
                    : `${s.id}. سورة ${s.nameArabic} (${s.name})`}
                </option>
              ))}
            </select>
          </div>

          {/* Ayah Selector */}
          <div className="flex items-center gap-1.5 tafseer-select-wrap rounded-lg px-3 py-1.5 text-xs">
            <span className="tafseer-title font-bold">{isEn ? 'Ayah:' : 'الآية:'}</span>
            <select
              value={selectedAyah}
              onChange={handleAyahChange}
              className="font-bold focus:outline-none cursor-pointer"
            >
              {Array.from({ length: currentSurahMeta.verses }, (_, i) => i + 1).map(aNum => (
                <option key={aNum} value={aNum}>
                  {aNum}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tafseer Author / Scholar Selector Banners */}
      <div className="flex flex-col gap-2">
        <label className="text-xs tafseer-title font-semibold flex items-center gap-1.5">
          <User className="w-3.5 h-3.5" />
          <span>{isEn ? 'Choose Tafseer Book & Scholar:' : 'اختر كتاب التفسير والعالم:'}</span>
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2">
          {TAFSEER_AUTHORS.map(author => {
            const isSelected = selectedAuthor.id === author.id;
            return (
              <button
                key={author.id}
                onClick={() => handleAuthorChange(author.id)}
                className={`p-2.5 rounded-xl ${isEn ? 'text-left' : 'text-right'} transition-all flex flex-col justify-between cursor-pointer tafseer-author-btn ${
                  isSelected ? 'is-selected shadow-md' : ''
                }`}
              >
                <div className="text-xs font-bold font-arabic-title mb-0.5 line-clamp-1">
                  {isEn ? author.nameEnglish : author.nameArabic}
                </div>
                <div className="text-[10px] tafseer-text-muted tafseer-author-sub line-clamp-1 opacity-80">
                  {isEn ? author.authorEnglish : author.authorArabic}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Quran Ayah & Tafseer Card */}
      <div className="flex flex-col gap-4 tafseer-subpanel rounded-2xl p-4 md:p-6 shadow-inner relative overflow-hidden">

        {/* Ayah Box */}
        <div className="p-4 md:p-6 rounded-xl tafseer-ayah-card text-center relative">
          <div className="text-xs tafseer-text-muted font-mono mb-2 flex items-center justify-between">
            <span>
              {isEn
                ? `Surah ${currentSurahMeta.name} - Ayah ${selectedAyah}`
                : `سورة ${currentSurahMeta.nameArabic} - الآية ${selectedAyah}`}
            </span>
            {onNavigateToQuranPages && (
              <button
                onClick={() => onNavigateToQuranPages(selectedSurah, selectedAyah)}
                className="text-[11px] tafseer-title hover:underline flex items-center gap-1 cursor-pointer bg-transparent border-0"
              >
                <span>{isEn ? 'View in Mushaf' : 'عرض في المصحف'}</span>
                <BookMarked className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <h3 className="text-2xl sm:text-3xl md:text-4xl font-arabic-title leading-relaxed tafseer-text-primary py-2" dir="rtl">
            {tafseerData?.arabicText || (isEn ? 'Loading Quranic verse...' : 'جاري تحميل النص القرآني...')}
          </h3>

          {isEn && tafseerData?.englishText && (
            <p className="text-sm md:text-base tafseer-text-muted leading-relaxed pt-2 border-t border-[var(--border-color)] mt-2" dir="ltr">
              “{tafseerData.englishText}”
            </p>
          )}
        </div>

        {/* Selected Scholar Info Badge */}
        <div className="flex items-center justify-between tafseer-ayah-card px-4 py-2 rounded-lg text-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 tafseer-title" />
            <span className="font-bold tafseer-title">
              {isEn ? selectedAuthor.nameEnglish : selectedAuthor.nameArabic}
            </span>
            <span className="tafseer-text-muted text-[11px]">
              ({isEn ? selectedAuthor.authorEnglish : selectedAuthor.authorArabic})
            </span>
          </div>

          {/* Revelation reasons Toggle Button */}
          <button
            onClick={() => setShowAsbab(!showAsbab)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer tafseer-action-btn ${
              showAsbab ? 'is-active' : ''
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>{isEn ? 'Revelation reasons' : 'أسباب النزول'}</span>
          </button>
        </div>

        {/* Revelation reasons Content (compact inline collapsible panel, never covers the screen) */}
        {showAsbab && (
          <div className="tafseer-asbab-card rounded-xl p-3.5 text-sm leading-relaxed animate-fadeIn">
            <div className="font-bold tafseer-title text-xs mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <BookMarked className="w-4 h-4" />
                <span>
                  {isEn ? 'Revelation reasons & Historical Context:' : 'سبب النزول والسياق التاريخي:'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setShowAsbab(false)}
                className="p-1 rounded-lg tafseer-action-btn cursor-pointer"
                title={isEn ? 'Close' : 'إغلاق'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto pr-1">
              <p
                className={`whitespace-pre-line tafseer-text-primary font-serif text-sm leading-relaxed ${isEn ? 'text-left' : 'text-right'}`}
                dir={isEn ? 'ltr' : 'rtl'}
              >
                {asbabText || (isEn ? 'Loading Revelation reasons...' : 'جاري تحميل سبب النزول...')}
              </p>
            </div>
          </div>
        )}

        {/* Tafseer Text Block */}
        <div className="p-4 md:p-6 tafseer-body-box rounded-xl min-h-[140px] flex flex-col justify-center">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 tafseer-title text-sm py-8">
              <RotateCw className="w-5 h-5 animate-spin" />
              <span>{isEn ? 'Loading Tafseer...' : 'جاري تحميل التفسير...'}</span>
            </div>
          ) : (
            <p
              className={`text-base md:text-lg leading-loose tafseer-text-primary font-serif font-medium whitespace-pre-line ${isEn ? 'text-left' : 'text-right'}`}
              dir={isEn ? 'ltr' : 'rtl'}
            >
              {tafseerData?.tafseerText || (isEn ? 'Please select a Surah and Ayah to view Tafseer.' : 'يرجى اختيار سورة وآية لعرض التفسير.')}
            </p>
          )}
        </div>

        {/* Bottom Pagination Controls */}
        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
          <button
            onClick={handlePrevAyah}
            disabled={selectedSurah === 1 && selectedAyah === 1}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl disabled:opacity-40 text-xs font-bold transition-all cursor-pointer tafseer-action-btn"
          >
            {isEn ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            <span>{isEn ? 'Previous Ayah' : 'الآية السابقة'}</span>
          </button>

          <span className="text-xs font-mono tafseer-text-muted">
            {selectedSurah}:{selectedAyah}
          </span>

          <button
            onClick={handleNextAyah}
            disabled={selectedSurah === 114 && selectedAyah === 6}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl disabled:opacity-40 text-xs font-bold transition-all cursor-pointer tafseer-action-btn"
          >
            <span>{isEn ? 'Next Ayah' : 'الآية التالية'}</span>
            {isEn ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

      </div>
    </div>
  );
};
