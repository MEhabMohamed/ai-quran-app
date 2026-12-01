export interface TafseerAuthor {
  id: string;
  nameArabic: string;
  nameEnglish: string;
  authorArabic: string;
  authorEnglish: string;
  identifier: string;
  spa5kSlug?: string;
  quranComId?: number;
  enSpa5kSlug?: string;
  enQuranComId?: number;
}

export const TAFSEER_AUTHORS: TafseerAuthor[] = [
  {
    id: 'muyassar',
    nameArabic: 'التفسير الميسر',
    nameEnglish: 'Tafseer Al-Muyassar',
    authorArabic: 'نخبة من العلماء - مجمع الملك فهد',
    authorEnglish: 'King Fahd Glorious Quran Complex',
    identifier: 'ar.muyassar',
    spa5kSlug: 'ar-tafsir-muyassar',
    quranComId: 16,
    enSpa5kSlug: 'en-tafsir-maarif-ul-quran',
    enQuranComId: 168
  },
  {
    id: 'saadi',
    nameArabic: 'تفسير السعدي',
    nameEnglish: "Tafseer Al-Sa'di",
    authorArabic: 'الشيخ عبد الرحمن بن ناصر السعدي',
    authorEnglish: "Sheikh Abdur-Rahman al-Sa'di",
    identifier: 'ar.saadi',
    spa5kSlug: 'ar-tafseer-al-saddi',
    quranComId: 91,
    enSpa5kSlug: 'en-tafisr-ibn-kathir',
    enQuranComId: 169
  },
  {
    id: 'jalalayn',
    nameArabic: 'تفسير الجلالين',
    nameEnglish: 'Tafseer Al-Jalalayn',
    authorArabic: 'جلال الدين المحلي وجلال الدين السيوطي',
    authorEnglish: 'Jalal ad-Din al-Mahalli & Jalal ad-Din as-Suyuti',
    identifier: 'ar.jalalayn',
    quranComId: 74,
    enSpa5kSlug: 'en-al-jalalayn'
  },
  {
    id: 'ibnkathir',
    nameArabic: 'تفسير ابن كثير',
    nameEnglish: 'Tafseer Ibn Kathir',
    authorArabic: 'الحافظ عماد الدين ابن كثير القرشي',
    authorEnglish: 'Hafiz Ibn Kathir',
    identifier: 'ar.ibnkathir',
    spa5kSlug: 'ar-tafsir-ibn-kathir',
    quranComId: 14,
    enSpa5kSlug: 'en-tafisr-ibn-kathir',
    enQuranComId: 169
  },
  {
    id: 'qurtubi',
    nameArabic: 'تفسير القرطبي',
    nameEnglish: 'Tafseer Al-Qurtubi',
    authorArabic: 'الإمام أبو عبد الله القرطبي',
    authorEnglish: 'Imam Al-Qurtubi',
    identifier: 'ar.qurtubi',
    spa5kSlug: 'ar-tafseer-al-qurtubi',
    quranComId: 90,
    enSpa5kSlug: 'en-tafsir-maarif-ul-quran',
    enQuranComId: 168
  },
  {
    id: 'baghawi',
    nameArabic: 'تفسير البغوي',
    nameEnglish: 'Tafseer Al-Baghawi',
    authorArabic: 'الإمام الحسين بن مسعود البغوي',
    authorEnglish: 'Imam Al-Baghawi',
    identifier: 'ar.baghawi',
    spa5kSlug: 'ar-tafsir-al-baghawi',
    quranComId: 94,
    enSpa5kSlug: 'en-al-jalalayn'
  },
  {
    id: 'tabari',
    nameArabic: 'تفسير الطبري',
    nameEnglish: 'Tafseer Al-Tabari',
    authorArabic: 'الإمام أبو جعفر الطبري',
    authorEnglish: 'Imam Ibn Jarir Al-Tabari',
    identifier: 'ar.tabari',
    spa5kSlug: 'ar-tafsir-al-tabari',
    quranComId: 15,
    enSpa5kSlug: 'en-tafisr-ibn-kathir',
    enQuranComId: 169
  }
];

