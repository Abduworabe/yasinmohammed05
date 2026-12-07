import { Alert, Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { COURSE } from '../data/courseConfig';
import {
  downloadLessonAudioToDisk,
  getLocalAudioUriIfExists,
} from './offlineStorage';
import {
  getPdfMeta,
  isNativePdfRendererAvailable,
  renderPdfPage,
} from '../../modules/local-pdf-renderer';

let cachedPdfUri = null;
let cachedPdfMeta = null;

const MIME_BY_EXT = {
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
};

export async function ensureLocalPdfUri() {
  if (cachedPdfUri) return cachedPdfUri;
  const asset = Asset.fromModule(COURSE.pdfAsset);
  await asset.downloadAsync();
  const uri = asset.localUri || asset.uri;
  if (!uri) {
    throw new Error('Could not unpack bundled Kitab PDF.');
  }
  cachedPdfUri = uri;
  return uri;
}

export async function getBundledPdfMeta() {
  if (cachedPdfMeta) return cachedPdfMeta;
  const localUri = await ensureLocalPdfUri();
  if (Platform.OS === 'android' && isNativePdfRendererAvailable) {
    try {
      const meta = await getPdfMeta(localUri);
      cachedPdfMeta = {
        localUri,
        pageCount: meta?.pageCount || COURSE.pdfPages,
        width: meta?.width || 726,
        height: meta?.height || 996,
        nativeReady: true,
      };
      return cachedPdfMeta;
    } catch (err) {
      console.warn('Native PDF meta error:', err);
    }
  }
  cachedPdfMeta = {
    localUri,
    pageCount: COURSE.pdfPages,
    width: 726,
    height: 996,
    nativeReady: false,
  };
  return cachedPdfMeta;
}

export async function renderKitabPage(pageOneBased, targetWidth = 1080) {
  if (Platform.OS !== 'android' || !isNativePdfRendererAvailable) {
    return null;
  }
  const localUri = await ensureLocalPdfUri();
  const cacheDir = new Directory(Paths.cache, 'kitab_pages_v1');
  if (!cacheDir.exists) {
    cacheDir.create({ idempotent: true, intermediates: true });
  }
  const padded = String(pageOneBased).padStart(3, '0');
  const outFile = new File(cacheDir, `page_${padded}_w${targetWidth}.jpg`);
  if (outFile.exists && outFile.size > 1024) {
    return { uri: outFile.uri, width: targetWidth };
  }
  return renderPdfPage(localUri, pageOneBased - 1, targetWidth, outFile.uri);
}

export async function openPdfExternally(title) {
  try {
    const localUri = await ensureLocalPdfUri();
    if (Platform.OS === 'android') {
      const pdfFile = new File(localUri);
      try {
        await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
          data: pdfFile.contentUri,
          type: 'application/pdf',
          flags: 1,
        });
        return true;
      } catch {
        // Fallback to system share sheet
      }
    }
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(localUri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: title || COURSE.shortTitle_en,
      });
      return true;
    }
    Alert.alert('PDF Ready', 'No external PDF viewer was found on this device.');
    return false;
  } catch (err) {
    Alert.alert('PDF Error', err?.message || 'Unable to open PDF externally.');
    return false;
  }
}

export async function sharePdfFile(title) {
  try {
    const localUri = await ensureLocalPdfUri();
    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Sharing Unavailable', 'File sharing is not supported on this platform.');
      return false;
    }
    await Sharing.shareAsync(localUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: title || COURSE.shortTitle_en,
    });
    return true;
  } catch (err) {
    Alert.alert('Share Error', err?.message || 'Could not share Kitab PDF.');
    return false;
  }
}

export async function shareLessonAudio(lesson, label) {
  try {
    if (!lesson) throw new Error('Lesson missing.');
    if (Platform.OS === 'web') {
      Alert.alert('Mobile Only', 'Audio file sharing is supported on Android and iOS devices.');
      return false;
    }
    let localUri = getLocalAudioUriIfExists(lesson);
    if (!localUri) {
      const result = await downloadLessonAudioToDisk(lesson);
      localUri = result?.uri;
    }
    if (!localUri) throw new Error('Audio file unavailable.');
    if (!(await Sharing.isAvailableAsync())) {
      Alert.alert('Sharing Unavailable', 'Sharing is not supported on this device.');
      return false;
    }
    const ext = String(lesson.format || 'ogg').toLowerCase();
    await Sharing.shareAsync(localUri, {
      mimeType: MIME_BY_EXT[ext] || 'audio/*',
      dialogTitle: label || lesson.title_am,
    });
    return true;
  } catch (err) {
    Alert.alert('Share Error', err?.message || 'Could not share lesson audio.');
    return false;
  }
}
