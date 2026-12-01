import type { ReciterItem } from '../data/allReciters';

export type RecitationStyleType = 'tarteel' | 'tajweed' | 'taaleem' | 'other';

export interface ReciterStyleVariant {
  id: string;
  style: RecitationStyleType;
  labelArabic: string;
  labelEnglish: string;
  moshafName?: string;
  server: string;
  surahTotal: number;
  surahList?: string;
}

const STYLE_LABELS: Record<RecitationStyleType, { ar: string; en: string }> = {
  tarteel: { ar: 'ترتيل (مرتل)', en: 'Tarteel (Murattal)' },
  tajweed: { ar: 'تجويد (مجود)', en: 'Tajweed (Mujawwad)' },
  taaleem: { ar: 'تعليم (معلم)', en: 'Taaleem (Muallim)' },
  other: { ar: 'رواية أخرى', en: 'Other Style' }
};

export function classifyRecitationStyle(nameOrServer: string): RecitationStyleType {
  const s = (nameOrServer || '').toLowerCase();
  if (
    s.includes('مو-لم') ||
    s.includes('معلم') ||
    s.includes('تعليم') ||
    s.includes('mo-lim') ||
    s.includes('moallim') ||
    s.includes('muallim') ||
    s.includes('teacher')
  ) {
    return 'taaleem';
  }
  if (
    s.includes('مجود') ||
    s.includes('تجويد') ||
    s.includes('mojawwad') ||
    s.includes('mujawwad') ||
    s.includes('mjwd') ||
    s.includes('tajweed')
  ) {
    return 'tajweed';
  }
  if (
    s.includes('مرتل') ||
    s.includes('ترتيل') ||
    s.includes('murattal') ||
    s.includes('tarteel') ||
    s.includes('حفص') ||
    s.includes('hafs')
  ) {
    return 'tarteel';
  }
  return 'tarteel';
}

function normalizeServer(url: string): string {
  if (!url) return '';
  return url.endsWith('/') ? url : `${url}/`;
}

// Curated instant variants for the most renowned reciters with Tarteel / Tajweed / Taaleem editions
const CURATED_VARIANTS_BY_KEY: Record<string, ReciterStyleVariant[]> = {
  minshawi: [
    {
      id: 'minshawi-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server10.mp3quran.net/minsh/',
      surahTotal: 114
    },
    {
      id: 'minshawi-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server10.mp3quran.net/minsh/Almusshaf-Al-Mojawwad/',
      surahTotal: 114
    },
    {
      id: 'minshawi-taaleem',
      style: 'taaleem',
      labelArabic: STYLE_LABELS.taaleem.ar,
      labelEnglish: STYLE_LABELS.taaleem.en,
      server: 'https://server10.mp3quran.net/minsh/Almusshaf-Al-Mo-lim/',
      surahTotal: 114
    }
  ],
  husary: [
    {
      id: 'husary-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server13.mp3quran.net/husr/',
      surahTotal: 114
    },
    {
      id: 'husary-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad/',
      surahTotal: 114
    },
    {
      id: 'husary-taaleem',
      style: 'taaleem',
      labelArabic: STYLE_LABELS.taaleem.ar,
      labelEnglish: STYLE_LABELS.taaleem.en,
      server: 'https://server13.mp3quran.net/husr/Almusshaf-Al-Mo-lim/',
      surahTotal: 114
    }
  ],
  abdulbaset: [
    {
      id: 'basit-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server7.mp3quran.net/basit/',
      surahTotal: 114
    },
    {
      id: 'basit-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server7.mp3quran.net/basit/Almusshaf-Al-Mojawwad/',
      surahTotal: 114
    }
  ],
  maher: [
    {
      id: 'maher-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server12.mp3quran.net/maher/',
      surahTotal: 114
    },
    {
      id: 'maher-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server12.mp3quran.net/maher/Almusshaf-Al-Mojawwad/',
      surahTotal: 114
    }
  ],
  banna: [
    {
      id: 'banna-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server8.mp3quran.net/bna/',
      surahTotal: 114
    },
    {
      id: 'banna-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server8.mp3quran.net/bna/Almusshaf-Al-Mojawwad/',
      surahTotal: 114
    }
  ],
  mustafa: [
    {
      id: 'mustafa-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server8.mp3quran.net/mustafa/',
      surahTotal: 114
    },
    {
      id: 'mustafa-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server8.mp3quran.net/mustafa/Almusshaf-Al-Mojawwad/',
      surahTotal: 114
    }
  ],
  tablaway: [
    {
      id: 'tablaway-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server12.mp3quran.net/tblawi/',
      surahTotal: 114
    },
    {
      id: 'tablaway-tajweed',
      style: 'tajweed',
      labelArabic: STYLE_LABELS.tajweed.ar,
      labelEnglish: STYLE_LABELS.tajweed.en,
      server: 'https://server12.mp3quran.net/tblawi/Al-Mojawwad/',
      surahTotal: 114
    }
  ],
  tunaiji: [
    {
      id: 'tunaiji-tarteel',
      style: 'tarteel',
      labelArabic: STYLE_LABELS.tarteel.ar,
      labelEnglish: STYLE_LABELS.tarteel.en,
      server: 'https://server12.mp3quran.net/tnjy/',
      surahTotal: 114
    },
    {
      id: 'tunaiji-taaleem',
      style: 'taaleem',
      labelArabic: STYLE_LABELS.taaleem.ar,
      labelEnglish: STYLE_LABELS.taaleem.en,
      server: 'https://server12.mp3quran.net/tnjy/Almusshaf-Al-Mo-lim/',
      surahTotal: 114
    }
  ]
};

