import { useState, useEffect, useRef } from 'react';
import type { Surah, ThemeId } from './types/music';
import { AudioEngine } from './services/AudioEngine';
import { MusicGenerator, type SearchSource } from './components/MusicGenerator';
import { PlaylistManager, type RepeatMode } from './components/PlaylistManager';
import { MediaControls } from './components/MediaControls';
import { Radio, Languages, RotateCw, RotateCcw, User, SkipForward, Sparkles, Bell, BellOff } from 'lucide-react';
import { LanguageProvider, useLanguage } from './services/i18n';
import { QURAN_SURAHS } from './data/quranMetadata';
import { 
  fetchSurahTrack, 
  STREAM_RECITERS, 
  type StreamReciter,
  reciterHasSurah,
  getValidReciterForSurah
} from './components/ContinuousStream';
import { MediaNotificationService } from './services/mediaNotificationService';
import { PrivacyPolicy } from './components/PrivacyPolicy';

const DEFAULT_RECITER: StreamReciter = STREAM_RECITERS.find(r => r.id === 30) || STREAM_RECITERS[0];
const LOCAL_STORAGE_KEY = 'quran_app_state_v2';

const loadSavedState = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn("Failed to parse saved state from localStorage:", err);
  }
  return null;
};

const savedState = loadSavedState();

