import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { getLessonRemoteUrl } from '../config/mediaService';

const STATE_FILENAME = 'ad_da_wad_dawa_part1_state_v1.json';
const WEB_STATE_KEY = 'ad_da_wad_dawa_part1_state_v1';
const AUDIO_DIR_NAME = 'offline_audio';
const KNOWN_EXTS = ['.ogg', '.m4a', '.mp3', '.opus', '.aac', '.wav'];

export const DEFAULT_APP_STATE = {
  language: 'am',
  theme: 'light',
  fontSizeMode: 'normal',
  playbackPositions: {},
  completedIds: [],
  favoriteIds: [],
  lastPdfPage: 1,
  pdfReadingMode: 'paper',
  totalListenedSec: 0,
  lastPlayedLessonId: null,
  hasSeenSplash: false,
  extraLessons: [],
  customCdnUrl: '',
};

function getAudioDirectory() {
  return new Directory(Paths.document, AUDIO_DIR_NAME);
}

function ensureDirectory(dir) {
  if (!dir.exists) {
    dir.create({ idempotent: true, intermediates: true });
  }
}

export function getAudioFilenameForLesson(lesson) {
  const safeId = String(lesson?.id || 'lesson').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const extFromFmt = lesson?.format ? `.${String(lesson.format).replace(/^\./, '').toLowerCase()}` : '';
  const extMatch = String(lesson?.fileName || lesson?.remotePath || '').match(/\.(ogg|m4a|mp3|opus|aac|wav)$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : extFromFmt || '.ogg';
  return `${safeId}${ext}`;
}

export function getOfflineAudioFile(lesson) {
  return new File(getAudioDirectory(), getAudioFilenameForLesson(lesson));
}

export function getLocalAudioUriIfExists(lesson) {
  if (!lesson || Platform.OS === 'web') return null;
  try {
    const dir = getAudioDirectory();
    if (!dir.exists) return null;
    const primary = getOfflineAudioFile(lesson);
    if (primary.exists && primary.size > 1024) {
      return primary.uri;
    }
    const safeId = String(lesson.id || 'lesson').replace(/[^a-zA-Z0-9_-]+/g, '_');
    for (const ext of KNOWN_EXTS) {
      const candidate = new File(dir, `${safeId}${ext}`);
      if (candidate.exists && candidate.size > 1024) {
        return candidate.uri;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export async function downloadLessonAudioToDisk(lesson, onProgress) {
  if (!lesson) throw new Error('Lesson is missing.');
  if (Platform.OS === 'web') {
    throw new Error('Offline audio download is supported on mobile devices.');
  }
  const remoteUrl = getLessonRemoteUrl(lesson);
  if (!remoteUrl || !remoteUrl.startsWith('http')) {
    throw new Error('No remote download URL is configured for this lesson.');
  }

  const dir = getAudioDirectory();
  ensureDirectory(dir);
  const destFile = getOfflineAudioFile(lesson);

  let lastReportedPct = 0;
  const downloadOpts = {
    idempotent: true,
    headers: { Accept: 'audio/*,*/*' },
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (!onProgress) return;
      const expectedTotal =
        totalBytes && totalBytes > 0
          ? totalBytes
          : Math.max((lesson.sizeBytes || (lesson.sizeMB || 12) * 1048576), bytesWritten + 1024);
      const pct = Math.min(99, Math.max(2, Math.round((bytesWritten / expectedTotal) * 100)));
      if (pct - lastReportedPct >= 3 || pct >= 98) {
        lastReportedPct = pct;
        onProgress(pct);
      }
    },
  };

  let downloaded;
  try {
    downloaded = await File.downloadFileAsync(remoteUrl, destFile, downloadOpts);
  } catch (firstErr) {
    try {
      downloaded = await File.downloadFileAsync(remoteUrl, destFile, downloadOpts);
    } catch {
      throw firstErr;
    }
  }

  if (!downloaded?.exists || downloaded.size <= 1024) {
    try {
      if (downloaded?.exists) downloaded.delete();
    } catch {
      // ignore cleanup
    }
    throw new Error('Downloaded audio file was empty or incomplete.');
  }

  return {
    uri: downloaded.uri,
    sizeBytes: downloaded.size,
  };
}

export function deleteOfflineAudioFile(lesson) {
  if (!lesson || Platform.OS === 'web') return;
  try {
    const primary = getOfflineAudioFile(lesson);
    if (primary.exists) primary.delete();
    const dir = getAudioDirectory();
    if (dir.exists) {
      const safeId = String(lesson.id || 'lesson').replace(/[^a-zA-Z0-9_-]+/g, '_');
      for (const ext of KNOWN_EXTS) {
        const candidate = new File(dir, `${safeId}${ext}`);
        if (candidate.exists) candidate.delete();
      }
    }
  } catch {
    // ignore
  }
}

export function clearAllOfflineAudioFiles() {
  if (Platform.OS === 'web') return;
  try {
    const dir = getAudioDirectory();
    if (dir.exists) {
      dir.delete();
    }
    ensureDirectory(dir);
  } catch {
    // ignore
  }
}

export function scanOfflineAudioDirectory() {
  const downloadedMap = {};
  const sizeMap = {};
  let totalBytes = 0;

  if (Platform.OS === 'web') {
    return { downloadedMap, sizeMap, totalBytes: 0 };
  }

  try {
    const dir = getAudioDirectory();
    if (!dir.exists) {
      return { downloadedMap, sizeMap, totalBytes: 0 };
    }
    const items = dir.list();
    for (const item of items) {
      if (item && 'size' in item && item.exists && item.size > 1024) {
        const baseId = item.name.replace(/\.(ogg|m4a|mp3|opus|aac|wav)$/i, '');
        downloadedMap[baseId] = item.uri;
        sizeMap[baseId] = item.size;
        totalBytes += item.size;
      }
    }
  } catch {
    // ignore scan error
  }

  return { downloadedMap, sizeMap, totalBytes };
}

export async function loadPersistedState() {
  try {
    if (Platform.OS === 'web') {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(WEB_STATE_KEY) : null;
      return raw ? { ...DEFAULT_APP_STATE, ...JSON.parse(raw) } : { ...DEFAULT_APP_STATE };
    }
    const file = new File(Paths.document, STATE_FILENAME);
    if (!file.exists) {
      return { ...DEFAULT_APP_STATE };
    }
    const raw = await file.text();
    if (!raw) return { ...DEFAULT_APP_STATE };
    return { ...DEFAULT_APP_STATE, ...JSON.parse(raw) };
  } catch (err) {
    console.warn('Failed to load saved state:', err);
    return { ...DEFAULT_APP_STATE };
  }
}

export async function savePersistedState(state) {
  try {
    const serialized = JSON.stringify(state);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(WEB_STATE_KEY, serialized);
      }
      return;
    }
    const file = new File(Paths.document, STATE_FILENAME);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(serialized);
  } catch (err) {
    console.warn('Failed to persist state:', err);
  }
}