function getCuratedKey(reciter: ReciterItem): string | null {
  const en = (reciter.name || '').toLowerCase();
  const ar = reciter.nameArabic || '';
  if (en.includes('minshawi') || ar.includes('المنشاوي')) return 'minshawi';
  if (en.includes('husary') || en.includes('hussary') || ar.includes('الحصري')) return 'husary';
  if (en.includes('basit') || en.includes('baset') || ar.includes('عبد الباسط') || ar.includes('عبدالباسط')) return 'abdulbaset';
  if (en.includes('meaqli') || en.includes('muaiqly') || ar.includes('المعيقلي')) return 'maher';
  if (en.includes('banna') || ar.includes('البنا')) return 'banna';
  if (en.includes('mustafa ismail') || en.includes('mostafa ismaeel') || ar.includes('مصطفى إسماعيل')) return 'mustafa';
  if (en.includes('tablaw') || ar.includes('الطبلاوي')) return 'tablaway';
  if (en.includes('tunaiji') || ar.includes('الطنيجي')) return 'tunaiji';
  return null;
}

// Cache for MP3Quran v3 reciters API response
let mp3QuranRecitersPromise: Promise<any[]> | null = null;
let mp3QuranRecitersCache: any[] | null = null;

async function fetchMp3QuranReciters(): Promise<any[]> {
  if (mp3QuranRecitersCache) return mp3QuranRecitersCache;
  if (!mp3QuranRecitersPromise) {
    mp3QuranRecitersPromise = fetch('https://www.mp3quran.net/api/v3/reciters?language=ar')
      .then(res => (res.ok ? res.json() : null))
      .then(json => {
        const list = Array.isArray(json?.reciters) ? json.reciters : [];
        if (list.length > 0) {
          mp3QuranRecitersCache = list;
        } else {
          mp3QuranRecitersPromise = null;
        }
        return list;
      })
      .catch(() => {
        mp3QuranRecitersPromise = null;
        return [];
      });
  }
  return mp3QuranRecitersPromise;
}

/**
 * Returns instant curated + default recitation style variants for a reciter.
 */
export function getImmediateReciterStyles(reciter: ReciterItem): ReciterStyleVariant[] {
  const curatedKey = getCuratedKey(reciter);
  const variants: ReciterStyleVariant[] = curatedKey ? [...CURATED_VARIANTS_BY_KEY[curatedKey]] : [];

  const defaultServer = normalizeServer(reciter.server);
  if (defaultServer && !variants.some(v => normalizeServer(v.server) === defaultServer)) {
    const style = classifyRecitationStyle(defaultServer);
    variants.unshift({
      id: `default-${reciter.id}-${style}`,
      style,
      labelArabic: STYLE_LABELS[style].ar,
      labelEnglish: STYLE_LABELS[style].en,
      server: defaultServer,
      surahTotal: reciter.surahTotal || 114,
      surahList: reciter.surahList
    });
  }

  return variants;
}

/**
 * Dynamically enriches a reciter's available Tarteel / Tajweed / Taaleem variants from MP3Quran API v3.
 */
export async function getReciterStyleVariants(reciter: ReciterItem): Promise<ReciterStyleVariant[]> {
  const baseVariants = getImmediateReciterStyles(reciter);
  const apiReciters = await fetchMp3QuranReciters();
  if (!apiReciters.length) return baseVariants;

  const match = apiReciters.find(
    (r: any) =>
      Number(r.id) === reciter.id ||
      (r.name && reciter.nameArabic && r.name.trim() === reciter.nameArabic.trim())
  );

  if (!match || !Array.isArray(match.moshaf) || match.moshaf.length === 0) {
    return baseVariants;
  }

  const merged: ReciterStyleVariant[] = [...baseVariants];
  for (const m of match.moshaf) {
    const server = normalizeServer(m.server || '');
    if (!server) continue;
    if (merged.some(v => normalizeServer(v.server) === server)) continue;

    const moshafName: string = m.name || '';
    const style = classifyRecitationStyle(`${moshafName} ${server}`);
    const baseLabel = STYLE_LABELS[style];

    // If we already have a variant of the same style, include the specific moshaf name to differentiate (e.g. Warsh/Qalon)
    const duplicateStyle = merged.some(v => v.style === style);
    merged.push({
      id: `moshaf-${m.id || merged.length}`,
      style,
      labelArabic: duplicateStyle && moshafName ? moshafName : baseLabel.ar,
      labelEnglish: duplicateStyle && moshafName ? `${baseLabel.en} — ${moshafName}` : baseLabel.en,
      moshafName,
      server,
      surahTotal: Number(m.surah_total) || 114,
      surahList: typeof m.surah_list === 'string' ? m.surah_list : undefined
    });
  }

  // Sort: Tarteel first, then Tajweed, then Taaleem, then others
  const order: Record<RecitationStyleType, number> = { tarteel: 0, tajweed: 1, taaleem: 2, other: 3 };
  return merged.sort((a, b) => order[a.style] - order[b.style]);
}

/**
 * Applies a chosen style variant onto a ReciterItem so downstream audio URL builders use that style's server.
 */
export function applyStyleToReciter(
  reciter: ReciterItem,
  variant: ReciterStyleVariant | null
): ReciterItem {
  if (!variant) return reciter;
  return {
    ...reciter,
    server: variant.server,
    surahTotal: variant.surahTotal || reciter.surahTotal,
    surahList: variant.surahList,
    // Clear qdcId when switching away from default Murattal so Quran with Ayat uses the selected style's MP3 audio
    qdcId: variant.style === 'tarteel' ? reciter.qdcId : undefined
  };
}