function AppContent() {
  const { t, language, toggleLanguage } = useLanguage();

  const [surahs, setSurahs] = useState<Surah[]>(() => savedState?.surahs || savedState?.songs || []);
  const [currentSurahId, setCurrentSurahId] = useState<string | null>(() => savedState?.currentSurahId || savedState?.currentSongId || null);
  const [activeTheme, setActiveTheme] = useState<ThemeId>(() => savedState?.activeTheme || 'mushaf');
  const [activeSource, setActiveSource] = useState<SearchSource>(() => savedState?.activeSource || 'quran');
  const [notificationControlsEnabled, setNotificationControlsEnabled] = useState<boolean>(
    () => savedState?.notificationControlsEnabled ?? true
  );

  // Continuous Stream State
  const [isStreaming, setIsStreaming] = useState<boolean>(() => Boolean(savedState?.isStreaming));
  const [streamSurah, setStreamSurah] = useState<number>(() => savedState?.streamSurah || 1);
  const [streamReciterMode, setStreamReciterMode] = useState<'single' | 'shuffle'>(() => savedState?.streamReciterMode || 'single');
  const [streamReciter, setStreamReciter] = useState<StreamReciter | null>(() => {
    if (savedState?.streamReciter) {
      return STREAM_RECITERS.find(r => r.id === savedState.streamReciter.id) || savedState.streamReciter;
    }
    return DEFAULT_RECITER;
  });
  const [streamTrack, setStreamTrack] = useState<Surah | null>(() => savedState?.streamTrack || null);

  // Synchronous references to guard against race conditions, rapid skipping and duplicate triggers
  const isAdvancingRef = useRef(false);
  const streamSurahRef = useRef(1);
  const isStreamingRef = useRef(false);
  const activeSourceRef = useRef<SearchSource>('quran');
  const streamReciterRef = useRef<StreamReciter | null>(streamReciter);
  const streamChosenReciterRef = useRef<StreamReciter | null>(streamReciter);
  const streamRetryCountRef = useRef<number>(0);
  const streamReciterModeRef = useRef<'single' | 'shuffle'>('single');
  const surahsRef = useRef<Surah[]>([]);
  const currentSurahIdRef = useRef<string | null>(null);
  const currentSurahRef = useRef<Surah | null>(null);
  const repeatModeRef = useRef<RepeatMode>('none');
  const shuffleRef = useRef<boolean>(false);
  const isPlayingRef = useRef<boolean>(false);
  const startTimeoutRef = useRef<number | null>(null);
  const playlistPausedTimeRef = useRef<number>(0);
  const streamPausedTimeRef = useRef<number>(0);
  const [resetCounter, setResetCounter] = useState(0);

  // Player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [showLyricsSection, setShowLyricsSection] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('none');

  // Keep refs in sync with state
  useEffect(() => {
    streamSurahRef.current = streamSurah;
  }, [streamSurah]);
  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);
  useEffect(() => {
    activeSourceRef.current = activeSource;
  }, [activeSource]);
  useEffect(() => {
    streamReciterRef.current = streamReciter;
  }, [streamReciter]);
  useEffect(() => {
    streamReciterModeRef.current = streamReciterMode;
  }, [streamReciterMode]);
  useEffect(() => {
    surahsRef.current = surahs;
  }, [surahs]);
  useEffect(() => {
    currentSurahIdRef.current = currentSurahId;
  }, [currentSurahId]);
  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Continuously persist critical app state to localStorage
  useEffect(() => {
    try {
      const stateToPersist = {
        surahs,
        currentSurahId,
        activeTheme,
        activeSource,
        isStreaming,
        streamSurah,
        streamReciterMode,
        streamReciter,
        streamTrack,
        notificationControlsEnabled,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(stateToPersist));
    } catch (e) {
      console.warn("Failed to persist app state:", e);
    }
  }, [surahs, currentSurahId, activeTheme, activeSource, isStreaming, streamSurah, streamReciterMode, streamReciter, streamTrack, notificationControlsEnabled]);

  // Sync mobile notification control panel toggle with native Android & Web MediaSession service
  useEffect(() => {
    MediaNotificationService.setEnabled(notificationControlsEnabled);
    if (notificationControlsEnabled && currentSurahRef.current) {
      MediaNotificationService.update(currentSurahRef.current, isPlayingRef.current);
    }
  }, [notificationControlsEnabled]);

  // Lyric Scrolling State
  const [currentLyricText, setCurrentLyricText] = useState('No Audio Loaded');

  // Singleton instance of AudioEngine
  const audioEngine = useRef<AudioEngine>(new AudioEngine());
  const lastSpokenLineIndex = useRef<number>(-1);

  const playlistCurrentSurah = surahs.find(s => s.id === currentSurahId) || null;
  const currentSurah = isStreaming
    ? (streamTrack || null)
    : playlistCurrentSurah;

  // Restore current surah state and lyric text on mount if restored from localStorage
  useEffect(() => {
    if (currentSurah) {
      currentSurahRef.current = currentSurah;
      if (currentSurah.duration) {
        setDuration(currentSurah.duration);
      }
      if (currentSurah.lyrics && currentSurah.lyrics.length > 0) {
        setCurrentLyricText(currentSurah.lyrics[0].text);
      } else if (currentSurah.artist || currentSurah.title) {
        setCurrentLyricText(currentSurah.artist || currentSurah.title);
      }
    }
  }, []);

  // Pause (do not stop) recitation when switching to Quran pages tab so playback can resume seamlessly
  useEffect(() => {
    if (activeSource === 'pages' && isPlayingRef.current) {
      audioEngine.current.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
    }
  }, [activeSource]);

  // Apply active theme class to document body
  useEffect(() => {
    document.body.className = `theme-${activeTheme}`;
  }, [activeTheme]);

  const handleTrackEndedRef = useRef<() => void>(() => {});
  const advanceStreamRef = useRef<(direction?: 1 | -1) => void>(() => {});
  const handlePlayPauseRef = useRef<() => void>(() => {});
  const handleStopRef = useRef<() => void>(() => {});
  const handleNextRef = useRef<() => void>(() => {});
  const handlePrevRef = useRef<() => void>(() => {});

  // Initialize Native Android Notification Controls & Web MediaSession
  useEffect(() => {
    MediaNotificationService.init((action) => {
      if (action === 'play') {
        if (!isPlayingRef.current) {
          handlePlayPauseRef.current();
        }
      } else if (action === 'pause') {
        if (isPlayingRef.current) {
          handlePlayPauseRef.current();
        }
      } else if (action === 'stop') {
        handleStopRef.current();
      } else if (action === 'next') {
        handleNextRef.current();
      } else if (action === 'prev') {
        handlePrevRef.current();
      }
    });
  }, []);

  // Synchronize active surah & playback state to notification control panel
  useEffect(() => {
    MediaNotificationService.update(currentSurah, isPlaying);
  }, [currentSurah, isPlaying]);

  // Register dynamic duration and lifecycle listeners on mount to resolve true durations of tracks
  useEffect(() => {
    audioEngine.current.registerDurationCallback((loadedDuration) => {
      if (loadedDuration && loadedDuration > 0 && loadedDuration !== Infinity) {
        setDuration(loadedDuration);
        if (currentSurahRef.current) {
          currentSurahRef.current = { ...currentSurahRef.current, duration: loadedDuration };
        }
        if (isStreamingRef.current) {
          setStreamTrack(prev => prev ? { ...prev, duration: loadedDuration } : null);
        } else {
          setSurahs(prevSurahs => prevSurahs.map(surah => 
            surah.id === currentSurahIdRef.current ? { ...surah, duration: loadedDuration } : surah
          ));
        }
      }
    });

    // Native ended event from HTML5 audio: advance/repeat/shuffle reliably via latest refs
    audioEngine.current.registerEndedCallback(() => {
      handleTrackEndedRef.current();
    });

    // Stream buffering listener: keep user informed while waiting for network audio data
    audioEngine.current.registerBufferingCallback((isBuffering) => {
      if (isBuffering && isStreamingRef.current) {
        setCurrentLyricText(
          language === 'ar' 
            ? 'جاري التحميل والمزامنة...' 
            : 'Buffering recitation...'
        );
      }
    });

    // Audio error event: handle gracefully without prematurely skipping surahs or restarting from 0
    audioEngine.current.registerErrorCallback((err) => {
      console.warn("[App] Audio error received:", err);
      if (isStreamingRef.current && streamRetryCountRef.current < 3) {
        streamRetryCountRef.current += 1;
        setCurrentLyricText(
          language === 'ar' 
            ? 'جاري انتظار تحميل الصوت...' 
            : 'Waiting for stream connection...'
        );
        const curTime = audioEngine.current.getCurrentTime();
        setTimeout(() => {
          if (isStreamingRef.current && currentSurahRef.current) {
            audioEngine.current.start(currentSurahRef.current, curTime);
          }
        }, 1500);
      } else {
        streamRetryCountRef.current = 0;
        setCurrentLyricText(language === 'ar' ? 'تعذر تشغيل الملف الصوتي' : 'Audio stream temporarily unavailable');
        setIsPlaying(false);
        isPlayingRef.current = false;
      }
    });
  }, [language]);

  // Handle media player time ticker update
  useEffect(() => {
    let interval: number;
    if (isPlaying) {
      interval = window.setInterval(() => {
        const time = audioEngine.current.getCurrentTime();
        setCurrentTime(time);

        // Sync lyrics for non-stream sections that have lyrics
        if (activeSourceRef.current !== 'stream' && currentSurahRef.current && currentSurahRef.current.lyrics && currentSurahRef.current.lyrics.length > 0) {
          syncLyrics(time);
        }
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentSurahId, surahs, shuffle, repeatMode, duration, isStreaming, streamSurah, streamReciterMode, streamReciter, streamTrack]);

  // Sync lyrics with play timestamps
  const syncLyrics = (time: number) => {
    if (!currentSurah || !currentSurah.lyrics || currentSurah.lyrics.length === 0) return;

    const lyrics = currentSurah.lyrics;

    // If before the first line, display the first line
    if (time < lyrics[0].time) {
      setCurrentLyricText(lyrics[0].text);
      lastSpokenLineIndex.current = 0;
      return;
    }

    // Find active verse: seamlessly hold current verse during breath pauses until next verse starts
    let activeIdx = -1;
    for (let i = 0; i < lyrics.length; i++) {
      const line = lyrics[i];
      const nextLineStart = i + 1 < lyrics.length ? lyrics[i + 1].time : (line.time + line.duration + 2);
      if (time >= line.time && time < nextLineStart) {
        activeIdx = i;
        break;
      }
    }

    // If past last line but still in playback
    if (activeIdx === -1 && time >= lyrics[lyrics.length - 1].time) {
      activeIdx = lyrics.length - 1;
    }

    if (activeIdx !== -1) {
      setCurrentLyricText(lyrics[activeIdx].text);
      lastSpokenLineIndex.current = activeIdx;
    }
  };

  // --- Controls Handlers ---

  const handlePlayPause = () => {
    if (!currentSurah) {
      if (activeSource === 'stream' && !isStreaming) {
        handleStartStream(streamSurah, streamReciterMode, streamReciter || STREAM_RECITERS[0]);
      }
      return;
    }

    if (isPlaying) {
      audioEngine.current.pause();
      setIsPlaying(false);
      isPlayingRef.current = false;
    } else {
      audioEngine.current.start(currentSurah, currentTime);
      setIsPlaying(true);
      isPlayingRef.current = true;
    }
  };

  const handleStop = () => {
    if (startTimeoutRef.current) {
      clearTimeout(startTimeoutRef.current);
    }
    if (isStreaming) {
      setIsStreaming(false);
      isStreamingRef.current = false;
    }
    audioEngine.current.stop();
    setIsPlaying(false);
    isPlayingRef.current = false;
    setCurrentTime(0);
    lastSpokenLineIndex.current = -1;
    setCurrentLyricText(currentSurah ? t.readyStatus : t.noSurahsLoaded);
    MediaNotificationService.stop();
  };

  const handleSeek = (time: number) => {
    setCurrentTime(time);
    lastSpokenLineIndex.current = -1;
    if (isPlaying && currentSurah) {
      audioEngine.current.start(currentSurah, time);
    } else {
      audioEngine.current.seek(time);
    }
    if (currentSurah && currentSurah.lyrics && currentSurah.lyrics.length > 0) {
      syncLyrics(time);
    }
  };

  // Repeats the currently active playing track from 0:00 immediately
  const replayActiveTrack = () => {
    const track = currentSurahRef.current;
    if (!track) return;
    isAdvancingRef.current = true;
    audioEngine.current.stop();
    setCurrentTime(0);
    lastSpokenLineIndex.current = -1;
    if (track.lyrics && track.lyrics.length > 0) {
      syncLyrics(0);
    }
    audioEngine.current.start(track, 0);
    setIsPlaying(true);
    isPlayingRef.current = true;
    isAdvancingRef.current = false;
  };

  // Unified completion handler: strictly separates Continuous Stream vs Playlist progression
  const handleTrackEnded = () => {
    if (isStreamingRef.current) {
      if (repeatModeRef.current === 'one') {
        replayActiveTrack();
      } else {
        // Immediate continuous stream advance: never suspended by Android background timers
        advanceStream(1);
      }
      return;
    }

    if (isAdvancingRef.current) return;

    const currentSurahs = surahsRef.current;
    const currentId = currentSurahIdRef.current;
    const currentTrack = currentSurahs.find(s => s.id === currentId) || currentSurahRef.current;

    if (!currentTrack && currentSurahs.length === 0) return;

    // 1. Repeat mode ONE active: repeat the active playing audio!
    if (repeatModeRef.current === 'one' && currentTrack) {
      replayActiveTrack();
      return;
    }

    // 2. Shuffle mode active: randomly choose from playlist
    if (shuffleRef.current && currentSurahs.length > 0) {
      if (currentSurahs.length === 1) {
        if (repeatModeRef.current === 'all') {
          replayActiveTrack();
        } else {
          handleStop();
          setCurrentLyricText(t.playlistFinished);
        }
        return;
      }
      const otherSurahs = currentSurahs.filter(s => s.id !== currentId);
      const randomSurah = otherSurahs[Math.floor(Math.random() * otherSurahs.length)] || currentSurahs[0];
      selectTrack(randomSurah, true);
      return;
    }

    // 3. Sequential playback in playlist:
    const currentIdx = currentSurahs.findIndex(s => s.id === currentId);

    // If next track exists in playlist, advance to it
    if (currentIdx !== -1 && currentIdx + 1 < currentSurahs.length) {
      selectTrack(currentSurahs[currentIdx + 1], true);
      return;
    }

    // End of playlist:
    // If Repeat All is active, cleanly wrap back to the first track in playlist and continue playing
    if (repeatModeRef.current === 'all' && currentSurahs.length > 0) {
      selectTrack(currentSurahs[0], true);
      return;
    }

    // Otherwise: the player finishes the playlist items and stops!
    handleStop();
    setCurrentLyricText(t.playlistFinished);
  };

  // Continuous Stream Advance (Closed-loop: Wraps 114 -> 1 in Mushaf order with robust loading)
  const advanceStream = async (direction: 1 | -1 = 1) => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;

    try {
      let nextSurah = streamSurahRef.current + direction;
      // Closed-loop: when Mushaf ends at Surah 114, restart from Surah 1!
      if (nextSurah > 114) nextSurah = 1;
      if (nextSurah < 1) nextSurah = 114;

      streamSurahRef.current = nextSurah;
      setStreamSurah(nextSurah);
      setIsStreaming(true);
      isStreamingRef.current = true;

      // Only change reciter if reciter shuffle was specifically chosen!
      let nextReciter = streamChosenReciterRef.current || streamReciterRef.current;
      if (streamReciterModeRef.current === 'shuffle') {
        const available = STREAM_RECITERS.filter(r => r.id !== streamReciterRef.current?.id && reciterHasSurah(r, nextSurah));
        nextReciter = available[Math.floor(Math.random() * available.length)] || STREAM_RECITERS[0];
      } else {
        // 'single' mode: Strictly preserve the user's chosen reciter
        const chosen = streamChosenReciterRef.current;
        if (chosen && reciterHasSurah(chosen, nextSurah)) {
          nextReciter = chosen;
        } else if (!nextReciter || !reciterHasSurah(nextReciter, nextSurah)) {
          nextReciter = getValidReciterForSurah(chosen || nextReciter || STREAM_RECITERS[0], nextSurah);
        }
      }
      streamReciterRef.current = nextReciter;
      setStreamReciter(nextReciter);

      setCurrentLyricText(t.loadingTrack);
      const nextTrack = await fetchSurahTrack(nextSurah, nextReciter);
      setStreamTrack(nextTrack);
      playStreamTrack(nextTrack, 0);
    } catch (err) {
      console.error("Stream advance error:", err);
    } finally {
      setTimeout(() => {
        isAdvancingRef.current = false;
      }, 500);
    }
  };

  // Synchronize refs with latest callbacks
  useEffect(() => {
    handleTrackEndedRef.current = handleTrackEnded;
    advanceStreamRef.current = advanceStream;
    handlePlayPauseRef.current = handlePlayPause;
    handleStopRef.current = handleStop;
    handleNextRef.current = handleNext;
    handlePrevRef.current = handlePrev;
  });

  const handleStartStream = async (startSurah: number, mode: 'single' | 'shuffle', reciter: StreamReciter) => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;

    try {
      setIsStreaming(true);
      isStreamingRef.current = true;
      streamSurahRef.current = startSurah;
      setStreamSurah(startSurah);
      streamReciterModeRef.current = mode;
      setStreamReciterMode(mode);

      // Preserve chosen reciter for single mode
      streamChosenReciterRef.current = reciter;

      const validReciter = getValidReciterForSurah(reciter, startSurah);
      streamReciterRef.current = validReciter;
      setStreamReciter(validReciter);

      setCurrentLyricText(t.loadingTrack);
      const streamSurahTrack = await fetchSurahTrack(startSurah, validReciter);
      setStreamTrack(streamSurahTrack);
      playStreamTrack(streamSurahTrack, 0);
    } catch (err) {
      console.error("Failed to start continuous stream:", err);
    } finally {
      setTimeout(() => {
        isAdvancingRef.current = false;
      }, 500);
    }
  };

  // Dedicated playback helper for Continuous Stream (pauses playlist without touching playlist selection)
  const playStreamTrack = (track: Surah, resumeTime = 0) => {
    if (startTimeoutRef.current) {
      clearTimeout(startTimeoutRef.current);
    }
    if (!isStreamingRef.current && isPlayingRef.current) {
      playlistPausedTimeRef.current = audioEngine.current.getCurrentTime();
    }

    audioEngine.current.stop();
    setIsStreaming(true);
    isStreamingRef.current = true;
    streamPausedTimeRef.current = resumeTime;

    currentSurahRef.current = track;
    setCurrentTime(resumeTime);
    setDuration(track.duration);
    lastSpokenLineIndex.current = -1;
    setCurrentLyricText(t.loadingTrack);

    audioEngine.current.start(track, resumeTime);
    setIsPlaying(true);
    isPlayingRef.current = true;
  };

  const handlePauseResumeStream = () => {
    if (isStreamingRef.current) {
      if (isPlayingRef.current) {
        streamPausedTimeRef.current = audioEngine.current.getCurrentTime();
        audioEngine.current.pause();
        setIsPlaying(false);
        isPlayingRef.current = false;
      } else if (streamTrack) {
        playStreamTrack(streamTrack, streamPausedTimeRef.current || currentTime);
      } else {
        handleStartStream(streamSurah, streamReciterMode, streamReciter || STREAM_RECITERS[0]);
      }
      return;
    }

    // Switching from paused/playing playlist back into Continuous Stream
    if (streamTrack) {
      playStreamTrack(streamTrack, streamPausedTimeRef.current);
    } else {
      handleStartStream(streamSurah, streamReciterMode, streamReciter || STREAM_RECITERS[0]);
    }
  };

  const handleStopStream = () => {
    streamPausedTimeRef.current = 0;
    if (isStreamingRef.current) {
      handleStop();
    } else {
      setIsStreaming(false);
      isStreamingRef.current = false;
    }
  };

  const handleResetApp = () => {
    if (startTimeoutRef.current) {
      clearTimeout(startTimeoutRef.current);
    }
    audioEngine.current.stop();
    MediaNotificationService.stop();

    // Clear playlist
    setSurahs([]);
    surahsRef.current = [];
    setCurrentSurahId(null);
    currentSurahIdRef.current = null;
    currentSurahRef.current = null;

    // Reset continuous stream to initial position
    setIsStreaming(false);
    isStreamingRef.current = false;
    setStreamSurah(1);
    streamSurahRef.current = 1;
    setStreamReciterMode('single');
    streamReciterModeRef.current = 'single';
    setStreamReciter(DEFAULT_RECITER);
    streamReciterRef.current = DEFAULT_RECITER;
    streamChosenReciterRef.current = DEFAULT_RECITER;
    setStreamTrack(null);
    streamPausedTimeRef.current = 0;
    playlistPausedTimeRef.current = 0;
    streamRetryCountRef.current = 0;

    // Reset player & UI state
    setIsPlaying(false);
    isPlayingRef.current = false;
    setCurrentTime(0);
    setDuration(0);
    setShuffle(false);
    shuffleRef.current = false;
    setRepeatMode('none');
    repeatModeRef.current = 'none';
    setActiveSource('quran');
    activeSourceRef.current = 'quran';
    setShowLyricsSection(true);
    setCurrentLyricText(t.noSurahsLoaded);
    lastSpokenLineIndex.current = -1;

    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      localStorage.removeItem('quran_last_page');
    } catch {
      // ignore
    }

    // Remount child consoles (tabs, reciter/surah filters, Quran pages, Tafseer) to initial defaults
    setResetCounter(prev => prev + 1);
  };

  const handleNext = () => {
    if (isStreamingRef.current) {
      advanceStream(1);
      return;
    }

    const currentSurahs = surahsRef.current;
    if (currentSurahs.length === 0) return;

    // Shuffle active: randomly choose from playlist
    if (shuffleRef.current && currentSurahs.length > 1) {
      const otherSurahs = currentSurahs.filter(s => s.id !== currentSurahIdRef.current);
      const randomSurah = otherSurahs[Math.floor(Math.random() * otherSurahs.length)] || currentSurahs[0];
      selectTrack(randomSurah, true);
      return;
    }

    const currentIdx = currentSurahs.findIndex(s => s.id === currentSurahIdRef.current);
    if (currentIdx !== -1 && currentIdx + 1 < currentSurahs.length) {
      selectTrack(currentSurahs[currentIdx + 1], true);
      return;
    }

    // Wrap to the beginning of the playlist
    selectTrack(currentSurahs[0], true);
  };

  const handlePrev = () => {
    if (isStreamingRef.current) {
      advanceStream(-1);
      return;
    }

    const currentSurahs = surahsRef.current;
    if (currentSurahs.length === 0) return;

    // Shuffle active: randomly choose from playlist
    if (shuffleRef.current && currentSurahs.length > 1) {
      const otherSurahs = currentSurahs.filter(s => s.id !== currentSurahIdRef.current);
      const randomSurah = otherSurahs[Math.floor(Math.random() * otherSurahs.length)] || currentSurahs[0];
      selectTrack(randomSurah, true);
      return;
    }

    const currentIdx = currentSurahs.findIndex(s => s.id === currentSurahIdRef.current);
    if (currentIdx > 0) {
      selectTrack(currentSurahs[currentIdx - 1], true);
      return;
    }

    if (currentSurahs.length > 1) {
      selectTrack(currentSurahs[currentSurahs.length - 1], true);
      return;
    }

    selectTrack(currentSurahs[0], true);
  };

  // Dedicated playback helper for Playlist tracks (pauses Continuous Stream if active)
  const selectTrack = (surah: Surah, forcePlay = false) => {
    const wasStreaming = isStreamingRef.current;

    if (wasStreaming) {
      // Pause Continuous Stream and remember its position; playlist now owns playback
      streamPausedTimeRef.current = audioEngine.current.getCurrentTime();
      setIsStreaming(false);
      isStreamingRef.current = false;
    } else if (surah.id === currentSurahIdRef.current && !forcePlay) {
      handlePlayPause();
      return;
    }

    if (startTimeoutRef.current) {
      clearTimeout(startTimeoutRef.current);
    }

    const resumeTime =
      wasStreaming && surah.id === currentSurahIdRef.current && !forcePlay
        ? playlistPausedTimeRef.current
        : 0;
    if (resumeTime === 0) {
      playlistPausedTimeRef.current = 0;
    }

    audioEngine.current.stop();
    setCurrentTime(resumeTime);
    lastSpokenLineIndex.current = -1;
    setCurrentLyricText(t.loadingTrack);

    setCurrentSurahId(surah.id);
    currentSurahIdRef.current = surah.id;
    currentSurahRef.current = surah;
    setDuration(surah.duration);

    // Immediate autoplay: does not depend on background-throttled setTimeout
    audioEngine.current.start(surah, resumeTime);
    setIsPlaying(true);
    isPlayingRef.current = true;
  };

  const handleShuffleToggle = () => {
    setShuffle(prev => {
      const next = !prev;
      shuffleRef.current = next;
      return next;
    });
  };

  const handleRepeatOneToggle = () => {
    setRepeatMode(prev => prev === 'one' ? 'none' : 'one');
  };

  const handleRepeatAllToggle = () => {
    setRepeatMode(prev => prev === 'all' ? 'none' : 'all');
  };

  const handleRemoveSurah = (surahId: string) => {
    setSurahs(prevSurahs => {
      const remaining = prevSurahs.filter(s => s.id !== surahId);

      // Handle player state updates asynchronously
      if (currentSurahId === surahId) {
        if (remaining.length > 0) {
          setTimeout(() => selectTrack(remaining[0]), 0);
        } else {
          setTimeout(() => {
            handleStop();
            setCurrentSurahId(null);
            setDuration(0);
            setCurrentLyricText(t.noSurahsLoaded);
          }, 0);
        }
      }
      return remaining;
    });
  };

  const handleAddSurah = (newSurah: Surah) => {
    const shouldAutoPlay = surahsRef.current.length === 0 || isStreamingRef.current;
    setSurahs(prev => [...prev, newSurah]);
    if (shouldAutoPlay) {
      setTimeout(() => selectTrack(newSurah, true), 0);
    }

    // Scroll to the playlist container when a track is added
    setTimeout(() => {
      const playlistElement = document.getElementById('playlist-tracks-container');
      if (playlistElement) {
        playlistElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 100);
  };

  const activeStreamSurahMeta = QURAN_SURAHS.find(s => s.id === streamSurah) || QURAN_SURAHS[0];
  const nextStreamSurahNum = streamSurah >= 114 ? 1 : streamSurah + 1;
  const nextStreamSurahMeta = QURAN_SURAHS.find(s => s.id === nextStreamSurahNum) || QURAN_SURAHS[0];

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto p-3 sm:p-4 md:p-6 flex flex-col justify-between overflow-x-hidden overflow-y-auto lg:overflow-hidden min-h-screen">
      {/* Header Deck */}
      <header className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-[var(--border-color)] mb-4 select-none w-full">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-secondary)] shadow-md">
            <Radio className="w-6 h-6 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="text-xl font-black uppercase tracking-wider flex items-center gap-1.5 text-theme-primary">
              {t.appTitle}
            </h1>
            <p className="text-[10px] font-serif text-theme-muted tracking-widest uppercase">
              {t.appSubtitle}
            </p>
          </div>
        </div>

        {/* Header Controls: Language Switcher & Theme Select */}
        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap justify-center sm:justify-end w-full sm:w-auto" id="header-controls-group">
          {/* Mobile Notification Control Panel Toggle */}
          <button
            id="notification-panel-toggle-btn"
            type="button"
            onClick={() => setNotificationControlsEnabled(prev => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all shadow-sm cursor-pointer ${
              notificationControlsEnabled
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-theme-primary'
                : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-theme-muted hover:border-[var(--accent-primary)]'
            }`}
            title={
              language === 'ar'
                ? 'إظهار أو إخفاء لوحة التحكم في إشعارات الهاتف'
                : 'Show or hide playback controls in mobile notifications'
            }
          >
            {notificationControlsEnabled ? (
              <Bell className="w-4 h-4 text-[var(--accent-secondary)]" />
            ) : (
              <BellOff className="w-4 h-4 text-theme-muted" />
            )}
            <span>
              {language === 'ar'
                ? (notificationControlsEnabled ? 'إشعار التحكم: مفعل' : 'إشعار التحكم: متوقف')
                : (notificationControlsEnabled ? 'Notification Controls: ON' : 'Notification Controls: OFF')}
            </span>
          </button>

          {/* Language Switch Button */}
          <button
            id="lang-toggle-btn"
            type="button"
            onClick={toggleLanguage}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] text-xs font-bold text-theme-primary hover:border-[var(--accent-primary)] hover:bg-white/5 transition-all shadow-sm cursor-pointer"
            title={language === 'en' ? 'التبديل إلى العربية' : 'Switch to English'}
          >
            <Languages className="w-4 h-4 text-[var(--accent-secondary)]" />
            <span>{t.switchToLang}</span>
          </button>

          {/* Reset Whole App Button */}
          <button
            id="reset-app-btn"
            type="button"
            onClick={handleResetApp}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] text-xs font-bold text-theme-primary hover:border-red-400 hover:text-red-400 transition-all shadow-sm cursor-pointer"
            title={
              language === 'ar'
                ? 'إزالة جميع السور المضافة وإعادة ضبط البث المتواصل والتطبيق'
                : 'Remove all playlist surahs and reset continuous stream & app state'
            }
          >
            <RotateCcw className="w-4 h-4" />
            <span>{language === 'ar' ? 'إعادة ضبط' : 'Reset'}</span>
          </button>

          {/* Theme selector controls - Divided into two sections to fit in the viewport in English mode */}
          <div className="flex flex-col sm:flex-row items-center gap-1.5 w-full sm:w-auto" id="theme-selector-panel">
            {/* Section 1: Classic & Holy Sanctuary themes (Mushaf, Kiswa, Parchment) */}
            <div className="flex border border-[var(--border-color)] rounded-lg overflow-hidden bg-[var(--bg-panel)] shadow-sm w-full sm:w-auto justify-center">
              {(['mushaf', 'kiswa', 'parchment'] as ThemeId[]).map(themeId => {
                const themeName = themeId === 'mushaf' ? t.themeMushaf :
                                  themeId === 'kiswa' ? t.themeKiswa : t.themeParchment;
                return (
                  <button
                    key={themeId}
                    id={`theme-btn-${themeId}`}
                    onClick={() => setActiveTheme(themeId)}
                    className={`flex-1 sm:flex-initial px-2 sm:px-2.5 py-1.5 text-[10px] font-bold uppercase transition-all whitespace-nowrap cursor-pointer text-center ${
                      activeTheme === themeId ? 'btn-active' : 'btn-inactive'
                    }`}
                  >
                    {themeName}
                  </button>
                );
              })}
            </div>

            {/* Section 2: Spiritual & Night Prayer themes (Noor, Fajr) */}
            <div className="flex border border-[var(--border-color)] rounded-lg overflow-hidden bg-[var(--bg-panel)] shadow-sm w-full sm:w-auto justify-center">
              {(['noor', 'fajr'] as ThemeId[]).map(themeId => {
                const themeName = themeId === 'noor' ? t.themeNoor : t.themeFajr;
                return (
                  <button
                    key={themeId}
                    id={`theme-btn-${themeId}`}
                    onClick={() => setActiveTheme(themeId)}
                    className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 text-[10px] font-bold uppercase transition-all whitespace-nowrap cursor-pointer text-center ${
                      activeTheme === themeId ? 'btn-active' : 'btn-inactive'
                    }`}
                  >
                    {themeName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 overflow-visible lg:overflow-hidden min-h-0 w-full">

        {/* Left Hand: Creation & Inventory controls (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-4 overflow-visible lg:overflow-y-auto pr-0 lg:pr-1 relative z-20 w-full">
          {activeSource !== 'stream' && (
            <div className="glass-panel p-4 flex-1 flex flex-col min-h-[250px]">
              <PlaylistManager
                surahs={surahs}
                currentSurah={playlistCurrentSurah}
                isPlaying={!isStreaming && isPlaying}
                repeatMode={repeatMode}
                onSetRepeatMode={setRepeatMode}
                onSelectSurah={selectTrack}
                onRemoveSurah={handleRemoveSurah}
              />
            </div>
          )}

          <div className={`glass-panel p-4 flex flex-col gap-3 ${activeSource === 'stream' ? 'flex-1' : ''}`}>
            <MusicGenerator
              key={resetCounter}
              onSurahGenerated={handleAddSurah} 
              onSourceChange={(source) => {
                setActiveSource(source);
                setShowLyricsSection(source === 'quran' || source === 'stream');
              }}
              isStreaming={isStreaming}
              currentStreamSurah={streamSurah}
              currentStreamReciter={streamReciter}
              streamReciterMode={streamReciterMode}
              isPlaying={isStreaming && isPlaying}
              onStartStream={handleStartStream}
              onPauseResumeStream={handlePauseResumeStream}
              onStopStream={handleStopStream}
              onNextStreamSurah={() => advanceStream(1)}
              onPrevStreamSurah={() => advanceStream(-1)}
            />
          </div>
        </section>

        {/* Right Hand: Deck Player & Visuals console (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-4 justify-between overflow-visible lg:overflow-y-auto pr-0 lg:pr-1 relative z-10 w-full">

          {/* Dedicated Recitation Station for Continuous Stream vs Lyrics/Ayahs Timeline for other sections */}
          {activeSource === 'stream' ? (
            <div className="glass-panel p-4 sm:p-6 flex-1 flex flex-col justify-between items-center text-center relative overflow-hidden min-h-[300px]">
              {/* Scanline grid overlay */}
              <div className="absolute inset-0 bg-scanlines pointer-events-none opacity-5" />
              {/* Subtle ambient background glow */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-[var(--accent-primary)]/10 rounded-full blur-3xl pointer-events-none" />

              {/* Top Stream Status & Loop Progress */}
              <div className="w-full flex items-center justify-between text-xs font-mono select-none z-10">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-3 w-3">
                    {isPlaying ? (
                      <>
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent-secondary)] opacity-75" />
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--accent-secondary)]" />
                      </>
                    ) : (
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500" />
                    )}
                  </span>
                  <span className="font-bold uppercase tracking-wider text-[var(--accent-secondary)]">
                    {isPlaying ? t.streamStatusLive : t.streamStatusPaused}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/30 text-theme-primary text-[11px]">
                  <RotateCw className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-spin-slow" />
                  <span>{streamSurah} / 114</span>
                </div>
              </div>

              {/* Grand Arabic Surah Calligraphy & Recitation Details */}
              <div className="my-auto flex flex-col items-center gap-2.5 z-10 py-3 w-full">
                <span className="text-[10px] uppercase font-mono tracking-widest text-[var(--accent-secondary)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.streamNowPlaying}</span>
                </span>

                {/* Grand Arabic Surah Name */}
                <h2 className="text-2xl sm:text-4xl md:text-5xl font-bold font-arabic-title text-theme-primary drop-shadow-[0_0_15px_var(--accent-primary)] text-center break-words px-2">
                  سورة {activeStreamSurahMeta.nameArabic}
                </h2>

                <div className="text-xs sm:text-sm md:text-base font-semibold text-theme-muted flex items-center justify-center gap-2 flex-wrap text-center">
                  <span>Surah {activeStreamSurahMeta.id}. {activeStreamSurahMeta.name}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-white/10 font-mono">
                    {activeStreamSurahMeta.verses} {t.versesCount}
                  </span>
                </div>

                {/* Active Reciter Badge */}
                <div className="mt-1 px-4 py-1 rounded-full bg-black/30 border border-[var(--border-color)] text-xs text-[var(--accent-secondary)] flex items-center gap-2 font-medium flex-wrap justify-center text-center max-w-full">
                  <User className="w-3.5 h-3.5" />
                  <span>
                    {streamReciter 
                      ? (language === 'ar' ? (streamReciter.nameArabic || streamReciter.name) : (streamReciter.name || streamReciter.nameArabic))
                      : STREAM_RECITERS[0].name}
                  </span>
                  <span className="opacity-60 text-[10px]">
                    ({streamReciterMode === 'shuffle' ? t.streamShuffleReciter : t.streamSingleReciter})
                  </span>
                </div>

                {/* Sound wave bars */}
                <div className="flex items-center gap-1.5 h-7 mt-2 select-none">
                  {[35, 70, 50, 85, 60, 95, 40, 80, 55, 75, 45, 90, 65, 50, 70].map((h, idx) => (
                    <div
                      key={idx}
                      className="w-1 rounded-full bg-gradient-to-t from-[var(--accent-primary)] to-[var(--accent-secondary)] transition-all duration-150"
                      style={{
                        height: isPlaying ? `${Math.max(20, h)}%` : '20%',
                        opacity: isPlaying ? 0.9 : 0.3
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Bottom: Next in Queue Mushaf Notice */}
              <div className="w-full flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-black/30 border border-[var(--border-color)] text-theme-muted z-10 select-none flex-wrap gap-1">
                <div className="flex items-center gap-2">
                  <SkipForward className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span className="font-semibold text-theme-primary">{t.streamNextInQueue}:</span>
                  <span className="text-theme-muted font-serif">
                    {nextStreamSurahMeta.id}. {nextStreamSurahMeta.name} ({nextStreamSurahMeta.nameArabic})
                  </span>
                </div>

                {streamSurah === 114 && (
                  <span className="text-[10px] font-bold text-[var(--accent-secondary)] px-2 py-0.5 rounded bg-[var(--accent-secondary)]/20 animate-pulse">
                    {t.streamLoopNotice}
                  </span>
                )}
              </div>
            </div>
          ) : (
            /* Karaoke Lyrics / Ayahs Timeline (for all other sections) */
            <div className="glass-panel p-3 sm:p-4 flex-1 flex flex-col justify-between gap-4 min-h-[300px]">
              {(currentSurah 
                ? (currentSurah.lyrics && currentSurah.lyrics.length > 0) 
                : showLyricsSection
              ) && (
                <div
                  className="flex-1 flex flex-col justify-center items-center text-center p-4 sm:p-6 bg-[var(--bg-screen)] rounded-xl border border-[var(--border-color)] shadow-inner min-h-[100px] relative overflow-hidden"
                  id="lyrics-screen-display"
                >
                  {/* Scanline grid overlay */}
                  <div className="absolute inset-0 bg-scanlines pointer-events-none opacity-5" />

                  <span className="text-[10px] font-serif text-[var(--accent-secondary)] uppercase tracking-widest mb-3 flex items-center gap-1 select-none">
                    <Languages className="w-3.5 h-3.5" /> {t.lyricsTimelineTitle}
                  </span>

                  <p
                    className={`text-base sm:text-lg font-bold tracking-wide transition-all duration-300 ${isPlaying
                      ? 'text-theme-primary scale-[1.01] filter drop-shadow-[0_0_8px_var(--accent-primary)]'
                      : 'text-[var(--text-screen-muted)]'
                      }`}
                  >
                    {currentLyricText.split('\n').map((line, idx) => (
                      <span key={idx} style={{ display: 'block', marginTop: idx > 0 ? '0.35rem' : 0 }}>
                        {line}
                      </span>
                    ))}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Player controls */}
          <div className="glass-panel p-3 sm:p-4">
            <MediaControls
              isPlaying={isPlaying}
              isMuted={isMuted}
              volume={volume}
              currentTime={currentTime}
              duration={duration}
              shuffle={shuffle}
              repeatMode={repeatMode}
              onPlayPause={handlePlayPause}
              onStop={handleStop}
              onNext={handleNext}
              onPrev={handlePrev}
              onSeek={handleSeek}
              onVolumeChange={(v) => { setVolume(v); audioEngine.current.setVolume(v); }}
              onMuteToggle={() => { setIsMuted(!isMuted); audioEngine.current.setMute(!isMuted); }}
              onShuffleToggle={handleShuffleToggle}
              onRepeatOneToggle={handleRepeatOneToggle}
              onRepeatAllToggle={handleRepeatAllToggle}
            />
          </div>

        </section>
      </main>

      {/* Footer */}
      <footer className="mt-4 pt-3 border-t border-[var(--border-color)] text-center text-xs text-theme-muted flex items-center justify-center gap-4">
        <span>&copy; {new Date().getFullYear()} ai-quran-app</span>
        <span>&bull;</span>
        <a href="/privacy" className="hover:text-[var(--accent-secondary)] transition-colors underline">
          Privacy Policy
        </a>
      </footer>

      {/* Auxiliary Global CSS rules */}
      <style>{`
        .bg-scanlines {
          background: linear-gradient(
            rgba(18, 16, 16, 0) 50%, 
            rgba(0, 0, 0, 0.25) 50%
          ), linear-gradient(
            90deg, 
            rgba(255, 0, 0, 0.06), 
            rgba(0, 255, 0, 0.02), 
            rgba(0, 0, 255, 0.06)
          );
          background-size: 100% 4px, 6px 100%;
        }
      `}</style>
    </div>
  );
}

export default function App() {
  const path = window.location.pathname;
  if (path === '/privacy' || path === '/privacy.html') {
    return <PrivacyPolicy />;
  }

  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
