import { httpGetJson } from '../lib/api/httpClient';
import { apiConfig } from '../lib/config/env';

export const MUSHAF_IMAGE_WIDTH = 1024;
export const MUSHAF_IMAGE_HEIGHT = 1656;

export interface AyahRect {
  surah: number;
  ayah: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EnglishPageAyah {
  surah: number;
  surahName: string;
  surahNameArabic: string;
  ayah: number;
  text: string;
  juz?: number;
}

interface AlQuranPageResponse {
  code: number;
  data?: {
    number: number;
    ayahs?: Array<{
      numberInSurah: number;
      text: string;
      juz?: number;
      surah: {
        number: number;
        name: string;
        englishName: string;
      };
    }>;
  };
}

type RawRect = [number, number, number, number, number, number]; // [surah, ayah, x1, y1, x2, y2]

const chunkCache: Record<number, Record<string, RawRect[]>> = {};
const englishPageCache: Record<number, EnglishPageAyah[]> = {};

/**
 * Returns ordered high-resolution 1024x1656 Madani Mushaf page image URLs with automatic CDN fallbacks.
 */
export function getMushafPageImageUrls(page: number): string[] {
  const safePage = Math.max(1, Math.min(604, Math.floor(page)));
  const padded = String(safePage).padStart(3, '0');
  return [
    `https://android.quran.com/data/width_1024/page${padded}.png`,
    `https://quran.islam-db.com/data/pages/quranpages_1024/images/page${padded}.png`,
    `https://cdn.jsdelivr.net/gh/GovarJabbar/Quran-PNG@master/${padded}.png`
  ];
}

/**
 * Loads pixel-accurate ayah line bounding boxes (in 1024x1656 coordinate space) for a Mushaf page.
 */
export async function getPageAyahRects(page: number): Promise<AyahRect[]> {
  const safePage = Math.max(1, Math.min(604, Math.floor(page)));
  const chunkIdx = Math.ceil(safePage / 100);

  if (!chunkCache[chunkIdx]) {
    try {
      const res = await fetch(`/mushaf-coords/chunk-${chunkIdx}.json`);
      if (res.ok) {
        chunkCache[chunkIdx] = await res.json();
      } else {
        return [];
      }
    } catch {
      return [];
    }
  }

  const rawList = chunkCache[chunkIdx]?.[String(safePage)] || [];
  return rawList.map(([surah, ayah, x1, y1, x2, y2]) => ({
    surah,
    ayah,
    x: x1,
    y: y1,
    width: Math.max(8, x2 - x1),
    height: Math.max(8, y2 - y1)
  }));
}

/**
 * Fetches the corresponding English translation (Sahih International) for a Madani Mushaf page (1-604).
 */
export async function getEnglishQuranPage(page: number): Promise<EnglishPageAyah[]> {
  const safePage = Math.max(1, Math.min(604, Math.floor(page)));
  if (englishPageCache[safePage]) {
    return englishPageCache[safePage];
  }

  const json = await httpGetJson<AlQuranPageResponse>(
    `${apiConfig.alQuranCloudBaseUrl}/page/${safePage}/en.sahih`
  );

  if (json.code === 200 && Array.isArray(json.data?.ayahs) && json.data.ayahs.length > 0) {
    const ayahs: EnglishPageAyah[] = json.data.ayahs.map((a) => ({
      surah: a.surah.number,
      surahName: a.surah.englishName,
      surahNameArabic: a.surah.name,
      ayah: a.numberInSurah,
      text: a.text,
      juz: a.juz,
    }));
    englishPageCache[safePage] = ayahs;
    return ayahs;
  }

  return [];
}
