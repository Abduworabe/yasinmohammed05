import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { formatBytesToMB, formatTime } from '../utils/formatTime';
import { useResponsive } from '../utils/responsive';

export const LessonsScreen = () => {
  const {
    course,
    lessons,
    palette,
    language,
    isRTL,
    theme,
    t,
    fontScale,
    playbackPositions,
    completedIds,
    toggleLessonComplete,
    favoriteIds,
    toggleFavorite,
    lastPlayedLessonId,
    setActiveTab,
    downloadedIds,
    totalStorageBytes,
    downloadProgress,
    downloadErrors,
    downloadLesson,
    deleteLessonDownload,
    isBatchDownloading,
    batchStatus,
    startBatchDownload,
    cancelBatchDownload,
  } = useApp();

  const { currentLesson, isPlaying, playLesson, togglePlayPause } = useAudioPlayer();
  const { isSmallPhone, isTablet, horizontalPadding } = useResponsive(760);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const isDark = theme === 'dark';

  const completedCount = completedIds.size;
  const downloadedCount = downloadedIds.size;
  const totalCount = lessons.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const resumeLesson = useMemo(() => {
    if (currentLesson) return currentLesson;
    if (lastPlayedLessonId) {
      const found = lessons.find((l) => l.id === lastPlayedLessonId);
      if (found) return found;
    }
    return lessons[0];
  }, [currentLesson, lastPlayedLessonId, lessons]);

  const savedResumeSec = resumeLesson ? playbackPositions[resumeLesson.id] || 0 : 0;

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lessons.filter((l) => {
      if (filter === 'downloaded' && !downloadedIds.has(l.id)) return false;
      if (filter === 'completed' && !completedIds.has(l.id)) return false;
      if (filter === 'remaining' && completedIds.has(l.id)) return false;
      if (filter === 'favorites' && !favoriteIds.has(l.id)) return false;
      if (!q) return true;
      return (
        l.title_am.toLowerCase().includes(q) ||
        l.title_ar.toLowerCase().includes(q) ||
        l.title_en.toLowerCase().includes(q) ||
        l.partLabel.toLowerCase().includes(q) ||
        String(l.partNumber) === q
      );
    });
  }, [lessons, filter, search, downloadedIds, completedIds, favoriteIds]);

  const title = language === 'ar' ? course.title_ar : language === 'en' ? course.title_en : course.title_am;
  const subtitle =
    language === 'ar' ? course.subtitle_ar : language === 'en' ? course.subtitle_en : course.subtitle_am;
  const ustaz = language === 'ar' ? course.ustaz_ar : language === 'en' ? course.ustaz_en : course.ustaz_am;

  const handleDownloadToggle = (item) => {
    if (downloadProgress[item.id] !== undefined) return;
    if (downloadedIds.has(item.id)) {
      Alert.alert(t.deleteDownloadConfirmTitle, t.deleteDownloadConfirmMsg, [
        { text: t.cancel, style: 'cancel' },
        { text: t.confirm, style: 'destructive', onPress: () => deleteLessonDownload(item) },
      ]);
      return;
    }
    downloadLesson(item);
  };

  const renderHero = () => (
    <View style={styles.headerSection}>
      <View style={[styles.heroCard, { backgroundColor: palette.primaryDark, padding: isSmallPhone ? 13 : 16 }]}>
        <View style={[styles.heroTop, isRTL && styles.rtlRow]}>
          <Image
            source={course.coverImage}
            style={[
              styles.heroCover,
              {
                width: isSmallPhone ? 74 : isTablet ? 104 : 88,
                height: isSmallPhone ? 74 : isTablet ? 104 : 88,
                borderColor: palette.accent,
              },
            ]}
          />
          <View style={[styles.heroInfo, isRTL && { alignItems: 'flex-end' }]}>
            <Text
              style={[
                styles.heroTitle,
                { fontSize: Math.round((isSmallPhone ? 15.5 : 17) * fontScale) },
                isRTL && { textAlign: 'right' },
              ]}
              numberOfLines={2}
            >
              {title}
            </Text>
            <Text style={[styles.heroSub, isRTL && { textAlign: 'right' }]} numberOfLines={2}>
              {subtitle}
            </Text>
            <Text style={[styles.heroUstaz, { color: palette.accent }]} numberOfLines={1}>
              {ustaz}
            </Text>
            <Text style={styles.heroStats}>
              {totalCount} {t.lessonsCountLabel} • {course.totalDurationLabel} • {course.pdfPages} {t.pagesLabel} PDF
            </Text>
          </View>
        </View>

        <View style={styles.progressBlock}>
          <View style={[styles.progressLabelRow, isRTL && styles.rtlRow]}>
            <Text style={styles.progressLabel}>
              {completedCount} / {totalCount} {t.completed}
            </Text>
            <Text style={[styles.progressPct, { color: palette.accent }]}>{progressPct}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: palette.accent }]} />
          </View>
        </View>

        <View style={[styles.heroBtns, isRTL && styles.rtlRow]}>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: palette.primary }]}
            onPress={() => playLesson(resumeLesson)}
            activeOpacity={0.85}
          >
            <Ionicons name="play" size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText} numberOfLines={1}>
              {lastPlayedLessonId ? t.continueListening : t.startLearning}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => setActiveTab('kitab')}
            activeOpacity={0.85}
          >
            <Ionicons name="book-outline" size={16} color="#FFFFFF" />
            <Text style={styles.secondaryBtnText} numberOfLines={1}>{t.openKitab}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!currentLesson && lastPlayedLessonId && savedResumeSec > 5 && resumeLesson && (
        <TouchableOpacity
          style={[styles.resumeBanner, isDark && styles.cardDark, { borderColor: palette.primary }, isRTL && styles.rtlRow]}
          onPress={() => playLesson(resumeLesson)}
          activeOpacity={0.85}
        >
          <Ionicons name="play-circle" size={28} color={palette.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.resumeLabel, { color: palette.primary }]}>{t.resumeWhereLeft}</Text>
            <Text style={[styles.resumeTitle, isDark && styles.textLight]} numberOfLines={1}>
              {language === 'ar' ? resumeLesson.title_ar : language === 'en' ? resumeLesson.title_en : resumeLesson.title_am}
            </Text>
          </View>
          <Text style={[styles.resumeTime, isDark && styles.textMutedDark]}>
            {formatTime(savedResumeSec)} / {resumeLesson.durationFormatted}
          </Text>
        </TouchableOpacity>
      )}

      {/* Offline Batch Download Manager Strip */}
      <View style={[styles.offlineStrip, isDark && styles.cardDark, isRTL && styles.rtlRow]}>
        <View style={[{ flex: 1 }, isRTL && { alignItems: 'flex-end' }]}>
          <Text style={[styles.offlineStripTitle, isDark && styles.textLight]}>
            {downloadedCount}/{totalCount} {t.downloadedFilter} • {formatBytesToMB(totalStorageBytes)}
          </Text>
          <Text style={[styles.offlineStripSub, isDark && styles.textMutedDark]} numberOfLines={1}>
            {isBatchDownloading
              ? `${t.downloading} (${batchStatus.current}/${batchStatus.total})`
              : t.batchDownloadBanner}
          </Text>
        </View>
        {Platform.OS !== 'web' && downloadedCount < totalCount && (
          <TouchableOpacity
            style={[
              styles.batchBtn,
              { backgroundColor: isBatchDownloading ? '#EF4444' : palette.primary },
            ]}
            onPress={() => (isBatchDownloading ? cancelBatchDownload() : startBatchDownload(lessons))}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isBatchDownloading ? 'stop-circle-outline' : 'cloud-download-outline'}
              size={15}
              color="#FFFFFF"
            />
            <Text style={styles.batchBtnText}>
              {isBatchDownloading ? t.stopBatchDownload : t.downloadAllRemaining}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search Bar */}
      <View style={[styles.searchBox, isDark && styles.cardDark, isRTL && styles.rtlRow]}>
        <Ionicons name="search" size={18} color="#94A3B8" />
        <TextInput
          style={[styles.searchInput, isDark && styles.textLight, isRTL && { textAlign: 'right' }]}
          value={search}
          onChangeText={setSearch}
          placeholder={t.searchPlaceholder}
          placeholderTextColor="#94A3B8"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={6}>
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.filterRow, isRTL && styles.rtlRow]}
      >
        {[
          { key: 'all', label: `${t.all} (${totalCount})` },
          { key: 'downloaded', label: `${t.downloadedFilter} (${downloadedCount})` },
          { key: 'remaining', label: t.remaining },
          { key: 'completed', label: `${t.completed} (${completedCount})` },
          { key: 'favorites', label: `${t.favorites} (${favoriteIds.size})` },
        ].map((chip) => {
          const active = filter === chip.key;
          return (
            <TouchableOpacity
              key={chip.key}
              style={[
                styles.filterChip,
                isDark && styles.cardDark,
                active && { backgroundColor: palette.primary, borderColor: palette.primary },
              ]}
              onPress={() => setFilter(chip.key)}
            >
              <Text style={[styles.filterText, isDark && styles.textMutedDark, active && { color: '#FFFFFF' }]}>
                {chip.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderLesson = ({ item }) => {
    const isActive = currentLesson?.id === item.id;
    const isDone = completedIds.has(item.id);
    const isFav = favoriteIds.has(item.id);
    const isDownloaded = downloadedIds.has(item.id);
    const dlPct = downloadProgress[item.id];
    const hasErr = Boolean(downloadErrors[item.id]);
    const savedSec = playbackPositions[item.id] || 0;
    const itemPct = item.durationSec > 0 ? Math.min(100, Math.round((savedSec / item.durationSec) * 100)) : 0;
    const itemTitle = language === 'ar' ? item.title_ar : language === 'en' ? item.title_en : item.title_am;

    return (
      <TouchableOpacity
        style={[
          styles.lessonCard,
          isDark && styles.cardDark,
          isActive && { borderColor: palette.primary, borderWidth: 1.6 },
        ]}
        activeOpacity={0.85}
        onPress={() => {
          if (isActive) togglePlayPause();
          else playLesson(item);
        }}
      >
        <View style={[styles.lessonRow, isRTL && styles.rtlRow]}>
          <View
            style={[
              styles.partBadge,
              { backgroundColor: isActive ? palette.primary : isDone ? '#10B981' : palette.primarySoft },
            ]}
          >
            <Text
              style={[
                styles.partText,
                { color: isActive || isDone ? '#FFFFFF' : palette.primaryDark },
              ]}
            >
              {item.partLabel}
            </Text>
          </View>

          <View style={[styles.lessonBody, isRTL && { alignItems: 'flex-end' }]}>
            <Text
              style={[
                styles.lessonTitle,
                { fontSize: Math.round((isSmallPhone ? 13 : 14) * fontScale) },
                isDark && styles.textLight,
                isRTL && { textAlign: 'right' },
              ]}
              numberOfLines={2}
            >
              {itemTitle}
            </Text>
            <Text style={[styles.lessonMeta, isDark && styles.textMutedDark]}>
              {item.durationFormatted} • {item.sizeMB} MB{' '}
              {isDownloaded ? '• Offline ✓' : ''}
              {isDone ? ` • ${t.completedBadge}` : ''}
            </Text>
            {hasErr && (
              <Text style={styles.errorHint} numberOfLines={1}>
                {downloadErrors[item.id]}
              </Text>
            )}
            {savedSec > 0 && !isDone && (
              <View style={[styles.itemProgressBg, isDark && { backgroundColor: '#334155' }]}>
                <View style={[styles.itemProgressFill, { width: `${itemPct}%`, backgroundColor: palette.primary }]} />
              </View>
            )}
          </View>

          <View style={[styles.lessonActions, isRTL && styles.rtlRow]}>
            {!isSmallPhone && (
              <TouchableOpacity style={styles.actionIcon} onPress={() => toggleFavorite(item.id)} hitSlop={6}>
                <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={18} color={isFav ? '#EF4444' : '#94A3B8'} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.actionIcon} onPress={() => toggleLessonComplete(item.id)} hitSlop={6}>
              <Ionicons
                name={isDone ? 'checkmark-circle' : 'checkmark-circle-outline'}
                size={19}
                color={isDone ? '#10B981' : '#94A3B8'}
              />
            </TouchableOpacity>
            {Platform.OS !== 'web' && (
              <TouchableOpacity style={styles.actionIcon} onPress={() => handleDownloadToggle(item)} hitSlop={6}>
                {dlPct !== undefined ? (
                  <View style={[styles.pctPill, { borderColor: palette.primary }]}>
                    <Text style={[styles.pctText, { color: palette.primary }]}>{dlPct}%</Text>
                  </View>
                ) : (
                  <Ionicons
                    name={isDownloaded ? 'cloud-done' : 'cloud-download-outline'}
                    size={18}
                    color={isDownloaded ? '#10B981' : hasErr ? '#EF4444' : palette.primary}
                  />
                )}
              </TouchableOpacity>
            )}
            <View style={[styles.playCircle, { backgroundColor: isActive ? palette.primary : isDark ? '#0F172A' : '#F1F5F9' }]}>
              <Ionicons
                name={isActive && isPlaying ? 'pause' : 'play'}
                size={15}
                color={isActive ? '#FFFFFF' : palette.primary}
              />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList
      style={[styles.list, isDark && styles.listDark]}
      contentContainerStyle={[
        styles.listContent,
        { paddingHorizontal: horizontalPadding },
      ]}
      data={filteredLessons}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={renderHero}
      renderItem={renderLesson}
      initialNumToRender={16}
      maxToRenderPerBatch={14}
      windowSize={9}
      removeClippedSubviews={Platform.OS === 'android'}
      ListEmptyComponent={
        <View style={styles.emptyWrap}>
          <Ionicons name="musical-notes-outline" size={40} color="#94A3B8" />
          <Text style={[styles.emptyText, isDark && styles.textMutedDark]}>{t.noLessonsMatch}</Text>
        </View>
      }
      showsVerticalScrollIndicator={false}
    />
  );
};

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: '#F8FAFC' },
  listDark: { backgroundColor: '#0F172A' },
  listContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingTop: 14,
    paddingBottom: 32,
    gap: 10,
  },
  headerSection: { gap: 10, marginBottom: 2 },
  heroCard: { borderRadius: 20, gap: 13 },
  heroTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  rtlRow: { flexDirection: 'row-reverse' },
  heroCover: { borderRadius: 14, borderWidth: 1.5 },
  heroInfo: { flex: 1, gap: 3 },
  heroTitle: { fontWeight: '900', color: '#FFFFFF' },
  heroSub: { fontSize: 12, color: '#E2E8F0', lineHeight: 16 },
  heroUstaz: { fontSize: 12.5, fontWeight: '800', marginTop: 2 },
  heroStats: { fontSize: 11.5, color: '#CBD5E1', fontWeight: '600' },
  progressBlock: { gap: 6 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 12, color: '#E2E8F0', fontWeight: '700' },
  progressPct: { fontSize: 12, fontWeight: '900' },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  heroBtns: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  secondaryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 11,
    borderWidth: 1.2,
  },
  resumeLabel: { fontSize: 11, fontWeight: '800' },
  resumeTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  resumeTime: { fontSize: 11.5, fontWeight: '700', color: '#64748B' },
  offlineStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  offlineStripTitle: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  offlineStripSub: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 1 },
  batchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  batchBtnText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: '#0F172A', paddingVertical: 2 },
  filterRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6.5,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  lessonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 11,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  lessonRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  partBadge: { width: 42, height: 42, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  partText: { fontSize: 12.5, fontWeight: '900' },
  lessonBody: { flex: 1, gap: 3 },
  lessonTitle: { fontWeight: '800', color: '#0F172A' },
  textLight: { color: '#F8FAFC' },
  lessonMeta: { fontSize: 11.5, fontWeight: '600', color: '#64748B' },
  textMutedDark: { color: '#94A3B8' },
  errorHint: { fontSize: 10.5, fontWeight: '700', color: '#EF4444' },
  itemProgressBg: { height: 3, borderRadius: 2, backgroundColor: '#E2E8F0', marginTop: 4, width: '100%' },
  itemProgressFill: { height: '100%', borderRadius: 2 },
  lessonActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  actionIcon: { padding: 4 },
  pctPill: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  pctText: { fontSize: 10, fontWeight: '900' },
  playCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginLeft: 2 },
  emptyWrap: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyText: { fontSize: 13.5, color: '#64748B', fontWeight: '600', textAlign: 'center' },
});
