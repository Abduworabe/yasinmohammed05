import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useResponsive } from '../utils/responsive';

export const WelcomeSplashModal = ({ palette }) => {
  const { course, language, hasSeenSplash, markSplashSeen } = useApp();
  const { isSmallPhone, height } = useResponsive();
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [scaleAnim] = useState(() => new Animated.Value(0.95));
  const [progressAnim] = useState(() => new Animated.Value(0));
  const dismissedRef = useRef(false);

  const visible = !hasSeenSplash;

  useEffect(() => {
    if (!visible) return;
    dismissedRef.current = false;
    fadeAnim.setValue(0);
    scaleAnim.setValue(0.95);
    progressAnim.setValue(0);

    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 45, useNativeDriver: true }),
      Animated.timing(progressAnim, { toValue: 1, duration: 5500, useNativeDriver: false }),
    ]).start();

    const timer = setTimeout(() => {
      if (dismissedRef.current) return;
      dismissedRef.current = true;
      Animated.timing(fadeAnim, { toValue: 0, duration: 350, useNativeDriver: true }).start(() => {
        markSplashSeen();
      });
    }, 5500);

    return () => clearTimeout(timer);
  }, [visible, fadeAnim, scaleAnim, progressAnim, markSplashSeen]);

  if (!visible) return null;

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const title = language === 'ar' ? course.title_ar : language === 'en' ? course.title_en : course.title_am;
  const ustaz = language === 'ar' ? course.ustaz_ar : language === 'en' ? course.ustaz_en : course.ustaz_am;
  const coverSize = Math.min(156, Math.max(108, Math.round(height * 0.19)));

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={markSplashSeen}>
      <SafeAreaView style={[styles.root, { backgroundColor: palette.splashBg }]} edges={['top', 'left', 'right', 'bottom']}>
        <ScrollView contentContainerStyle={styles.scrollCenter} showsVerticalScrollIndicator={false}>
          <Animated.View style={[styles.inner, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
            <View style={[styles.bismillahPill, { borderColor: palette.accent }]}>
              <Text style={[styles.bismillahText, isSmallPhone && { fontSize: 15 }]}>
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </Text>
            </View>

            <Image
              source={course.coverImage}
              style={{ width: coverSize, height: coverSize, borderRadius: 22, borderWidth: 2, borderColor: palette.accent }}
              resizeMode="cover"
            />

            <Text style={[styles.salamAr, isSmallPhone && { fontSize: 14 }]}>
              السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
            </Text>
            <Text style={[styles.title, isSmallPhone && { fontSize: 17 }]}>{title}</Text>
            <Text style={[styles.ustaz, { color: palette.accent }]}>{ustaz}</Text>

            <View style={styles.quoteCard}>
              <Ionicons name="sparkles" size={15} color="#FDE68A" />
              <Text style={styles.quoteAr}>
                «إِنَّ هَٰذَا الْعِلْمَ دِينٌ فَانْظُرُوا عَمَّنْ تَأْخُذُونَ دِينَكُمْ»
              </Text>
              <Text style={styles.quoteSub}>
                {language === 'en'
                  ? '"Indeed this knowledge is religion, so look from whom you take your religion." — Ibn Sirin'
                  : language === 'ar'
                    ? '«إن هذا العلم دين فانظروا عمن تأخذون دينكم» — ابن سيرين'
                    : '«ይህ ዕውቀት ዲን ነው፤ ዲናችሁን ከማን እንደምትወስዱ ተመልከቱ።» — ኢብኑ ሲሪን'}
              </Text>
            </View>

            <View style={styles.progressSection}>
              <View style={styles.progressTrack}>
                <Animated.View style={[styles.progressFill, { width: progressWidth, backgroundColor: palette.accent }]} />
              </View>
              <TouchableOpacity
                style={[styles.enterBtn, { backgroundColor: palette.primary }]}
                activeOpacity={0.85}
                onPress={() => {
                  dismissedRef.current = true;
                  markSplashSeen();
                }}
              >
                <Text style={styles.enterText}>
                  {language === 'ar' ? 'ابدأ التعلم الآن' : language === 'en' ? 'Start Learning →' : 'ወደ ትምህርቱ ግባ →'}
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollCenter: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
  inner: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    gap: 11,
  },
  bismillahPill: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
  },
  bismillahText: { fontSize: 17, fontWeight: '700', color: '#FDE68A', textAlign: 'center' },
  salamAr: { fontSize: 16, fontWeight: '800', color: '#FDE68A', textAlign: 'center' },
  title: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', textAlign: 'center' },
  ustaz: { fontSize: 13.5, fontWeight: '700', textAlign: 'center' },
  quoteCard: {
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  quoteAr: { fontSize: 14.5, fontWeight: '700', color: '#FFFFFF', textAlign: 'center', lineHeight: 22 },
  quoteSub: { fontSize: 12, color: '#E2E8F0', textAlign: 'center', lineHeight: 18 },
  progressSection: { width: '100%', marginTop: 8, gap: 12, alignItems: 'center' },
  progressTrack: { width: '72%', height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2 },
  enterBtn: { paddingHorizontal: 28, paddingVertical: 12, borderRadius: 14 },
  enterText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
});