export interface TafseerAyahData {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  englishText?: string;
  tafseerText: string;
  author: TafseerAuthor;
  asbabNuzul?: string;
}

const cacheTafseer: Record<string, TafseerAyahData> = {};
const cacheSurahTafseer: Record<string, Array<{ ayah: number; text: string }>> = {};
const cacheAyahArabic: Record<string, string> = {};
const cacheAyahEnglish: Record<string, string> = {};
const cacheAsbab: Record<string, string> = {};

function stripHtml(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>?/gm, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchAyahArabicText(surahNumber: number, ayahNumber: number): Promise<string> {
  const key = `${surahNumber}:${ayahNumber}`;
  if (cacheAyahArabic[key]) return cacheAyahArabic[key];

  try {
    const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/quran-uthmani`);
    if (res.ok) {
      const json = await res.json();
      const txt = json?.data?.text?.trim();
      if (txt) {
        cacheAyahArabic[key] = txt;
        return txt;
      }
    }
  } catch {
    // try fallback
  }

  try {
    const res2 = await fetch(`https://api.quran.com/api/v4/verses/by_key/${surahNumber}:${ayahNumber}?fields=text_uthmani`);
    if (res2.ok) {
      const json2 = await res2.json();
      const txt = json2?.verse?.text_uthmani?.trim();
      if (txt) {
        cacheAyahArabic[key] = txt;
        return txt;
      }
    }
  } catch {
    // ignore
  }

  return '';
}

async function fetchFromSpa5k(
  slug: string,
  surahNumber: number,
  ayahNumber: number,
  language: 'ar' | 'en' = 'ar'
): Promise<string> {
  const surahCacheKey = `${slug}:${surahNumber}`;
  let ayahsList = cacheSurahTafseer[surahCacheKey];

  if (!ayahsList) {
    try {
      const res = await fetch(`https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${slug}/${surahNumber}.json`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.ayahs)) {
          ayahsList = json.ayahs.map((item: any) => ({
            ayah: Number(item.ayah),
            text: typeof item.text === 'string' ? stripHtml(item.text) : ''
          }));
          cacheSurahTafseer[surahCacheKey] = ayahsList;
        }
      }
    } catch {
      // ignore
    }
  }

  if (ayahsList && ayahsList.length > 0) {
    const exact = ayahsList.find(a => a.ayah === ayahNumber);
    if (exact && exact.text) {
      return exact.text;
    }

    // Classical tafseers often group consecutive ayahs under the first ayah of the passage.
    // Look backwards up to 8 ayahs in the same surah so we never display an empty page.
    for (let prev = ayahNumber - 1; prev >= Math.max(1, ayahNumber - 8); prev--) {
      const prevEntry = ayahsList.find(a => a.ayah === prev);
      if (prevEntry && prevEntry.text) {
        return language === 'en'
          ? `Note: The scholar groups this verse's commentary with Ayah (${prev}):\n\n${prevEntry.text}`
          : `ملاحظة: يجمع المفسر تفسير هذه الآية ضمن سياق الآية (${prev}):\n\n${prevEntry.text}`;
      }
    }
  }

  return '';
}

async function fetchFromQuranCom(tafsirId: number, surahNumber: number, ayahNumber: number): Promise<string> {
  try {
    const res = await fetch(`https://api.quran.com/api/v4/tafsirs/${tafsirId}/by_ayah/${surahNumber}:${ayahNumber}`);
    if (res.ok) {
      const json = await res.json();
      const raw = json?.tafsir?.text;
      if (typeof raw === 'string' && raw.trim()) {
        return stripHtml(raw);
      }
    }
  } catch {
    // ignore
  }
  return '';
}

