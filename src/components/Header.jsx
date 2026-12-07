import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useResponsive } from '../utils/responsive';

export const Header = () => {
  const { course, palette, language, setLanguage, isRTL, theme, setTheme, t } = useApp();
  const { isSmallPhone, isTablet, horizontalPadding } = useResponsive();
  const isDark = theme === 'dark';

  const hijriLabel = useMemo(() => {
    const now = new Date();
    try {
      const locale = language === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-u-ca-islamic-umalqura';
      const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(now);
      if (fmt && fmt !== 'Invalid Date') return fmt;
    } catch {
      // fallback
    }
    return now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }, [language]);

  const cycleLanguage = () => {
    if (language === 'am') setLanguage('ar');
    else if (language === 'ar') setLanguage('en');
    else setLanguage('am');
  };

  const title =
    language === 'ar' ? course.shortTitle_ar : language === 'en' ? course.shortTitle_en : course.shortTitle_am;
  const thumbSize = isSmallPhone ? 34 : isTablet ? 42 : 38;

  return (
    <View style={[styles.outer, isDark && styles.outerDark]}>
      <View
        style={[
          styles.container,
          { paddingHorizontal: horizontalPadding },
          isRTL && styles.rtlRow,
        ]}
      >
        <View style={[styles.left, isRTL && styles.rtlRow]}>
          <Image
            source={course.coverImage}
            style={{ width: thumbSize, height: thumbSize, borderRadius: 10, borderWidth: 1.5, borderColor: palette.accent }}
          />
          <View style={[styles.titleCol, isRTL && { alignItems: 'flex-end' }]}>
            <Text style={[styles.title, isSmallPhone && { fontSize: 14 }, isDark && styles.textLight]} numberOfLines={1}>
              {title}
            </Text>
            <View style={[styles.metaRow, isRTL && styles.rtlRow]}>
              <View style={styles.offlinePill}>
                <View style={styles.offlineDot} />
                <Text style={styles.offlinePillText} numberOfLines={1}>
                  {isSmallPhone ? t.offlineShort : t.offlineReady}
                </Text>
              </View>
              <Text style={[styles.sub, isDark && styles.subDark]} numberOfLines={1}>
                {hijriLabel}
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.actions, isRTL && styles.rtlRow]}>
          <TouchableOpacity
            style={[styles.langBtn, { borderColor: palette.primary }, isDark && styles.btnDark]}
            onPress={cycleLanguage}
            activeOpacity={0.75}
            hitSlop={6}
          >
            <Text style={[styles.langText, { color: isDark ? '#F8FAFC' : palette.primary }]}>
              {language === 'am' ? 'አማ' : language === 'ar' ? 'عربي' : 'EN'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.iconBtn, isDark && styles.btnDark]}
            onPress={() => setTheme(isDark ? 'light' : 'dark')}
            activeOpacity={0.75}
            hitSlop={6}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={18}
              color={isDark ? '#FBBF24' : '#334155'}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  outerDark: {
    backgroundColor: '#0F172A',
    borderBottomColor: '#1E293B',
  },
  container: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 9,
    gap: 8,
  },
  rtlRow: { flexDirection: 'row-reverse' },
  left: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleCol: { flex: 1, justifyContent: 'center' },
  title: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  textLight: { color: '#F8FAFC' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    flexShrink: 1,
  },
  offlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  offlinePillText: { fontSize: 10, fontWeight: '800', color: '#059669' },
  sub: { fontSize: 11, fontWeight: '600', color: '#64748B' },
  subDark: { color: '#94A3B8' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.2,
    backgroundColor: '#F8FAFC',
  },
  btnDark: { backgroundColor: '#1E293B', borderColor: '#334155' },
  langText: { fontSize: 12, fontWeight: '800' },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
