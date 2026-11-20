import { httpGetJson } from '../../lib/api/httpClient';
import { apiConfig } from '../../lib/config/env';

interface AlQuranSurahResponse {
  code: number;
  data?: { ayahs?: Array<{ numberInSurah: number; text: string }> };
}

interface QdcAudioResponse {
  audio_files?: Array<{
    audio_url?: string;
    duration?: number;
    verse_timings?: Array<{ verse_key: string; timestamp_from: number; timestamp_to: number }>;
  }>;
}

export const quranApiService = {
  async getSurahArabic(surahNum: number) {
    const json = await httpGetJson<AlQuranSurahResponse>(
      `${apiConfig.alQuranCloudBaseUrl}/surah/${surahNum}/quran-uthmani`
    );
    return json.code === 200 && json.data?.ayahs ? json.data.ayahs : [];
  },

  async getSurahEnglish(surahNum: number) {
    const json = await httpGetJson<AlQuranSurahResponse>(
      `${apiConfig.alQuranCloudBaseUrl}/surah/${surahNum}/en.sahih`
    );
    return json.code === 200 && json.data?.ayahs ? json.data.ayahs : [];
  },

  async getReciterAudioSegments(qdcId: number, surahNum: number) {
    const json = await httpGetJson<QdcAudioResponse>(
      `${apiConfig.quranCdnBaseUrl}/audio/reciters/${qdcId}/audio_files?chapter=${surahNum}&segments=true`
    );
    return json.audio_files?.[0] ?? null;
  },
};

