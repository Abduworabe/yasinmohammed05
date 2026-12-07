import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { formatTime } from '../utils/formatTime';
import { shareLessonAudio } from '../utils/pdfBridge';
import { useResponsive } from '../utils/responsive';

export const FullPlayerModal = () => {
  const {
    course,
    lessons,
    palette,
    language,
    theme,
    t,
    isRTL,
    completedIds,
    toggleLessonComplete,
    favoriteIds,
    toggleFavorite,
    setActiveTab,
    downloadedIds,
    downloadProgress,
    downloadLesson,
    deleteLessonDownload,
  } = useApp();

  const {
    currentLesson,
    isPlaying,
    isLoading,
    isPlayingOffline,
    positionSec,
    durationSec,
    speed,
    changeSpeed,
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
    seekTo,
    skipBy,
  } = useAudioPlayer();

  const { width, height, isSmallPhone, horizontalPadding } = useResponsive(620);
  const trackAreaRef = useRef(null);
  const trackMetricsRef = useRef({ pageX: 24, width: Math.max(220, width - 48) });
  const dragSecRef = useRef(null);
  const [dragSec, setDragSec] = useState(null);
  const [showSpeedPicker, setShowSpeedPicker] = useState(false);
  const [showSleepPicker, setShowSleepPicker] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const measureTrackBounds = useCallback(() => {
    if (trackAreaRef.current && typeof trackAreaRef.current.measureInWindow === 'function') {
      trackAreaRef.current.measureInWindow((x, _y, w) => {
        if (w > 0) {
          trackMetricsRef.current = { pageX: x, width: w };
        }
      });
    }
  }, []);

  useEffect(() => {
    if (!isFullPlayerVisible) return;
    const timer = setTimeout(() => {
      measureTrackBounds();
    }, 120);
    return () => clearTimeout(timer);
  }, [isFullPlayerVisible, width, height, measureTrackBounds]);

  const computeSeekFromPageX = useCallback((pageX) => {
    const { pageX: left, width: trackW } = trackMetricsRef.current;
    const ratio = Math.max(0, Math.min(1, (pageX - left) / Math.max(1, trackW)));
    return Math.round(ratio * Math.max(0, durationSec || 0));
  }, [durationSec]);

  const handleScrubGrant = (evt) => {
    measureTrackBounds();
    const target = computeSeekFromPageX(evt.nativeEvent.pageX);
    dragSecRef.current = target;
    setDragSec(target);
  };

  const handleScrubMove = (evt) => {
    const target = computeSeekFromPageX(evt.nativeEvent.pageX);
    dragSecRef.current = target;
    setDragSec(target);
  };

  const handleScrubRelease = (evt) => {
    const finalSec =
      evt?.nativeEvent?.pageX !== undefined
        ? computeSeekFromPageX(evt.nativeEvent.pageX)
        : dragSecRef.current;
    dragSecRef.current = null;
    setDragSec(null);
    if (finalSec !== null && finalSec !== undefined) {
      seekTo(finalSec, true);
    }
  };

  const handleScrubTerminate = () => {
    const finalSec = dragSecRef.current;
    dragSecRef.current = null;
    setDragSec(null);
    if (finalSec !== null && finalSec !== undefined) {
      seekTo(finalSec, true);
    }
  };

  const nextLesson = useMemo(() => {
    if (!currentLesson) return null;
    const idx = lessons.findIndex((l) => l.id === currentLesson.id);
    return idx !== -1 && idx < lessons.length - 1 ? lessons[idx + 1] : null;
  }, [currentLesson, lessons]);

  if (!currentLesson) return null;

  const isDark = theme === 'dark';
  const title =
    language === 'ar' ? currentLesson.title_ar : language === 'en' ? currentLesson.title_en : currentLesson.title_am;
  const ustaz = language === 'ar' ? course.ustaz_ar : language === 'en' ? course.ustaz_en : course.ustaz_am;
  const isDone = completedIds.has(currentLesson.id);
  const isFav = favoriteIds.has(currentLesson.id);
  const isDownloaded = downloadedIds.has(currentLesson.id);
  const dlPct = downloadProgress[currentLesson.id];
  const displaySec = dragSec !== null ? dragSec : positionSec;
  const progressPct = durationSec > 0 ? Math.min(100, (displaySec / durationSec) * 100) : 0;
  const artworkSize = Math.min(220, Math.max(130, Math.min(width - 96, Math.round(height * 0.23))));

  const speeds = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];
  const sleepOptions = [
    { key: null, label: t.off },
    { key: 10, label: `10 ${t.minutes}` },
    { key: 15, label: `15 ${t.minutes}` },
    { key: 30, label: `30 ${t.minutes}` },
    { key: 45, label: `45 ${t.minutes}` },
    { key: 60, label: `60 ${t.minutes}` },
    { key: 'end', label: t.endOfLesson },
  ];

  const openKitabWhileListening = () => {
    setIsFullPlayerVisible(false);
    setActiveTab('kitab');
  };

  const handleDownloadPress = () => {
    if (dlPct !== undefined) return;
    if (isDownloaded) {
      Alert.alert(t.deleteDownloadConfirmTitle, t.deleteDownloadConfirmMsg, [
        { text: t.cancel, style: 'cancel' },
        { text: t.confirm, style: 'destructive', onPress: () => deleteLessonDownload(currentLesson) },
      ]);
      return;
    }
    downloadLesson(currentLesson);
  };

  const handleShare = async () => {
    if (isSharing) return;
    setIsSharing(true);
    try {
      await shareLessonAudio(currentLesson, title);
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <Modal
      visible={isFullPlayerVisible}
      animationType="slide"
      onRequestClose={() => setIsFullPlayerVisible(false)}
    >
      <SafeAreaView style={[styles.root, isDark && styles.rootDark]} edges={['top', 'bottom', 'left', 'right']}>
        <View style={[styles.header, isRTL && styles.rtlRow]}>
          <TouchableOpacity style={styles.headerBtn} onPress={() => setIsFullPlayerVisible(false)} hitSlop={8}>
            <Ionicons name="chevron-down" size={26} color={isDark ? '#F8FAFC' : '#0F172A'} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, isDark && styles.textLight]}>
            {t.playing} ({currentLesson.partNumber}/{lessons.length})
          </Text>
          <TouchableOpacity style={styles.headerBtn} onPress={handleShare} disabled={isSharing} hitSlop={8}>
            {isSharing ? (
              <ActivityIndicator size="small" color={palette.primary} />
            ) : (
              <Ionicons name="share-social-outline" size={22} color={isDark ? '#F8FAFC' : '#0F172A'} />
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: horizontalPadding + 4 }]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={dragSec === null}
        >
          <View style={styles.innerWrap}>
            <View style={styles.coverWrap}>
              <Image
                source={course.coverImage}
                style={{ width: artworkSize, height: artworkSize, borderRadius: 24, borderWidth: 2, borderColor: palette.accent }}
                resizeMode="cover"
              />
            </View>

            <View style={styles.infoBlock}>
              <Text style={[styles.lessonTitle, isSmallPhone && { fontSize: 16 }, isDark && styles.textLight]}>
                {title}
              </Text>
              <Text style={[styles.ustazText, { color: isDark ? palette.accent : palette.primary }]}>{ustaz}</Text>
              <View style={[styles.statusPill, isDownloaded || isPlayingOffline ? styles.statusOffline : styles.statusOnline]}>
                <Ionicons
                  name={isDownloaded || isPlayingOffline ? 'checkmark-circle' : 'cloud-outline'}
                  size={13}
                  color={isDownloaded || isPlayingOffline ? '#059669' : '#0284C7'}
                />
                <Text style={[styles.metaSub, { color: isDownloaded || isPlayingOffline ? '#059669' : '#0284C7' }]}>
                  {currentLesson.sizeMB} MB • {isDownloaded || isPlayingOffline ? t.offlineSaved : t.streamOnline}
                </Text>
              </View>

              {audioError && (
                <TouchableOpacity
                  style={styles.errorBox}
                  onPress={() => playLesson(currentLesson, positionSec)}
                >
                  <Text style={styles.errorText}>{audioError}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={[styles.quickRow, isRTL && styles.rtlRow]}>
              <TouchableOpacity
                style={[styles.kitabBtn, { backgroundColor: palette.primary }]}
                onPress={openKitabWhileListening}
              >
                <Ionicons name="book" size={16} color="#FFFFFF" />
                <Text style={styles.kitabBtnText} numberOfLines={1}>{t.readKitabWhileListening}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.completeBtn,
                  isDark && styles.cardDark,
                  isDone && { backgroundColor: '#DCFCE7', borderColor: '#10B981' },
                ]}
                onPress={() => toggleLessonComplete(currentLesson.id)}
              >
                <Ionicons
                  name={isDone ? 'checkmark-circle' : 'checkmark-circle-outline'}
                  size={18}
                  color={isDone ? '#059669' : '#64748B'}
                />
                <Text
                  style={[styles.completeText, isDark && !isDone && styles.textLight, isDone && { color: '#059669' }]}
                  numberOfLines={1}
                >
                  {isDone ? t.completedBadge : t.markComplete}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.downloadActionBtn,
                isDark && styles.cardDark,
                isDownloaded && { borderColor: '#10B981', backgroundColor: isDark ? '#064E3B' : '#ECFDF5' },
              ]}
              onPress={handleDownloadPress}
              activeOpacity={0.8}
            >
              <Ionicons
                name={dlPct !== undefined ? 'cloud-download' : isDownloaded ? 'cloud-done' : 'cloud-download-outline'}
                size={18}
                color={isDownloaded ? '#10B981' : palette.primary}
              />
              <Text style={[styles.downloadActionText, isDark && styles.textLight, isDownloaded && { color: '#10B981' }]}>
                {dlPct !== undefined
                  ? `${t.downloading} ${dlPct}%`
                  : isDownloaded
                    ? `${t.offlineSaved} (${t.deleteDownload})`
                    : `${t.downloadLesson} • ${currentLesson.sizeMB} MB`}
              </Text>
            </TouchableOpacity>

            {/* Interactive Tap + Drag Scrubber */}
            <View style={styles.scrubberWrap}>
              <View
                ref={trackAreaRef}
                collapsable={false}
                style={styles.trackTouchArea}
                onLayout={measureTrackBounds}
                onStartShouldSetResponder={() => true}
                onStartShouldSetResponderCapture={() => true}
                onMoveShouldSetResponder={() => true}
                onMoveShouldSetResponderCapture={() => true}
                onResponderTerminationRequest={() => false}
                onResponderGrant={handleScrubGrant}
                onResponderMove={handleScrubMove}
                onResponderRelease={handleScrubRelease}
                onResponderTerminate={handleScrubTerminate}
              >
                <View pointerEvents="none" style={[styles.track, isDark && styles.trackDark]}>
                  <View
                    pointerEvents="none"
                    style={[styles.trackFill, { width: `${progressPct}%`, backgroundColor: palette.primary }]}
                  />
                  <View
                    pointerEvents="none"
                    style={[
                      styles.thumb,
                      dragSec !== null && styles.thumbActive,
                      { left: `${Math.max(0, Math.min(95, progressPct))}%`, backgroundColor: palette.accent },
                    ]}
                  />
                </View>
              </View>
              <View style={styles.timeRow}>
                <Text
                  style={[
                    styles.timeText,
                    isDark && styles.textMutedDark,
                    dragSec !== null && { color: palette.primary, fontWeight: '900' },
                  ]}
                >
                  {formatTime(displaySec)}
                </Text>
                <Text style={[styles.timeText, isDark && styles.textMutedDark]}>{formatTime(durationSec)}</Text>
              </View>
            </View>

            {/* Main Transport Controls */}
            <View style={[styles.controlsRow, isRTL && styles.rtlRow]}>
              <TouchableOpacity style={styles.sideBtn} onPress={() => toggleFavorite(currentLesson.id)} hitSlop={6}>
                <Ionicons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={23}
                  color={isFav ? '#EF4444' : isDark ? '#94A3B8' : '#64748B'}
                />
              </TouchableOpacity>

              <TouchableOpacity style={styles.sideBtn} onPress={playPreviousLesson} hitSlop={6}>
                <Ionicons name="play-skip-back" size={23} color={isDark ? '#F8FAFC' : '#0F172A'} />
              </TouchableOpacity>

              <TouchableOpacity style={styles.skipBtn} onPress={() => skipBy(-15)} hitSlop={10}>
                <Ionicons name="play-back-outline" size={21} color={isDark ? '#F8FAFC' : '#0F172A'} />
                <Text style={[styles.skipLabel, isDark && styles.textMutedDark]}>-15s</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.playBtn, { backgroundColor: palette.primary }]}
                onPress={togglePlayPause}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color="#FFFFFF" />
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.skipBtn} onPress={() => skipBy(15)} hitSlop={10}>
                <Ionicons name="play-forward-outline" size={21} color={isDark ? '#F8FAFC' : '#0F172A'} />
                <Text style={[styles.skipLabel, isDark && styles.textMutedDark]}>+15s</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.sideBtn} onPress={playNextLesson} hitSlop={6}>
                <Ionicons name="play-skip-forward" size={23} color={isDark ? '#F8FAFC' : '#0F172A'} />
              </TouchableOpacity>

              <TouchableOpacity style={styles.sideBtn} onPress={handleShare} disabled={isSharing} hitSlop={6}>
                <Ionicons name="share-outline" size={22} color={isDark ? '#94A3B8' : '#64748B'} />
              </TouchableOpacity>
            </View>

            <View style={[styles.utilityRow, isRTL && styles.rtlRow]}>
              <TouchableOpacity
                style={[styles.utilityCard, isDark && styles.cardDark]}
                onPress={() => {
                  setShowSpeedPicker((v) => !v);
                  setShowSleepPicker(false);
                }}
              >
                <Ionicons name="speedometer-outline" size={18} color={palette.primary} />
                <Text style={[styles.utilityLabel, isDark && styles.textLight]}>
                  {t.speed}: {speed}x
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.utilityCard, isDark && styles.cardDark]}
                onPress={() => {
                  setShowSleepPicker((v) => !v);
                  setShowSpeedPicker(false);
                }}
              >
                <Ionicons name="moon-outline" size={18} color={palette.primary} />
                <Text style={[styles.utilityLabel, isDark && styles.textLight]}>
                  {t.sleepTimer}:{' '}
                  {sleepTimerMode === 'end'
                    ? t.endOfLesson
                    : sleepTimerMode
                      ? `${sleepTimerMode}m`
                      : t.off}
                </Text>
              </TouchableOpacity>
            </View>

            {showSpeedPicker && (
              <View style={[styles.pickerWrap, isDark && styles.cardDark]}>
                {speeds.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.chip, speed === s && { backgroundColor: palette.primary }]}
                    onPress={() => {
                      changeSpeed(s);
                      setShowSpeedPicker(false);
                    }}
                  >
                    <Text style={[styles.chipText, speed === s && { color: '#FFFFFF' }]}>{s}x</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {showSleepPicker && (
              <View style={[styles.pickerWrap, isDark && styles.cardDark]}>
                {sleepOptions.map((opt) => {
                  const active = sleepTimerMode === opt.key;
                  return (
                    <TouchableOpacity
                      key={String(opt.key)}
                      style={[styles.chip, active && { backgroundColor: palette.primary }]}
                      onPress={() => {
                        setSleepTimerMode(opt.key);
                        setShowSleepPicker(false);
                      }}
                    >
                      <Text style={[styles.chipText, active && { color: '#FFFFFF' }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View style={[styles.autoPlayRow, isDark && styles.cardDark, isRTL && styles.rtlRow]}>
              <Text style={[styles.autoPlayText, isDark && styles.textLight]}>{t.autoPlayNext}</Text>
              <Switch
                value={autoPlayNext}
                onValueChange={setAutoPlayNext}
                trackColor={{ false: '#CBD5E1', true: palette.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {nextLesson && (
              <TouchableOpacity
                style={[styles.upNextCard, isDark && styles.cardDark, isRTL && styles.rtlRow]}
                onPress={() => playLesson(nextLesson, 0)}
                activeOpacity={0.8}
              >
                <View style={[styles.upNextBadge, { backgroundColor: palette.primarySoft }]}>
                  <Text style={[styles.upNextBadgeText, { color: palette.primaryDark }]}>{nextLesson.partLabel}</Text>
                </View>
                <View style={[styles.upNextBody, isRTL && { alignItems: 'flex-end' }]}>
                  <Text style={[styles.upNextLabel, isDark && styles.textMutedDark]}>{t.upNext}</Text>
                  <Text style={[styles.upNextTitle, isDark && styles.textLight]} numberOfLines={1}>
                    {language === 'ar' ? nextLesson.title_ar : language === 'en' ? nextLesson.title_en : nextLesson.title_am}
                  </Text>
                </View>
                <Ionicons name="play-circle" size={24} color={palette.primary} />
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F8FAFC' },
  rootDark: { backgroundColor: '#0F172A' },
  header: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rtlRow: { flexDirection: 'row-reverse' },
  headerBtn: { padding: 6 },
  headerTitle: { fontSize: 14.5, fontWeight: '800', color: '#0F172A' },
  textLight: { color: '#F8FAFC' },
  textMutedDark: { color: '#94A3B8' },
  scroll: { paddingBottom: 32 },
  innerWrap: { width: '100%', maxWidth: 580, alignSelf: 'center', alignItems: 'center' },
  coverWrap: { marginTop: 4, marginBottom: 12 },
  infoBlock: { width: '100%', alignItems: 'center', gap: 5 },
  lessonTitle: { fontSize: 18, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  ustazText: { fontSize: 13.5, fontWeight: '700', textAlign: 'center' },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 2,
  },
  statusOffline: { backgroundColor: 'rgba(16, 185, 129, 0.12)' },
  statusOnline: { backgroundColor: 'rgba(14, 165, 233, 0.12)' },
  metaSub: { fontSize: 11.5, fontWeight: '700' },
  errorBox: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: '#FEE2E2' },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  quickRow: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 12 },
  kitabBtn: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  kitabBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  completeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  completeText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  downloadActionBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  downloadActionText: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  scrubberWrap: { width: '100%', marginTop: 12 },
  trackTouchArea: { height: 44, justifyContent: 'center' },
  track: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#CBD5E1',
    justifyContent: 'center',
  },
  trackDark: { backgroundColor: '#334155' },
  trackFill: { height: '100%', borderRadius: 4 },
  thumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    top: -6,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    elevation: 3,
  },
  thumbActive: {
    width: 24,
    height: 24,
    borderRadius: 12,
    top: -8,
  },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  timeText: { fontSize: 12.5, fontWeight: '700', color: '#64748B' },
  controlsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  sideBtn: { padding: 8 },
  skipBtn: { minWidth: 46, minHeight: 44, alignItems: 'center', justifyContent: 'center', padding: 6 },
  skipLabel: { fontSize: 10, fontWeight: '800', color: '#475569' },
  playBtn: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  utilityRow: { width: '100%', flexDirection: 'row', gap: 10, marginTop: 16 },
  utilityCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  utilityLabel: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  pickerWrap: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: '#F1F5F9' },
  chipText: { fontSize: 12.5, fontWeight: '700', color: '#334155' },
  autoPlayRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  autoPlayText: { fontSize: 13.5, fontWeight: '700', color: '#0F172A' },
  upNextCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  upNextBadge: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  upNextBadgeText: { fontSize: 12, fontWeight: '900' },
  upNextBody: { flex: 1 },
  upNextLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  upNextTitle: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
});
