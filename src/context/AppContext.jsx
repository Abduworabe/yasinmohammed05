import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { COURSE, LESSONS } from '../data/courseConfig';
import { TRANSLATIONS } from '../data/translations';
import {
  fetchRemoteCatalogUpdates,
  refreshRemoteMediaConfig,
  setActiveCdnBaseUrl,
} from '../config/mediaService';
import {
  clearAllOfflineAudioFiles,
  DEFAULT_APP_STATE,
  deleteOfflineAudioFile,
  downloadLessonAudioToDisk,
  loadPersistedState,
  savePersistedState,
  scanOfflineAudioDirectory,
} from '../utils/offlineStorage';
import { getFontMultiplier } from '../utils/responsive';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguageState] = useState(DEFAULT_APP_STATE.language);
  const [theme, setThemeState] = useState(DEFAULT_APP_STATE.theme);
  const [fontSizeMode, setFontSizeModeState] = useState(DEFAULT_APP_STATE.fontSizeMode);
  const [activeTab, setActiveTabState] = useState('lessons');
  const [kitabVisited, setKitabVisited] = useState(false);
  const [playbackPositions, setPlaybackPositions] = useState({});
  const [completedIds, setCompletedIds] = useState(() => new Set());
  const [favoriteIds, setFavoriteIds] = useState(() => new Set());
  const [lastPdfPage, setLastPdfPageState] = useState(1);
  const [pdfReadingMode, setPdfReadingModeState] = useState('paper');
  const [totalListenedSec, setTotalListenedSec] = useState(0);
  const [lastPlayedLessonId, setLastPlayedLessonId] = useState(null);
  const [hasSeenSplash, setHasSeenSplash] = useState(true);
  const [extraLessons, setExtraLessons] = useState([]);

  const [downloadedMap, setDownloadedMap] = useState({});
  const [downloadedSizeMap, setDownloadedSizeMap] = useState({});
  const [totalStorageBytes, setTotalStorageBytes] = useState(0);
  const [downloadProgress, setDownloadProgress] = useState({});
  const [downloadErrors, setDownloadErrors] = useState({});
  const [isBatchDownloading, setIsBatchDownloading] = useState(false);
  const [batchStatus, setBatchStatus] = useState({ current: 0, total: 0 });
  const [isSyncing, setIsSyncing] = useState(false);

  const stateRef = useRef(DEFAULT_APP_STATE);
  const batchCancelRef = useRef(false);
  const activeDownloadsRef = useRef(new Set());

  const refreshOfflineScan = useCallback(() => {
    const scan = scanOfflineAudioDirectory();
    setDownloadedMap(scan.downloadedMap);
    setDownloadedSizeMap(scan.sizeMap);
    setTotalStorageBytes(scan.totalBytes);
  }, []);

  useEffect(() => {
    let mounted = true;
    loadPersistedState().then((saved) => {
      if (!mounted) return;
      stateRef.current = saved;
      setLanguageState(saved.language || 'am');
      setThemeState(saved.theme || 'light');
      setFontSizeModeState(saved.fontSizeMode || 'normal');
      setPlaybackPositions(saved.playbackPositions || {});
      setCompletedIds(new Set(saved.completedIds || []));
      setFavoriteIds(new Set(saved.favoriteIds || []));
      setLastPdfPageState(saved.lastPdfPage || 1);
      setPdfReadingModeState(saved.pdfReadingMode || 'paper');
      setTotalListenedSec(saved.totalListenedSec || 0);
      setLastPlayedLessonId(saved.lastPlayedLessonId || null);
      setHasSeenSplash(Boolean(saved.hasSeenSplash));
      setExtraLessons(Array.isArray(saved.extraLessons) ? saved.extraLessons : []);
      if (saved.customCdnUrl) {
        setActiveCdnBaseUrl(saved.customCdnUrl);
      }
      refreshOfflineScan();
      setHydrated(true);
    });
    refreshRemoteMediaConfig().catch(() => {});
    return () => {
      mounted = false;
    };
  }, [refreshOfflineScan]);

  const persist = useCallback((patch) => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    savePersistedState(next);
  }, []);

  const lessons = useMemo(() => {
    if (!extraLessons.length) return LESSONS;
    const byId = new Map();
    for (const item of LESSONS) {
      byId.set(item.id, item);
    }
    for (const extra of extraLessons) {
      if (extra && extra.id) {
        byId.set(extra.id, extra);
      }
    }
    return Array.from(byId.values()).sort((a, b) => (a.partNumber || 0) - (b.partNumber || 0));
  }, [extraLessons]);

  const downloadedIds = useMemo(() => new Set(Object.keys(downloadedMap)), [downloadedMap]);

  const setLanguage = useCallback((lang) => {
    setLanguageState(lang);
    persist({ language: lang });
  }, [persist]);

  const setTheme = useCallback((nextTheme) => {
    setThemeState(nextTheme);
    persist({ theme: nextTheme });
  }, [persist]);

  const setFontSizeMode = useCallback((mode) => {
    setFontSizeModeState(mode);
    persist({ fontSizeMode: mode });
  }, [persist]);

  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    if (tab === 'kitab') {
      setKitabVisited(true);
    }
  }, []);

  const savePlaybackPosition = useCallback((lessonId, sec) => {
    setPlaybackPositions((prev) => {
      const next = { ...prev, [lessonId]: sec };
      persist({ playbackPositions: next, lastPlayedLessonId: lessonId });
      return next;
    });
    setLastPlayedLessonId(lessonId);
  }, [persist]);

  const markLessonComplete = useCallback((lessonId) => {
    setCompletedIds((prev) => {
      if (prev.has(lessonId)) return prev;
      const next = new Set(prev);
      next.add(lessonId);
      persist({ completedIds: Array.from(next) });
      return next;
    });
  }, [persist]);

  const toggleLessonComplete = useCallback((lessonId) => {
    setCompletedIds((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) next.delete(lessonId);
      else next.add(lessonId);
      persist({ completedIds: Array.from(next) });
      return next;
    });
  }, [persist]);

  const toggleFavorite = useCallback((lessonId) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) next.delete(lessonId);
      else next.add(lessonId);
      persist({ favoriteIds: Array.from(next) });
      return next;
    });
  }, [persist]);

  const addListeningSeconds = useCallback((delta) => {
    setTotalListenedSec((prev) => {
      const next = prev + delta;
      if (next % 15 === 0) {
        persist({ totalListenedSec: next });
      } else {
        stateRef.current = { ...stateRef.current, totalListenedSec: next };
      }
      return next;
    });
  }, [persist]);

  const setLastPdfPage = useCallback((pageNum) => {
    setLastPdfPageState(pageNum);
    persist({ lastPdfPage: pageNum });
  }, [persist]);

  const setPdfReadingMode = useCallback((mode) => {
    setPdfReadingModeState(mode);
    persist({ pdfReadingMode: mode });
  }, [persist]);

  const markSplashSeen = useCallback(() => {
    setHasSeenSplash(true);
    persist({ hasSeenSplash: true });
  }, [persist]);

  const openSplashAgain = useCallback(() => {
    setHasSeenSplash(false);
  }, []);

  const downloadLesson = useCallback(async (lesson) => {
    if (!lesson || activeDownloadsRef.current.has(lesson.id)) return false;
    activeDownloadsRef.current.add(lesson.id);
    setDownloadErrors((prev) => {
      const next = { ...prev };
      delete next[lesson.id];
      return next;
    });
    setDownloadProgress((prev) => ({ ...prev, [lesson.id]: 1 }));

    try {
      const result = await downloadLessonAudioToDisk(lesson, (pct) => {
        setDownloadProgress((prev) => ({ ...prev, [lesson.id]: pct }));
      });
      setDownloadedMap((prev) => ({ ...prev, [lesson.id]: result.uri }));
      setDownloadedSizeMap((prev) => {
        const next = { ...prev, [lesson.id]: result.sizeBytes };
        const sum = Object.values(next).reduce((acc, v) => acc + (Number(v) || 0), 0);
        setTotalStorageBytes(sum);
        return next;
      });
      setDownloadProgress((prev) => {
        const next = { ...prev };
        delete next[lesson.id];
        return next;
      });
      return true;
    } catch (err) {
      setDownloadProgress((prev) => {
        const next = { ...prev };
        delete next[lesson.id];
        return next;
      });
      setDownloadErrors((prev) => ({
        ...prev,
        [lesson.id]: err?.message || 'Download failed',
      }));
      return false;
    } finally {
      activeDownloadsRef.current.delete(lesson.id);
    }
  }, []);

  const deleteLessonDownload = useCallback((lesson) => {
    if (!lesson) return;
    deleteOfflineAudioFile(lesson);
    setDownloadedMap((prev) => {
      const next = { ...prev };
      delete next[lesson.id];
      return next;
    });
    setDownloadedSizeMap((prev) => {
      const next = { ...prev };
      delete next[lesson.id];
      const sum = Object.values(next).reduce((acc, v) => acc + (Number(v) || 0), 0);
      setTotalStorageBytes(sum);
      return next;
    });
  }, []);

  const clearAllDownloads = useCallback(() => {
    batchCancelRef.current = true;
    clearAllOfflineAudioFiles();
    setDownloadedMap({});
    setDownloadedSizeMap({});
    setTotalStorageBytes(0);
    setDownloadProgress({});
    setDownloadErrors({});
  }, []);

  const cancelBatchDownload = useCallback(() => {
    batchCancelRef.current = true;
  }, []);

  const startBatchDownload = useCallback(async (targetList = null) => {
    if (isBatchDownloading) return;
    const queue = (targetList || lessons).filter((l) => !downloadedMap[l.id]);
    if (!queue.length) return;

    batchCancelRef.current = false;
    setIsBatchDownloading(true);
    setBatchStatus({ current: 0, total: queue.length });

    let completed = 0;
    for (const lesson of queue) {
      if (batchCancelRef.current) break;
      await downloadLesson(lesson);
      completed += 1;
      setBatchStatus({ current: completed, total: queue.length });
    }

    setIsBatchDownloading(false);
  }, [downloadedMap, downloadLesson, isBatchDownloading, lessons]);

  const syncUpdates = useCallback(async () => {
    if (isSyncing) return { ok: false, addedCount: 0 };
    setIsSyncing(true);
    try {
      const [cfg, cat] = await Promise.all([
        refreshRemoteMediaConfig(),
        fetchRemoteCatalogUpdates(),
      ]);
      if (cfg?.cdnBaseUrl) {
        persist({ customCdnUrl: cfg.cdnBaseUrl });
      }
      let addedCount = 0;
      if (cat && Array.isArray(cat.extraLessons)) {
        const existingIds = new Set(lessons.map((l) => l.id));
        addedCount = cat.extraLessons.filter((l) => l?.id && !existingIds.has(l.id)).length;
        if (cat.extraLessons.length > 0) {
          setExtraLessons(cat.extraLessons);
          persist({ extraLessons: cat.extraLessons });
        }
      }
      return {
        ok: Boolean(cfg || cat),
        addedCount,
      };
    } catch {
      return { ok: false, addedCount: 0 };
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, lessons, persist]);

  const resetProgress = useCallback(() => {
    setPlaybackPositions({});
    setCompletedIds(new Set());
    setFavoriteIds(new Set());
    setLastPdfPageState(1);
    setTotalListenedSec(0);
    setLastPlayedLessonId(null);
    persist({
      playbackPositions: {},
      completedIds: [],
      favoriteIds: [],
      lastPdfPage: 1,
      totalListenedSec: 0,
      lastPlayedLessonId: null,
    });
  }, [persist]);

  const t = useMemo(() => TRANSLATIONS[language] || TRANSLATIONS.am, [language]);
  const isRTL = language === 'ar';
  const fontScale = useMemo(() => getFontMultiplier(fontSizeMode), [fontSizeMode]);

  const value = {
    hydrated,
    course: COURSE,
    lessons,
    palette: COURSE.palette,
    language,
    setLanguage,
    isRTL,
    t,
    theme,
    setTheme,
    fontSizeMode,
    setFontSizeMode,
    fontScale,
    activeTab,
    setActiveTab,
    kitabVisited,
    playbackPositions,
    savePlaybackPosition,
    completedIds,
    markLessonComplete,
    toggleLessonComplete,
    favoriteIds,
    toggleFavorite,
    lastPdfPage,
    setLastPdfPage,
    pdfReadingMode,
    setPdfReadingMode,
    totalListenedSec,
    addListeningSeconds,
    lastPlayedLessonId,
    hasSeenSplash,
    markSplashSeen,
    openSplashAgain,
    resetProgress,
    downloadedMap,
    downloadedIds,
    downloadedSizeMap,
    totalStorageBytes,
    downloadProgress,
    downloadErrors,
    downloadLesson,
    deleteLessonDownload,
    clearAllDownloads,
    isBatchDownloading,
    batchStatus,
    startBatchDownload,
    cancelBatchDownload,
    isSyncing,
    syncUpdates,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => useContext(AppContext);
