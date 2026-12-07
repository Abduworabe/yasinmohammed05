import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useApp } from './AppContext';
import { getLessonRemoteUrl } from '../config/mediaService';
import { getLocalAudioUriIfExists } from '../utils/offlineStorage';

const supportsLockScreenControls = () =>
  Platform.OS === 'ios' || (Platform.OS === 'android' && !isRunningInExpoGo());

const AudioPlayerContext = createContext(null);

export const AudioPlayerProvider = ({ children }) => {
  const {
    course,
    lessons,
    language,
    t,
    playbackPositions,
    savePlaybackPosition,
    completedIds,
    markLessonComplete,
    addListeningSeconds,
    downloadedMap,
  } = useApp();

  const [currentLesson, setCurrentLesson] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlayingOffline, setIsPlayingOffline] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [speed, setSpeed] = useState(1.0);
  const [autoPlayNext, setAutoPlayNext] = useState(true);
  const [sleepTimerMode, setSleepTimerMode] = useState(null);
  const [isFullPlayerVisible, setIsFullPlayerVisible] = useState(false);
  const [audioError, setAudioError] = useState(null);

  const playerRef = useRef(null);
  const statusSubRef = useRef(null);
  const sleepTimeoutRef = useRef(null);
  const currentLessonRef = useRef(null);
  const positionSecRef = useRef(0);
  const durationSecRef = useRef(0);
  const isPlayingRef = useRef(false);
  const pendingSeekRef = useRef(0);
  const appliedInitialRef = useRef(false);
  const didFinishRef = useRef(false);
  const lastSavedSecRef = useRef(-1);
  const lastTickSecRef = useRef(-1);
  const seekGuardRef = useRef(null);
  const isNativeSeekingRef = useRef(false);
  const queuedSeekTargetRef = useRef(null);
  const skipDebounceRef = useRef(null);
  const saveSeekDebounceRef = useRef(null);
  const audioModeReadyRef = useRef(Promise.resolve());

  const playbackPositionsRef = useRef(playbackPositions);
  const completedIdsRef = useRef(completedIds);
  const autoPlayNextRef = useRef(autoPlayNext);
  const speedRef = useRef(speed);
  const sleepTimerModeRef = useRef(sleepTimerMode);
  const languageRef = useRef(language);
  const downloadedMapRef = useRef(downloadedMap);
  const lessonsRef = useRef(lessons);
  const tRef = useRef(t);
  const playNextRef = useRef(() => {});

  useEffect(() => { playbackPositionsRef.current = playbackPositions; }, [playbackPositions]);
  useEffect(() => { completedIdsRef.current = completedIds; }, [completedIds]);
  useEffect(() => { autoPlayNextRef.current = autoPlayNext; }, [autoPlayNext]);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { sleepTimerModeRef.current = sleepTimerMode; }, [sleepTimerMode]);
  useEffect(() => { languageRef.current = language; }, [language]);
  useEffect(() => { downloadedMapRef.current = downloadedMap; }, [downloadedMap]);
  useEffect(() => { lessonsRef.current = lessons; }, [lessons]);
  useEffect(() => { tRef.current = t; }, [t]);

  useEffect(() => {
    const configureAudio = async () => {
      try {
        await setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'doNotMix',
          allowsRecording: false,
        });
      } catch {
        try {
          await setAudioModeAsync({ playsInSilentMode: true });
        } catch {
          // ignore on unsupported platforms
        }
      }
    };
    audioModeReadyRef.current = configureAudio();
  }, []);

  const cleanupNativePlayer = useCallback(() => {
    if (skipDebounceRef.current) {
      clearTimeout(skipDebounceRef.current);
      skipDebounceRef.current = null;
    }
    if (saveSeekDebounceRef.current) {
      clearTimeout(saveSeekDebounceRef.current);
      saveSeekDebounceRef.current = null;
    }
    queuedSeekTargetRef.current = null;
    seekGuardRef.current = null;
    isNativeSeekingRef.current = false;

    if (statusSubRef.current) {
      try {
        statusSubRef.current.remove();
      } catch {
        // ignore
      }
      statusSubRef.current = null;
    }
    if (playerRef.current) {
      try {
        if (supportsLockScreenControls() && typeof playerRef.current.clearLockScreenControls === 'function') {
          playerRef.current.clearLockScreenControls();
        }
        playerRef.current.muted = false;
        playerRef.current.pause();
        if (typeof playerRef.current.remove === 'function') {
          playerRef.current.remove();
        } else if (typeof playerRef.current.release === 'function') {
          playerRef.current.release();
        }
      } catch {
        // ignore
      }
      playerRef.current = null;
    }
    isPlayingRef.current = false;
  }, []);

  const pauseAudio = useCallback(() => {
    if (playerRef.current) {
      try {
        playerRef.current.pause();
      } catch {
        // ignore
      }
    }
    isPlayingRef.current = false;
    setIsPlaying(false);
  }, []);

  const playLesson = useCallback(async (lesson, initialSeekSec = null) => {
    if (!lesson) return;
    setIsLoading(true);
    setAudioError(null);
    setCurrentLesson(lesson);
    currentLessonRef.current = lesson;
    didFinishRef.current = false;
    appliedInitialRef.current = false;
    lastSavedSecRef.current = -1;
    lastTickSecRef.current = -1;

    const savedPos = playbackPositionsRef.current?.[lesson.id] || 0;
    const startSec = initialSeekSec !== null ? initialSeekSec : savedPos;
    const safeStart = startSec > 0 && startSec < (lesson.durationSec - 10) ? startSec : 0;

    const initDur = lesson.durationSec || 1800;
    pendingSeekRef.current = safeStart;
    setPositionSec(safeStart);
    positionSecRef.current = safeStart;
    durationSecRef.current = initDur;
    setDurationSec(initDur);
    if (safeStart > 0) {
      seekGuardRef.current = { target: safeStart, until: Date.now() + 2000 };
    }

    const localUri = downloadedMapRef.current?.[lesson.id] || getLocalAudioUriIfExists(lesson);
    const sourceUri = localUri || getLessonRemoteUrl(lesson);
    setIsPlayingOffline(Boolean(localUri));

    cleanupNativePlayer();

    if (!sourceUri) {
      setAudioError(tRef.current?.streamErrorFallback || 'Audio source unavailable.');
      setIsPlaying(false);
      setIsLoading(false);
      return;
    }

    try {
      await audioModeReadyRef.current;

      const player = createAudioPlayer(sourceUri, {
        updateInterval: 250,
        keepAudioSessionActive: true,
      });
      playerRef.current = player;

      if (supportsLockScreenControls() && typeof player.setActiveForLockScreen === 'function') {
        try {
          player.setActiveForLockScreen(
            true,
            {
              title: lesson.title_am,
              artist: course.ustaz_am,
              albumTitle: course.title_am,
            },
            {
              showSeekBackward: true,
              showSeekForward: true,
            }
          );
        } catch {
          // ignore lock screen errors on unsupported devices
        }
      }

      const sub = player.addListener('playbackStatusUpdate', (status) => {
        if (!status) return;

        if (status.error) {
          setAudioError(tRef.current?.streamErrorFallback || String(status.error));
          setIsPlaying(false);
          setIsLoading(false);
          return;
        }

        if (status.isLoaded && !appliedInitialRef.current) {
          appliedInitialRef.current = true;
          if (pendingSeekRef.current > 0) {
            const seekTarget = pendingSeekRef.current;
            pendingSeekRef.current = 0;
            seekGuardRef.current = { target: seekTarget, until: Date.now() + 1800 };
            Promise.resolve(player.seekTo(seekTarget)).catch(() => {});
          }
          if (speedRef.current !== 1.0 && typeof player.setPlaybackRate === 'function') {
            try {
              player.setPlaybackRate(speedRef.current);
            } catch {
              // ignore
            }
          }
        }

        if (status.isLoaded || status.playing) {
          setIsLoading(false);
        }

        if (status.duration && status.duration > 0) {
          const flooredDur = Math.floor(status.duration);
          durationSecRef.current = flooredDur;
          setDurationSec(flooredDur);
        }

        if (status.currentTime !== undefined && !Number.isNaN(status.currentTime)) {
          const cur = Math.floor(status.currentTime);
          const guard = seekGuardRef.current;
          let acceptTick = true;

          if (guard) {
            if (Math.abs(cur - guard.target) <= 2 || Date.now() > guard.until) {
              seekGuardRef.current = null;
            } else {
              acceptTick = false;
            }
          }

          if (acceptTick) {
            positionSecRef.current = cur;
            setPositionSec(cur);

            if (cur > 0 && cur % 5 === 0 && cur !== lastSavedSecRef.current && currentLessonRef.current) {
              lastSavedSecRef.current = cur;
              savePlaybackPosition(currentLessonRef.current.id, cur);
            }

            if (status.playing && cur !== lastTickSecRef.current) {
              lastTickSecRef.current = cur;
              addListeningSeconds(1);
            }

            const total = status.duration || currentLessonRef.current?.durationSec || 0;
            if (total > 30 && cur >= Math.floor(total * 0.92)) {
              const cid = currentLessonRef.current?.id;
              if (cid && !completedIdsRef.current?.has(cid)) {
                markLessonComplete(cid);
              }
            }
          }
        }

        if (status.playing !== undefined && !isNativeSeekingRef.current) {
          isPlayingRef.current = Boolean(status.playing);
          setIsPlaying(status.playing);
        }

        const ended = status.didJustFinish === true || status.playbackState === 'ended';
        if (ended && !didFinishRef.current && !seekGuardRef.current) {
          didFinishRef.current = true;
          isPlayingRef.current = false;
          setIsPlaying(false);
          setIsLoading(false);
          if (currentLessonRef.current) {
            markLessonComplete(currentLessonRef.current.id);
            savePlaybackPosition(currentLessonRef.current.id, 0);
          }
          if (sleepTimerModeRef.current === 'end') {
            setSleepTimerMode(null);
            return;
          }
          if (autoPlayNextRef.current) {
            setTimeout(() => playNextRef.current(), 500);
          }
        }
      });
      statusSubRef.current = sub;

      player.play();
      isPlayingRef.current = true;
      setIsPlaying(true);
    } catch (err) {
      setAudioError(err?.message || tRef.current?.streamErrorFallback || 'Unable to play this audio file.');
      setIsPlaying(false);
      setIsLoading(false);
    }
  }, [addListeningSeconds, cleanupNativePlayer, course, markLessonComplete, savePlaybackPosition]);

  const playNextLesson = useCallback(() => {
    const active = currentLessonRef.current;
    if (!active) return;
    const list = lessonsRef.current || [];
    const idx = list.findIndex((l) => l.id === active.id);
    if (idx !== -1 && idx < list.length - 1) {
      playLesson(list[idx + 1], 0);
    }
  }, [playLesson]);

  useEffect(() => {
    playNextRef.current = playNextLesson;
  }, [playNextLesson]);

  const playPreviousLesson = useCallback(() => {
    const active = currentLessonRef.current;
    if (!active) return;
    const list = lessonsRef.current || [];
    const idx = list.findIndex((l) => l.id === active.id);
    if (idx > 0) {
      playLesson(list[idx - 1], 0);
    }
  }, [playLesson]);

  useEffect(() => {
    if (typeof sleepTimerMode === 'number' && sleepTimerMode > 0 && isPlaying) {
      sleepTimeoutRef.current = setTimeout(() => {
        setSleepTimerMode((prev) => {
          if (typeof prev !== 'number') return prev;
          if (prev <= 1) {
            pauseAudio();
            return null;
          }
          return prev - 1;
        });
      }, 60000);
    } else if (sleepTimeoutRef.current) {
      clearTimeout(sleepTimeoutRef.current);
      sleepTimeoutRef.current = null;
    }
    return () => {
      if (sleepTimeoutRef.current) clearTimeout(sleepTimeoutRef.current);
    };
  }, [sleepTimerMode, isPlaying, pauseAudio]);

  useEffect(() => () => cleanupNativePlayer(), [cleanupNativePlayer]);

  const togglePlayPause = useCallback(() => {
    if (!currentLessonRef.current) {
      const list = lessonsRef.current || [];
      if (list.length > 0) playLesson(list[0]);
      return;
    }
    if (audioError && !playerRef.current) {
      playLesson(currentLessonRef.current, positionSecRef.current);
      return;
    }
    if (playerRef.current) {
      try {
        if (isPlayingRef.current) {
          playerRef.current.pause();
          isPlayingRef.current = false;
          setIsPlaying(false);
        } else {
          didFinishRef.current = false;
          playerRef.current.play();
          isPlayingRef.current = true;
          setIsPlaying(true);
        }
        return;
      } catch {
        // ignore
      }
    }
    setIsPlaying((prev) => {
      isPlayingRef.current = !prev;
      return !prev;
    });
  }, [audioError, playLesson]);

  const flushNativeSeek = useCallback(async (targetSec) => {
    queuedSeekTargetRef.current = targetSec;
    if (isNativeSeekingRef.current || !playerRef.current) return;

    isNativeSeekingRef.current = true;
    const activePlayer = playerRef.current;
    const wasMutedInitially = Boolean(activePlayer.muted);

    try {
      if (!wasMutedInitially) {
        try {
          activePlayer.muted = true;
        } catch {
          // ignore
        }
      }

      while (queuedSeekTargetRef.current !== null && playerRef.current === activePlayer) {
        const nextTarget = queuedSeekTargetRef.current;
        queuedSeekTargetRef.current = null;
        seekGuardRef.current = { target: nextTarget, until: Date.now() + 1500 };

        try {
          await activePlayer.seekTo(nextTarget);
          await new Promise((resolve) => setTimeout(resolve, 80));
        } catch {
          // ignore seek errors while player state settles
        }
      }
    } finally {
      if (!wasMutedInitially && playerRef.current === activePlayer) {
        try {
          activePlayer.muted = false;
        } catch {
          // ignore
        }
      }
      isNativeSeekingRef.current = false;
    }
  }, []);

  const scheduleSavePositionAfterSeek = useCallback((clampedSec) => {
    if (saveSeekDebounceRef.current) {
      clearTimeout(saveSeekDebounceRef.current);
    }
    saveSeekDebounceRef.current = setTimeout(() => {
      saveSeekDebounceRef.current = null;
      if (currentLessonRef.current) {
        savePlaybackPosition(currentLessonRef.current.id, clampedSec);
      }
    }, 400);
  }, [savePlaybackPosition]);

  const seekTo = useCallback((targetSec, immediate = true) => {
    const maxDur = Math.max(1, durationSecRef.current || currentLessonRef.current?.durationSec || 3600);
    const clamped = Math.max(0, Math.min(Math.round(targetSec), maxDur));
    didFinishRef.current = false;
    positionSecRef.current = clamped;
    setPositionSec(clamped);
    seekGuardRef.current = { target: clamped, until: Date.now() + 1600 };

    if (skipDebounceRef.current) {
      clearTimeout(skipDebounceRef.current);
      skipDebounceRef.current = null;
    }

    if (immediate) {
      flushNativeSeek(clamped);
    } else {
      skipDebounceRef.current = setTimeout(() => {
        skipDebounceRef.current = null;
        flushNativeSeek(positionSecRef.current);
      }, 150);
    }

    scheduleSavePositionAfterSeek(clamped);
  }, [flushNativeSeek, scheduleSavePositionAfterSeek]);

  const skipBy = useCallback((deltaSec) => {
    seekTo(positionSecRef.current + deltaSec, false);
  }, [seekTo]);

  const changeSpeed = useCallback((nextSpeed) => {
    setSpeed(nextSpeed);
    if (playerRef.current && typeof playerRef.current.setPlaybackRate === 'function') {
      try {
        playerRef.current.setPlaybackRate(nextSpeed);
      } catch {
        // ignore
      }
    }
  }, []);

  const value = {
    currentLesson,
    isPlaying,
    isLoading,
    isPlayingOffline,
    positionSec,
    durationSec,
    speed,
    autoPlayNext,
    setAutoPlayNext,
    sleepTimerMode,
    setSleepTimerMode,
    isFullPlayerVisible,
    setIsFullPlayerVisible,
    audioError,
    playLesson,
    playNextLesson,
    playPreviousLesson,
    togglePlayPause,
    pauseAudio,
    seekTo,
    skipBy,
    changeSpeed,
  };

  return <AudioPlayerContext.Provider value={value}>{children}</AudioPlayerContext.Provider>;
};

export const useAudioPlayer = () => useContext(AudioPlayerContext);
