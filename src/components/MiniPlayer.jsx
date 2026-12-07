import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useAudioPlayer } from '../context/AudioPlayerContext';
import { formatTime } from '../utils/formatTime';

export const MiniPlayer = () => {
  const { language, theme, palette, isRTL, t } = useApp();
  const {
    currentLesson,
    isPlaying,
    isLoading,
    isPlayingOffline,
    positionSec,
    durationSec,
    togglePlayPause,
    playNextLesson,
    setIsFullPlayerVisible,
  } = useAudioPlayer();

  if (!currentLesson) return null;

  const isDark = theme === 'dark';
  const title =
    language === 'ar' ? currentLesson.title_ar : language === 'en' ? currentLesson.title_en : currentLesson.title_am;
  const pct = durationSec > 0 ? Math.min(100, (positionSec / durationSec) * 100) : 0;

  return (
    <TouchableOpacity
      style={[styles.wrap, isDark && styles.wrapDark]}
      activeOpacity={0.9}
      onPress={() => setIsFullPlayerVisible(true)}
    >
      <View style={[styles.progressBg, isDark && { backgroundColor: '#334155' }]}>
        <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: palette.primary }]} />
      </View>

      <View style={[styles.row, isRTL && styles.rtlRow]}>
        <View style={[styles.badge, { backgroundColor: palette.primary }]}>
          <Text style={styles.badgeText}>{currentLesson.partLabel}</Text>
        </View>

        <View style={[styles.info, isRTL && { alignItems: 'flex-end' }]}>
          <Text style={[styles.title, isDark && styles.textLight]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={[styles.time, isDark && styles.timeDark]}>
            {formatTime(positionSec)} / {formatTime(durationSec)} •{' '}
            {isPlayingOffline ? t.offlineSaved : t.streamOnline}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.ctrlBtn, { backgroundColor: palette.primary }]}
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation();
            togglePlayPause();
          }}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color="#FFFFFF" />
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.nextBtn}
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation();
            playNextLesson();
          }}
        >
          <Ionicons name="play-skip-forward" size={18} color={isDark ? '#E2E8F0' : '#334155'} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  wrapDark: {
    backgroundColor: '#1E293B',
    borderTopColor: '#334155',
  },
  progressBg: { height: 3, backgroundColor: '#E2E8F0', width: '100%' },
  progressFill: { height: '100%' },
  row: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  rtlRow: { flexDirection: 'row-reverse' },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 12, fontWeight: '900', color: '#FFFFFF' },
  info: { flex: 1 },
  title: { fontSize: 13.5, fontWeight: '800', color: '#0F172A' },
  textLight: { color: '#F8FAFC' },
  time: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 1 },
  timeDark: { color: '#94A3B8' },
  ctrlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: { padding: 6 },
});
