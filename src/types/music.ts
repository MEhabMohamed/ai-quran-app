export interface LyricsLine {
  text: string;
  time: number; // in seconds
  duration: number; // in seconds
}

export type MusicGenre = 'synthwave' | 'lofi' | 'cyberpunk' | 'cozy' | 'minimalist';

export interface ChordProgression {
  chords: string[]; // e.g. ["Am", "F", "C", "G"]
  frequencies: number[][]; // frequencies for the chords (triad or tetrad)
}

export interface Surah {
  id: string;
  title: string;
  artist: string;
  genre: MusicGenre;
  tempo: number; // BPM
  key: string;
  lyrics: LyricsLine[];
  chords: string[]; // standard Roman numerals or chord symbols
  seed: number; // to generate reproducible audio metadata
  duration: number; // total duration in seconds
  isCustom?: boolean;
  audioUrl?: string;
  fallbackUrls?: string[];
  isStreamTrack?: boolean;
  chapterId?: number;
  reciterId?: number;
  isRecitationOnly?: boolean;
  isQuran?: boolean;
}

export interface VoiceOption {
  id: string;
  name: string;
  gender: 'male' | 'female' | 'robot';
}

export interface PlayerState {
  isPlaying: boolean;
  isMuted: boolean;
  volume: number; // 0 to 1
  currentTime: number;
  duration: number;
  currentSurahId: string | null;
  selectedVoiceId: string | null;
  voiceGender: 'male' | 'female' | 'robot';
  shuffle: boolean;
  loop: boolean;
}

export type ThemeId = 'mushaf' | 'kiswa' | 'parchment' | 'noor' | 'fajr';

export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
}