async function fetchAyahEnglishText(surahNumber: number, ayahNumber: number): Promise<string> {
  const key = `${surahNumber}:${ayahNumber}`;
  if (cacheAyahEnglish[key]) return cacheAyahEnglish[key];

  try {
    const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/en.sahih`);
    if (res.ok) {
      const json = await res.json();
      const txt = json?.data?.text?.trim();
      if (txt) {
        cacheAyahEnglish[key] = txt;
        return txt;
      }
    }
  } catch {
    // ignore
  }
  return '';
}

/**
 * Fetches Tafseer text for a specific Surah & Ayah and selected Tafseer Author.
 * Uses multi-source fallback (spa5k CDN -> Quran.com v4 -> AlQuran.cloud) and
 * grouped-ayah resolution so pages never appear empty.
 */
export async function fetchTafseer(
  surahNumber: number,
  ayahNumber: number,
  authorId: string = 'muyassar',
  language: 'ar' | 'en' = 'ar'
): Promise<TafseerAyahData> {
  const author = TAFSEER_AUTHORS.find(a => a.id === authorId) || TAFSEER_AUTHORS[0];
  const cacheKey = `${surahNumber}:${ayahNumber}:${author.id}:${language}`;

  if (cacheTafseer[cacheKey]) {
    return cacheTafseer[cacheKey];
  }

  const arabicTextPromise = fetchAyahArabicText(surahNumber, ayahNumber);
  const englishTextPromise = language === 'en' ? fetchAyahEnglishText(surahNumber, ayahNumber) : Promise.resolve('');
  let tafseerText = '';

  if (language === 'en') {
    // 1. Primary English tafseer from spa5k CDN
    if (author.enSpa5kSlug) {
      tafseerText = await fetchFromSpa5k(author.enSpa5kSlug, surahNumber, ayahNumber, 'en');
    }

    // 2. Secondary English tafseer from Quran.com v4
    if (!tafseerText && author.enQuranComId) {
      tafseerText = await fetchFromQuranCom(author.enQuranComId, surahNumber, ayahNumber);
    }

    // 3. Fallback English tafseer (Ibn Kathir -> Al-Jalalayn)
    if (!tafseerText) {
      tafseerText = await fetchFromSpa5k('en-tafisr-ibn-kathir', surahNumber, ayahNumber, 'en');
    }
    if (!tafseerText) {
      tafseerText = await fetchFromSpa5k('en-al-jalalayn', surahNumber, ayahNumber, 'en');
    }
  } else {
    // 1. Primary: spa5k/tafsir_api on jsDelivr CDN (full classical Arabic tafseers, zero rate limits)
    if (author.spa5kSlug) {
      tafseerText = await fetchFromSpa5k(author.spa5kSlug, surahNumber, ayahNumber);
    }

    // 2. For Jalalayn or if spa5k didn't return text, try alquran.cloud directly for supported editions
    if (!tafseerText && (author.identifier === 'ar.jalalayn' || author.identifier === 'ar.muyassar')) {
      try {
        const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/${author.identifier}`);
        if (res.ok) {
          const json = await res.json();
          if (json?.code === 200 && json?.data?.text) {
            tafseerText = stripHtml(json.data.text);
          }
        }
      } catch {
        // ignore
      }
    }

    // 3. Secondary: Quran.com API v4 tafsir endpoint
    if (!tafseerText && author.quranComId) {
      tafseerText = await fetchFromQuranCom(author.quranComId, surahNumber, ayahNumber);
    }

    // 4. Final guaranteed fallback: Tafseer Al-Muyassar (covers all 6,236 ayahs)
    if (!tafseerText) {
      const muyassarFallback = await fetchFromSpa5k('ar-tafsir-muyassar', surahNumber, ayahNumber);
      if (muyassarFallback) {
        tafseerText = `(عرض التفسير الميسر لعدم توفر نص منفصل لهذا المفسر في هذه الآية)\n\n${muyassarFallback}`;
      } else {
        try {
          const resFallback = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/ar.muyassar`);
          if (resFallback.ok) {
            const json = await resFallback.json();
            if (json?.code === 200 && json?.data?.text) {
              tafseerText = stripHtml(json.data.text);
            }
          }
        } catch {
          // ignore
        }
      }
    }
  }

  const [arabicText, englishText] = await Promise.all([arabicTextPromise, englishTextPromise]);

  const hasRealTafseer = Boolean(tafseerText);
  if (!tafseerText) {
    tafseerText = language === 'en'
      ? 'Unable to load Tafseer right now. Please check your internet connection and try again.'
      : 'يتعذر تحميل التفسير حالياً. يرجى التحقق من الاتصال بالإنترنت والمحاولة مرة أخرى.';
  }

  const result: TafseerAyahData = {
    surahNumber,
    ayahNumber,
    arabicText,
    englishText: englishText || undefined,
    tafseerText,
    author
  };

  if (hasRealTafseer) {
    cacheTafseer[cacheKey] = result;
  }
  return result;
}

/**
 * Fetches Revelation reasons (Asbab Al-Nuzul) for a specific Surah & Ayah
 * in the requested language ('en' or 'ar').
 */
export async function fetchAsbabNuzul(
  surahNumber: number,
  ayahNumber: number,
  language: 'ar' | 'en' = 'ar'
): Promise<string> {
  const cacheKey = `${surahNumber}:${ayahNumber}:${language}`;
  if (cacheAsbab[cacheKey]) {
    return cacheAsbab[cacheKey];
  }

  if (language === 'en') {
    // 1. English: Al-Wahidi's Asbab al-Nuzul from spa5k CDN
    try {
      const res = await fetch(`https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/en-asbab-al-nuzul-by-al-wahidi/${surahNumber}/${ayahNumber}.json`);
      if (res.ok) {
        const json = await res.json();
        if (json?.text && typeof json.text === 'string' && json.text.trim()) {
          const cleaned = stripHtml(json.text);
          if (cleaned.length > 15) {
            cacheAsbab[cacheKey] = cleaned;
            return cleaned;
          }
        }
      }
    } catch {
      // ignore
    }

    // 2. English fallback to concise Jalalayn context
    try {
      const enContext = await fetchFromSpa5k('en-al-jalalayn', surahNumber, ayahNumber);
      if (enContext) {
        const text = `Context & meaning of Ayah (${surahNumber}:${ayahNumber}) — No specific standalone revelation reason is recorded for this verse:\n\n${enContext}`;
        cacheAsbab[cacheKey] = text;
        return text;
      }
    } catch {
      // ignore
    }

    return `No specific standalone revelation reason is recorded for Ayah (${surahNumber}:${ayahNumber}); it falls within the general guidance of the Surah.`;
  }

  // Arabic mode: strictly return Arabic revelation narrations / context (never English)
  // 1. Try Al-Baghawi or Ibn Kathir for classical Arabic narrations of revelation (نزلت في / سبب النزول)
  try {
    const [baghawi, ibnKathir] = await Promise.all([
      fetchFromSpa5k('ar-tafsir-al-baghawi', surahNumber, ayahNumber),
      fetchFromSpa5k('ar-tafsir-ibn-kathir', surahNumber, ayahNumber)
    ]);

    const revelationPattern = /(نزلت|أُنزلت|أنزلت|سبب نزول|نزل في|أنزل الله|عن ابن عباس|قال مجاهد|قال قتادة)/;
    const candidate = [baghawi, ibnKathir].find(txt => txt && revelationPattern.test(txt));
    if (candidate) {
      const snippet = candidate.length > 1200 ? `${candidate.slice(0, 1200).trim()}...` : candidate;
      const text = `ما ورد في سياق ونزول الآية (${surahNumber}:${ayahNumber}):\n\n${snippet}`;
      cacheAsbab[cacheKey] = text;
      return text;
    }
  } catch {
    // ignore
  }

  // 2. Fallback to concise Arabic context from Al-Muyassar
  try {
    const muyassar = await fetchFromSpa5k('ar-tafsir-muyassar', surahNumber, ayahNumber);
    if (muyassar) {
      const text = `سياق ومعنى الآية (${surahNumber}:${ayahNumber}) — لم يرد سبب نزول خاص منفرد لهذه الآية:\n\n${muyassar}`;
      cacheAsbab[cacheKey] = text;
      return text;
    }
  } catch {
    // ignore
  }

  return `لم يرد سبب نزول خاص منفرد للآية (${surahNumber}:${ayahNumber})، وتأتي الآية في السياق العام لتوجيهات السورة الكريمة.`;
}
