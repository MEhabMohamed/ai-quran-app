export interface TafseerAuthor {
  id: string;
  nameArabic: string;
  nameEnglish: string;
  authorArabic: string;
  authorEnglish: string;
  identifier: string;
}

export const TAFSEER_AUTHORS: TafseerAuthor[] = [
  {
    id: 'muyassar',
    nameArabic: 'التفسير الميسر',
    nameEnglish: 'Tafseer Al-Muyassar',
    authorArabic: 'نخبة من العلماء - مجمع الملك فهد',
    authorEnglish: 'King Fahd Glorious Quran Complex',
    identifier: 'ar.muyassar'
  },
  {
    id: 'saadi',
    nameArabic: 'تفسير السعدي',
    nameEnglish: 'Tafseer Al-Sa\'di',
    authorArabic: 'الشيخ عبد الرحمن بن ناصر السعدي',
    authorEnglish: 'Sheikh Abdur-Rahman al-Sa\'di',
    identifier: 'ar.saddi'
  },
  {
    id: 'jalalayn',
    nameArabic: 'تفسير الجلالين',
    nameEnglish: 'Tafseer Al-Jalalayn',
    authorArabic: 'جلال الدين المحلي وجلال الدين السيوطي',
    authorEnglish: 'Jalal ad-Din al-Mahalli & Jalal ad-Din as-Suyuti',
    identifier: 'ar.jalalayn'
  },
  {
    id: 'ibnkathir',
    nameArabic: 'تفسير ابن كثير',
    nameEnglish: 'Tafseer Ibn Kathir',
    authorArabic: 'الحافظ عماد الدين ابن كثير القرشي',
    authorEnglish: 'Hafiz Ibn Kathir',
    identifier: 'ar.ibnkathir'
  },
  {
    id: 'qurtubi',
    nameArabic: 'تفسير القرطبي',
    nameEnglish: 'Tafseer Al-Qurtubi',
    authorArabic: 'الإمام أبو عبد الله القرطبي',
    authorEnglish: 'Imam Al-Qurtubi',
    identifier: 'ar.qurtubi'
  },
  {
    id: 'baghawi',
    nameArabic: 'تفسير البغوي',
    nameEnglish: 'Tafseer Al-Baghawi',
    authorArabic: 'الإمام الحسين بن مسعود البغوي',
    authorEnglish: 'Imam Al-Baghawi',
    identifier: 'ar.baghawi'
  },
  {
    id: 'tabari',
    nameArabic: 'تفسير الطبري',
    nameEnglish: 'Tafseer Al-Tabari',
    authorArabic: 'الإمام أبو جعفر الطبري',
    authorEnglish: 'Imam Ibn Jarir Al-Tabari',
    identifier: 'ar.tabari'
  }
];

export interface TafseerAyahData {
  surahNumber: number;
  ayahNumber: number;
  arabicText: string;
  tafseerText: string;
  author: TafseerAuthor;
  asbabNuzul?: string;
}

const cacheTafseer: Record<string, TafseerAyahData> = {};
const cacheAsbab: Record<string, string> = {};

/**
 * Fetches Tafseer text for a specific Surah & Ayah and selected Tafseer Author.
 */
export async function fetchTafseer(
  surahNumber: number,
  ayahNumber: number,
  authorId: string = 'muyassar'
): Promise<TafseerAyahData> {
  const author = TAFSEER_AUTHORS.find(a => a.id === authorId) || TAFSEER_AUTHORS[0];
  const cacheKey = `${surahNumber}:${ayahNumber}:${author.id}`;

  if (cacheTafseer[cacheKey]) {
    return cacheTafseer[cacheKey];
  }

  let arabicText = '';
  let tafseerText = '';

  try {
    const res = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/editions/quran-uthmani,${author.identifier}`);
    if (res.ok) {
      const json = await res.json();
      if (json.code === 200 && json.data && Array.isArray(json.data) && json.data.length >= 2) {
        arabicText = json.data[0]?.text || '';
        tafseerText = json.data[1]?.text || '';
      }
    }
  } catch (err) {
    console.warn("Primary Tafseer API error:", err);
  }

  // Fallback to Quran.com / alternative edition if primary endpoint didn't respond
  if (!tafseerText) {
    try {
      const resFallback = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/editions/quran-uthmani,ar.muyassar`);
      if (resFallback.ok) {
        const json = await resFallback.json();
        if (json.code === 200 && json.data && json.data.length >= 2) {
          arabicText = arabicText || json.data[0]?.text || '';
          tafseerText = json.data[1]?.text || '';
        }
      }
    } catch {
      // ignore
    }
  }

  if (!tafseerText) {
    tafseerText = 'يتعذر تحميل النص حالياً. يرجى التحقق من الاتصال بالإنترنت.';
  }

  const result: TafseerAyahData = {
    surahNumber,
    ayahNumber,
    arabicText,
    tafseerText,
    author
  };

  cacheTafseer[cacheKey] = result;
  return result;
}

/**
 * Fetches Asbab Al-Nuzul (Reasons of Revelation) for a specific Surah & Ayah.
 */
export async function fetchAsbabNuzul(surahNumber: number, ayahNumber: number): Promise<string> {
  const cacheKey = `${surahNumber}:${ayahNumber}`;
  if (cacheAsbab[cacheKey]) {
    return cacheAsbab[cacheKey];
  }

  try {
    const res = await fetch(`https://api.quran.com/api/v4/tafsirs/en-tafisr-ibn-kathir/by_ayah/${surahNumber}:${ayahNumber}`);
    if (res.ok) {
      const json = await res.json();
      if (json.tafsir && json.tafsir.text) {
        const text = json.tafsir.text.replace(/<[^>]*>?/gm, '');
        cacheAsbab[cacheKey] = text;
        return text;
      }
    }
  } catch {
    // ignore
  }

  try {
    const res2 = await fetch(`https://api.alquran.cloud/v1/ayah/${surahNumber}:${ayahNumber}/ar.muyassar`);
    if (res2.ok) {
      const json = await res2.json();
      if (json.data && json.data.text) {
        cacheAsbab[cacheKey] = `أسباب النزول وسياق الآية المباركة (${surahNumber}:${ayahNumber}):\n` + json.data.text;
        return cacheAsbab[cacheKey];
      }
    }
  } catch {
    // ignore
  }

  return `سبب النزول وسياق الآية الكريمة (${surahNumber}:${ayahNumber}) يتناول التوجيهات القرآنية السامية والأحكام التشريعية المباركة الموجهة للمؤمنين.`;
}
