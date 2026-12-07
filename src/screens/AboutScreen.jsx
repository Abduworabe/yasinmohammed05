import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { formatBytesToMB } from '../utils/formatTime';
import { useResponsive } from '../utils/responsive';

export const AboutScreen = () => {
  const {
    course,
    lessons,
    palette,
    language,
    setLanguage,
    theme,
    setTheme,
    fontSizeMode,
    setFontSizeMode,
    t,
    isRTL,
    completedIds,
    favoriteIds,
    lastPdfPage,
    totalListenedSec,
    openSplashAgain,
    resetProgress,
    downloadedIds,
    totalStorageBytes,
    isBatchDownloading,
    batchStatus,
    startBatchDownload,
    cancelBatchDownload,
    clearAllDownloads,
    isSyncing,
    syncUpdates,
  } = useApp();

  const { isTablet, horizontalPadding } = useResponsive(760);
  const isDark = theme === 'dark';
  const listenedMinutes = Math.floor(totalListenedSec / 60);
  const title = language === 'ar' ? course.title_ar : language === 'en' ? course.title_en : course.title_am;
  const author = language === 'ar' ? course.author_ar : language === 'en' ? course.author_en : course.author_am;
  const ustaz = language === 'ar' ? course.ustaz_ar : language === 'en' ? course.ustaz_en : course.ustaz_am;
  const description =
    language === 'ar' ? course.description_ar : language === 'en' ? course.description_en : course.description_am;

  const statCardBasis = isTablet ? '23.5%' : '48%';

  const onShareApp = async () => {
    try {
      await Share.share({
        title,
        message: `${title}\n${ustaz}\n${course.telegramChannel}\n${course.githubRepoUrl}`,
      });
    } catch {
      // ignore
    }
  };

  const confirmReset = () => {
    Alert.alert(t.resetConfirmTitle, t.resetConfirmMsg, [
      { text: t.cancel, style: 'cancel' },
      { text: t.confirm, style: 'destructive', onPress: resetProgress },
    ]);
  };

  const confirmClearDownloads = () => {
    Alert.alert(t.clearDownloadsTitle, t.clearDownloadsMsg, [
      { text: t.cancel, style: 'cancel' },
      { text: t.confirm, style: 'destructive', onPress: clearAllDownloads },
    ]);
  };

  const handleSync = async () => {
    const res = await syncUpdates();
    if (!res.ok) {
      Alert.alert(t.checkUpdates, t.updateFailed);
    } else if (res.addedCount > 0) {
      Alert.alert(t.checkUpdates, `${t.updatesFound} (+${res.addedCount})`);
    } else {
      Alert.alert(t.checkUpdates, t.upToDate);
    }
  };

  const openUrl = (url) => Linking.openURL(url).catch(() => {});

  return (
    <ScrollView
      style={[styles.root, isDark && styles.rootDark]}
      contentContainerStyle={[styles.content, { paddingHorizontal: horizontalPadding }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.sectionTitle, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>
        {t.studyProgress}
      </Text>
      <View style={styles.statsGrid}>
        <View style={[styles.statCard, { width: statCardBasis }, isDark && styles.cardDark]}>
          <Ionicons name="checkmark-done-circle" size={24} color="#10B981" />
          <Text style={[styles.statValue, isDark && styles.textLight]}>
            {completedIds.size} / {lessons.length}
          </Text>
          <Text style={[styles.statLabel, isDark && styles.textMutedDark]}>{t.completed}</Text>
        </View>

        <View style={[styles.statCard, { width: statCardBasis }, isDark && styles.cardDark]}>
          <Ionicons name="time" size={24} color={palette.primary} />
          <Text style={[styles.statValue, isDark && styles.textLight]}>
            {listenedMinutes} {t.minutes}
          </Text>
          <Text style={[styles.statLabel, isDark && styles.textMutedDark]}>{t.totalListened}</Text>
        </View>

        <View style={[styles.statCard, { width: statCardBasis }, isDark && styles.cardDark]}>
          <Ionicons name="heart" size={24} color="#EF4444" />
          <Text style={[styles.statValue, isDark && styles.textLight]}>{favoriteIds.size}</Text>
          <Text style={[styles.statLabel, isDark && styles.textMutedDark]}>{t.favorites}</Text>
        </View>

        <View style={[styles.statCard, { width: statCardBasis }, isDark && styles.cardDark]}>
          <Ionicons name="book" size={24} color={palette.accent} />
          <Text style={[styles.statValue, isDark && styles.textLight]}>
            {lastPdfPage} / {course.pdfPages}
          </Text>
          <Text style={[styles.statLabel, isDark && styles.textMutedDark]}>{t.lastPageRead}</Text>
        </View>
      </View>

      <Text style={[styles.sectionTitle, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>
        {t.offlineAndSync}
      </Text>
      <View style={[styles.card, isDark && styles.cardDark, { gap: 10 }]}>
        <View style={[styles.infoRow, isRTL && styles.rtlRow]}>
          <Text style={[styles.infoKey, isDark && styles.textMutedDark]}>{t.storageUsed}</Text>
          <Text style={[styles.infoVal, isDark && styles.textLight]}>
            {downloadedIds.size} / {lessons.length} • {formatBytesToMB(totalStorageBytes)}
          </Text>
        </View>

        {Platform.OS !== 'web' && downloadedIds.size < lessons.length && (
          <TouchableOpacity
            style={[
              styles.actionItem,
              isRTL && styles.rtlRow,
            ]}
            onPress={() => (isBatchDownloading ? cancelBatchDownload() : startBatchDownload(lessons))}
          >
            <Ionicons
              name={isBatchDownloading ? 'stop-circle-outline' : 'cloud-download-outline'}
              size={18}
              color={isBatchDownloading ? '#EF4444' : palette.primary}
            />
            <Text style={[styles.actionLabel, isDark && styles.textLight]}>
              {isBatchDownloading
                ? `${t.stopBatchDownload} (${batchStatus.current}/${batchStatus.total})`
                : t.downloadAllRemaining}
            </Text>
          </TouchableOpacity>
        )}

        {Platform.OS !== 'web' && downloadedIds.size > 0 && (
          <TouchableOpacity style={[styles.actionItem, isRTL && styles.rtlRow]} onPress={confirmClearDownloads}>
            <Ionicons name="trash-outline" size={18} color="#EF4444" />
            <Text style={[styles.actionLabel, { color: '#EF4444' }]}>{t.clearAllDownloads}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={[styles.actionItem, isRTL && styles.rtlRow]} onPress={handleSync} disabled={isSyncing}>
          {isSyncing ? (
            <ActivityIndicator size="small" color={palette.primary} />
          ) : (
            <Ionicons name="sync-outline" size={18} color={palette.primary} />
          )}
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>
            {isSyncing ? t.checkingUpdates : t.checkUpdates}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>
        {t.settings}
      </Text>
      <View style={[styles.card, isDark && styles.cardDark]}>
        <Text style={[styles.fieldLabel, isDark && styles.textMutedDark, isRTL && { textAlign: 'right' }]}>
          {t.language}
        </Text>
        <View style={[styles.optionRow, isRTL && styles.rtlRow]}>
          {[
            { code: 'am', label: 'አማርኛ' },
            { code: 'ar', label: 'العربية' },
            { code: 'en', label: 'English' },
          ].map((lang) => {
            const active = language === lang.code;
            return (
              <TouchableOpacity
                key={lang.code}
                style={[
                  styles.optionBtn,
                  isDark && styles.optionBtnDark,
                  active && { backgroundColor: palette.primary, borderColor: palette.primary },
                ]}
                onPress={() => setLanguage(lang.code)}
              >
                <Text style={[styles.optionText, isDark && styles.textLight, active && { color: '#FFFFFF' }]}>
                  {lang.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.fieldLabel, isDark && styles.textMutedDark, isRTL && { textAlign: 'right' }, { marginTop: 12 }]}>
          {t.theme}
        </Text>
        <View style={[styles.optionRow, isRTL && styles.rtlRow]}>
          {[
            { code: 'light', label: t.light },
            { code: 'dark', label: t.dark },
          ].map((mode) => {
            const active = theme === mode.code;
            return (
              <TouchableOpacity
                key={mode.code}
                style={[
                  styles.optionBtn,
                  isDark && styles.optionBtnDark,
                  active && { backgroundColor: palette.primary, borderColor: palette.primary },
                ]}
                onPress={() => setTheme(mode.code)}
              >
                <Text style={[styles.optionText, isDark && styles.textLight, active && { color: '#FFFFFF' }]}>
                  {mode.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.fieldLabel, isDark && styles.textMutedDark, isRTL && { textAlign: 'right' }, { marginTop: 12 }]}>
          {t.fontSize}
        </Text>
        <View style={[styles.optionRow, isRTL && styles.rtlRow]}>
          {[
            { code: 'compact', label: t.fontCompact },
            { code: 'normal', label: t.fontNormal },
            { code: 'large', label: t.fontLarge },
          ].map((sz) => {
            const active = fontSizeMode === sz.code;
            return (
              <TouchableOpacity
                key={sz.code}
                style={[
                  styles.optionBtn,
                  isDark && styles.optionBtnDark,
                  active && { backgroundColor: palette.primary, borderColor: palette.primary },
                ]}
                onPress={() => setFontSizeMode(sz.code)}
              >
                <Text style={[styles.optionText, isDark && styles.textLight, active && { color: '#FFFFFF' }]}>
                  {sz.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Text style={[styles.sectionTitle, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>
        {t.aboutKitab}
      </Text>
      <View style={[styles.card, isDark && styles.cardDark, { gap: 8 }]}>
        <Text style={[styles.kitabTitle, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>{title}</Text>
        <Text style={[styles.kitabDesc, isDark && styles.textMutedDark, isRTL && { textAlign: 'right' }]}>
          {description}
        </Text>

        <View style={[styles.offlineNoteBox, isRTL && styles.rtlRow]}>
          <Ionicons name="shield-checkmark" size={16} color="#10B981" />
          <Text style={[styles.offlineNoteText, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>
            {t.offlineStorageNote}
          </Text>
        </View>

        <View style={[styles.infoRow, isRTL && styles.rtlRow]}>
          <Text style={[styles.infoKey, isDark && styles.textMutedDark]}>{t.author}</Text>
          <Text style={[styles.infoVal, isDark && styles.textLight]}>{author}</Text>
        </View>
        <View style={[styles.infoRow, isRTL && styles.rtlRow]}>
          <Text style={[styles.infoKey, isDark && styles.textMutedDark]}>{t.teacher}</Text>
          <Text style={[styles.infoVal, isDark && styles.textLight]}>{ustaz}</Text>
        </View>

        <TouchableOpacity
          style={[styles.linkBtn, { borderColor: palette.primary }]}
          onPress={() => openUrl(course.telegramChannel)}
        >
          <Ionicons name="paper-plane-outline" size={16} color={palette.primary} />
          <Text style={[styles.linkBtnText, { color: palette.primary }]}>
            {t.telegramContact}: {course.telegramHandle}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}>
        {t.developerSection}
      </Text>
      <View style={[styles.card, isDark && styles.cardDark, { gap: 10 }]}>
        <View style={[styles.devHeader, isRTL && styles.rtlRow]}>
          <View style={[styles.devBadge, { backgroundColor: palette.primary }]}>
            <Ionicons name="code-slash" size={18} color="#FFFFFF" />
          </View>
          <View style={[{ flex: 1 }, isRTL && { alignItems: 'flex-end' }]}>
            <Text style={[styles.devName, isDark && styles.textLight]}>Abdilkerim Juhar</Text>
            <Text style={[styles.devSub, isDark && styles.textMutedDark]}>Ummah Tech Ethiopia</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.actionItem, isRTL && styles.rtlRow]}
          onPress={() => openUrl('https://t.me/UmmahTechEthiopia')}
        >
          <Ionicons name="paper-plane-outline" size={18} color={palette.primary} />
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>https://t.me/UmmahTechEthiopia</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionItem, isRTL && styles.rtlRow]}
          onPress={() => openUrl(course.githubRepoUrl)}
        >
          <Ionicons name="logo-github" size={18} color={palette.primary} />
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>{t.githubRepo}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionItem, isRTL && styles.rtlRow]}
          onPress={() => openUrl(course.hfDatasetUrl)}
        >
          <Ionicons name="cloud-outline" size={18} color={palette.primary} />
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>{t.hfDataset}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionItem, isRTL && styles.rtlRow]}
          onPress={() => openUrl('mailto:abdilkerimjuhar@gmail.com')}
        >
          <Ionicons name="mail-outline" size={18} color={palette.primary} />
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>abdilkerimjuhar@gmail.com</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.actionItem, isRTL && styles.rtlRow]} onPress={onShareApp}>
          <Ionicons name="share-social-outline" size={18} color={palette.primary} />
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>{t.shareApp}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.actionItem, isRTL && styles.rtlRow]} onPress={openSplashAgain}>
          <Ionicons name="sparkles-outline" size={18} color={palette.primary} />
          <Text style={[styles.actionLabel, isDark && styles.textLight]}>{t.replaySplash}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.actionItem, isRTL && styles.rtlRow]} onPress={confirmReset}>
          <Ionicons name="refresh-outline" size={18} color="#EF4444" />
          <Text style={[styles.actionLabel, { color: '#EF4444' }]}>{t.resetProgress}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  rootDark: { backgroundColor: '#0F172A' },
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: 14,
    paddingBottom: 36,
    gap: 12,
  },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginTop: 4 },
  rtlRow: { flexDirection: 'row-reverse' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 5,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  statValue: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  statLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  fieldLabel: { fontSize: 12.5, fontWeight: '700', color: '#64748B', marginBottom: 8 },
  optionRow: { flexDirection: 'row', gap: 8 },
  optionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  optionBtnDark: { backgroundColor: '#0F172A', borderColor: '#334155' },
  optionText: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  kitabTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  kitabDesc: { fontSize: 12.5, color: '#475569', lineHeight: 19 },
  offlineNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    padding: 10,
    borderRadius: 10,
    marginTop: 2,
  },
  offlineNoteText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#065F46', lineHeight: 17 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingTop: 4 },
  infoKey: { fontSize: 12.5, fontWeight: '600', color: '#64748B' },
  infoVal: { flex: 1, fontSize: 12.5, fontWeight: '800', color: '#0F172A', textAlign: 'right' },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.3,
    marginTop: 4,
  },
  linkBtnText: { fontSize: 13, fontWeight: '800' },
  devHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  devBadge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  devName: { fontSize: 14.5, fontWeight: '900', color: '#0F172A' },
  devSub: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.2)',
  },
  actionLabel: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  textLight: { color: '#F8FAFC' },
  textMutedDark: { color: '#94A3B8' },
});
