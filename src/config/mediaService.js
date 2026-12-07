import appConfig from '../../app.json';
import mediaConfig from '../../media_config.json';
import mediaFilesMap from '../data/mediaFilesMap.json';

const GITHUB_REPO = appConfig?.expo?.extra?.githubRepo || 'Abduworabe/yasinmohammed05';
const DEFAULT_CDN_BASE =
  mediaConfig?.cdnBaseUrl ||
  'https://huggingface.co/datasets/Mobile101le/ad-da-wad-dawa-media/resolve/main';

const REMOTE_MEDIA_CONFIG_URL = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/media_config.json`;
const REMOTE_CATALOG_UPDATES_URL = `https://raw.githubusercontent.com/${GITHUB_REPO}/main/catalog_updates.json`;

let activeCdnBaseUrl = normalizeBaseUrl(DEFAULT_CDN_BASE);

export function normalizeBaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  return rawUrl.trim().replace(/\/+$/, '');
}

export function getCdnBaseUrl() {
  return activeCdnBaseUrl || normalizeBaseUrl(DEFAULT_CDN_BASE);
}

export function setActiveCdnBaseUrl(nextUrl) {
  const clean = normalizeBaseUrl(nextUrl);
  if (clean && /^https?:\/\//i.test(clean)) {
    activeCdnBaseUrl = clean;
  }
  return activeCdnBaseUrl;
}

export function getLessonRemoteUrl(lesson) {
  if (!lesson) return '';
  if (lesson.remoteUrl && /^https?:\/\//i.test(lesson.remoteUrl)) {
    return lesson.remoteUrl;
  }
  const rel = lesson.remotePath || mediaFilesMap?.[lesson.id];
  if (!rel) return '';
  const cleanRel = rel.replace(/^\/+/, '');
  return `${getCdnBaseUrl()}/${cleanRel}`;
}

export function getKitabMirrorUrl() {
  const rel = mediaFilesMap?.kitab_pdf || 'pdfs/ad_da_wad_dawa.pdf';
  return `${getCdnBaseUrl()}/${rel.replace(/^\/+/, '')}`;
}

export async function refreshRemoteMediaConfig(timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${REMOTE_MEDIA_CONFIG_URL}?t=${Date.now()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.cdnBaseUrl) {
      setActiveCdnBaseUrl(data.cdnBaseUrl);
    }
    return {
      cdnBaseUrl: getCdnBaseUrl(),
      minSupportedVersion: data?.minSupportedVersion || '1.0.0',
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function fetchRemoteCatalogUpdates(timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${REMOTE_CATALOG_UPDATES_URL}?t=${Date.now()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const extraLessons = Array.isArray(data?.extraLessons) ? data.extraLessons : [];
    return {
      version: data?.version || 1,
      updatedAt: data?.updatedAt || '',
      extraLessons,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}
