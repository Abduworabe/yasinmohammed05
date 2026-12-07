import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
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
import {
  getBundledPdfMeta,
  openPdfExternally,
  renderKitabPage,
  sharePdfFile,
} from '../utils/pdfBridge';
import { useResponsive } from '../utils/responsive';

const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 45 };
const PAGE_MARGIN_BOTTOM = 12;

const PdfPageView = React.memo(function PdfPageView({
  pageNumber,
  zoom,
  readingMode,
  pageWidth,
  aspectRatio,
  palette,
}) {
  const targetWidth = Math.round(pageWidth * zoom);
  const targetHeight = Math.round(targetWidth / aspectRatio);
  const renderWidth = zoom > 1.25 ? 1400 : 1080;

  const renderKey = `${pageNumber}_${renderWidth}`;
  const [pageState, setPageState] = useState({ key: null, uri: null });

  useEffect(() => {
    let active = true;
    renderKitabPage(pageNumber, renderWidth)
      .then((res) => {
        if (!active) return;
        setPageState({ key: renderKey, uri: res?.uri || null });
      })
      .catch(() => {
        if (active) {
          setPageState({ key: renderKey, uri: null });
        }
      });
    return () => {
      active = false;
    };
  }, [pageNumber, renderKey, renderWidth]);

  const loading = pageState.key !== renderKey;
  const imageUri = pageState.key === renderKey ? pageState.uri : null;

  const frameStyle = [
    styles.pageFrame,
    { width: targetWidth, height: targetHeight },
    readingMode === 'night' && { backgroundColor: '#1E293B', borderColor: '#334155' },
  ];

  const content = (
    <View style={frameStyle}>
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={{ width: targetWidth, height: targetHeight, opacity: readingMode === 'night' ? 0.86 : 1 }}
          resizeMode="contain"
        />
      ) : (
        <View style={[styles.pagePlaceholder, { width: targetWidth, height: targetHeight }]}>
          {loading && <ActivityIndicator size="small" color={palette.primary} />}
          <Text style={styles.placeholderPageNum}>{pageNumber}</Text>
        </View>
      )}
      {readingMode === 'sepia' && <View pointerEvents="none" style={styles.sepiaOverlay} />}
      {readingMode === 'night' && <View pointerEvents="none" style={styles.nightOverlay} />}
      <View style={styles.pageBadge}>
        <Text style={styles.pageBadgeText}>{pageNumber}</Text>
      </View>
    </View>
  );

  if (zoom > 1.05) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        style={{ marginBottom: PAGE_MARGIN_BOTTOM }}
      >
        {content}
      </ScrollView>
    );
  }

  return <View style={{ marginBottom: PAGE_MARGIN_BOTTOM, alignItems: 'center' }}>{content}</View>;
});

export const KitabReaderScreen = () => {
  const {
    course,
    palette,
    language,
    theme,
    t,
    isRTL,
    lastPdfPage,
    setLastPdfPage,
    pdfReadingMode,
    setPdfReadingMode,
  } = useApp();

  const { width, isSmallPhone, isTablet } = useResponsive(760);
  const [zoom, setZoom] = useState(1.0);
  const [showPagePicker, setShowPagePicker] = useState(false);
  const [pageInput, setPageInput] = useState('');
  const [pdfMeta, setPdfMeta] = useState({
    localUri: null,
    pageCount: course.pdfPages || 600,
    width: 726,
    height: 996,
    nativeReady: Platform.OS === 'android',
    loaded: false,
  });

  const listRef = useRef(null);
  const initialJumpDoneRef = useRef(false);
  const isDark = theme === 'dark';
  const pageCount = pdfMeta.pageCount || course.pdfPages || 600;
  const aspectRatio = pdfMeta.width && pdfMeta.height ? pdfMeta.width / pdfMeta.height : 0.729;
  const basePageWidth = Math.max(260, Math.min(width - (isTablet ? 48 : 20), 720));
  const kitabTitle = language === 'ar' ? course.title_ar : language === 'en' ? course.title_en : course.title_am;

  useEffect(() => {
    let mounted = true;
    getBundledPdfMeta()
      .then((meta) => {
        if (!mounted) return;
        setPdfMeta({
          localUri: meta.localUri,
          pageCount: meta.pageCount || course.pdfPages || 600,
          width: meta.width || 726,
          height: meta.height || 996,
          nativeReady: Boolean(meta.nativeReady),
          loaded: true,
        });
      })
      .catch(() => {
        if (mounted) {
          setPdfMeta((prev) => ({ ...prev, nativeReady: false, loaded: true }));
        }
      });
    return () => {
      mounted = false;
    };
  }, [course.pdfPages]);

  const pageNumbers = useMemo(
    () => Array.from({ length: pageCount }, (_, idx) => idx + 1),
    [pageCount]
  );

  const rowItemHeight = useMemo(() => {
    const targetWidth = Math.round(basePageWidth * zoom);
    const targetHeight = Math.round(targetWidth / aspectRatio);
    return targetHeight + PAGE_MARGIN_BOTTOM;
  }, [aspectRatio, basePageWidth, zoom]);

  const getItemLayout = useCallback(
    (_data, index) => ({
      length: rowItemHeight,
      offset: rowItemHeight * index,
      index,
    }),
    [rowItemHeight]
  );

  const jumpToPage = useCallback(
    (pageOneBased, animated = true) => {
      const clamped = Math.max(1, Math.min(pageCount || 1, Math.round(pageOneBased)));
      setLastPdfPage(clamped);
      setShowPagePicker(false);
      setPageInput('');
      if (listRef.current && clamped - 1 < pageCount) {
        try {
          listRef.current.scrollToIndex({ index: clamped - 1, animated });
        } catch {
          // ignore if list not mounted yet
        }
      }
    },
    [pageCount, setLastPdfPage]
  );

  useEffect(() => {
    if (!pdfMeta.loaded || !pdfMeta.nativeReady || initialJumpDoneRef.current) return;
    initialJumpDoneRef.current = true;
    if (lastPdfPage > 1 && lastPdfPage <= pageCount) {
      const timer = setTimeout(() => {
        jumpToPage(lastPdfPage, false);
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [jumpToPage, lastPdfPage, pageCount, pdfMeta.loaded, pdfMeta.nativeReady]);

  const cycleZoom = () => {
    setZoom((prev) => (prev < 1.2 ? 1.4 : prev < 1.6 ? 1.8 : 1.0));
  };

  const cycleMode = () => {
    if (pdfReadingMode === 'paper') setPdfReadingMode('sepia');
    else if (pdfReadingMode === 'sepia') setPdfReadingMode('night');
    else setPdfReadingMode('paper');
  };

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }) => {
      if (viewableItems && viewableItems.length > 0 && viewableItems[0].index !== null) {
        setLastPdfPage(viewableItems[0].index + 1);
      }
    },
    [setLastPdfPage]
  );

  const handleJumpInputSubmit = () => {
    const parsed = parseInt(pageInput.trim(), 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      jumpToPage(parsed);
    }
  };

  const quickMilestones = useMemo(() => {
    const marks = [1, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, pageCount];
    return Array.from(new Set(marks.filter((m) => m >= 1 && m <= pageCount))).sort((a, b) => a - b);
  }, [pageCount]);

  const bgByMode =
    pdfReadingMode === 'night'
      ? '#0B1120'
      : pdfReadingMode === 'sepia'
        ? '#EDE0C8'
        : isDark
          ? '#0F172A'
          : '#E2E8F0';

  return (
    <View style={[styles.root, { backgroundColor: bgByMode }]}>
      {/* Reader Toolbar */}
      <View style={[styles.toolbarOuter, isDark && styles.toolbarDark]}>
        <View style={[styles.toolbar, isRTL && styles.rtlRow]}>
          <TouchableOpacity
            style={[styles.pagePill, { borderColor: palette.primary }]}
            onPress={() => setShowPagePicker(true)}
          >
            <Ionicons name="documents-outline" size={15} color={palette.primary} />
            <Text style={[styles.pagePillText, isDark && styles.textLight]}>
              {t.page} {lastPdfPage} {t.of} {pageCount}
            </Text>
          </TouchableOpacity>

          <View style={[styles.toolActions, isRTL && styles.rtlRow]}>
            {pdfMeta.nativeReady && (
              <>
                <TouchableOpacity style={[styles.toolBtn, isDark && styles.toolBtnDark]} onPress={cycleZoom}>
                  <Ionicons name="search-outline" size={15} color={palette.primary} />
                  <Text style={[styles.toolBtnText, isDark && styles.textLight]}>{zoom.toFixed(1)}x</Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.toolBtn, isDark && styles.toolBtnDark]} onPress={cycleMode}>
                  <Ionicons name="color-palette-outline" size={15} color={palette.primary} />
                  {!isSmallPhone && (
                    <Text style={[styles.toolBtnText, isDark && styles.textLight]}>
                      {pdfReadingMode === 'sepia' ? t.sepiaMode : pdfReadingMode === 'night' ? t.nightMode : t.paperMode}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity
              style={[styles.extBtn, { backgroundColor: palette.primary }]}
              onPress={() => openPdfExternally(kitabTitle)}
            >
              <Ionicons name="open-outline" size={15} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.toolBtn, isDark && styles.toolBtnDark]}
              onPress={() => sharePdfFile(kitabTitle)}
            >
              <Ionicons name="share-outline" size={15} color={palette.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {!pdfMeta.loaded ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={palette.primary} />
        </View>
      ) : pdfMeta.nativeReady ? (
        <>
          <FlatList
            ref={listRef}
            data={pageNumbers}
            keyExtractor={(item) => `pdf_page_${item}`}
            contentContainerStyle={styles.listPad}
            getItemLayout={getItemLayout}
            initialNumToRender={2}
            maxToRenderPerBatch={2}
            windowSize={3}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={VIEWABILITY_CONFIG}
            onScrollToIndexFailed={() => {}}
            renderItem={({ item }) => (
              <PdfPageView
                pageNumber={item}
                zoom={zoom}
                readingMode={pdfReadingMode}
                pageWidth={basePageWidth}
                aspectRatio={aspectRatio}
                palette={palette}
              />
            )}
          />

          {/* Quick Page Flipper Pill */}
          <View style={styles.stepperWrap} pointerEvents="box-none">
            <View style={[styles.stepperPill, isDark && styles.toolbarDark, isRTL && styles.rtlRow]}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => jumpToPage(lastPdfPage - 1)}
                disabled={lastPdfPage <= 1}
              >
                <Ionicons
                  name={isRTL ? 'chevron-forward' : 'chevron-back'}
                  size={18}
                  color={lastPdfPage <= 1 ? '#94A3B8' : palette.primary}
                />
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setShowPagePicker(true)} style={styles.stepperCenter}>
                <Text style={[styles.stepperText, isDark && styles.textLight]}>
                  {lastPdfPage} / {pageCount}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => jumpToPage(lastPdfPage + 1)}
                disabled={lastPdfPage >= pageCount}
              >
                <Ionicons
                  name={isRTL ? 'chevron-back' : 'chevron-forward'}
                  size={18}
                  color={lastPdfPage >= pageCount ? '#94A3B8' : palette.primary}
                />
              </TouchableOpacity>
            </View>
          </View>
        </>
      ) : Platform.OS === 'web' && pdfMeta.localUri ? (
        <View style={{ flex: 1 }}>
          <iframe
            src={pdfMeta.localUri}
            title={kitabTitle}
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        </View>
      ) : (
        <View style={styles.fallbackWrap}>
          <View style={[styles.fallbackCard, isDark && styles.toolbarDark]}>
            <Ionicons name="book" size={48} color={palette.primary} />
            <Text style={[styles.fallbackTitle, isDark && styles.textLight]}>{t.kitabWebFallbackTitle}</Text>
            <Text style={[styles.fallbackDesc, isDark && { color: '#94A3B8' }]}>{t.kitabWebFallbackDesc}</Text>
            <View style={styles.fallbackBtns}>
              <TouchableOpacity
                style={[styles.fallbackPrimaryBtn, { backgroundColor: palette.primary }]}
                onPress={() => openPdfExternally(kitabTitle)}
              >
                <Ionicons name="open-outline" size={18} color="#FFFFFF" />
                <Text style={styles.fallbackPrimaryText}>{t.externalPdf}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.fallbackSecondaryBtn, { borderColor: palette.primary }]}
                onPress={() => sharePdfFile(kitabTitle)}
              >
                <Ionicons name="share-outline" size={18} color={palette.primary} />
                <Text style={[styles.fallbackSecondaryText, { color: palette.primary }]}>{t.sharePdf}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <Modal
        visible={showPagePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPagePicker(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, isDark && styles.toolbarDark]}>
            <View style={[styles.modalHeader, isRTL && styles.rtlRow]}>
              <Text style={[styles.modalTitle, isDark && styles.textLight]}>{t.jumpToPage}</Text>
              <TouchableOpacity onPress={() => setShowPagePicker(false)}>
                <Ionicons name="close" size={22} color={isDark ? '#F8FAFC' : '#0F172A'} />
              </TouchableOpacity>
            </View>

            <View style={[styles.jumpInputRow, isRTL && styles.rtlRow]}>
              <TextInput
                style={[styles.jumpInput, isDark && styles.toolBtnDark, isDark && styles.textLight]}
                value={pageInput}
                onChangeText={setPageInput}
                keyboardType="number-pad"
                placeholder={t.pageInputPlaceholder}
                placeholderTextColor="#94A3B8"
                onSubmitEditing={handleJumpInputSubmit}
              />
              <TouchableOpacity
                style={[styles.jumpGoBtn, { backgroundColor: palette.primary }]}
                onPress={handleJumpInputSubmit}
              >
                <Text style={styles.jumpGoText}>{t.go}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.deltaRow}>
              {[-50, -10, 10, 50].map((delta) => (
                <TouchableOpacity
                  key={delta}
                  style={[styles.deltaBtn, isDark && styles.toolBtnDark]}
                  onPress={() => jumpToPage(lastPdfPage + delta)}
                >
                  <Text style={[styles.deltaText, { color: palette.primary }]}>
                    {delta > 0 ? `+${delta}` : String(delta)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView contentContainerStyle={styles.pageGrid}>
              {quickMilestones.map((p) => {
                const active = p === lastPdfPage;
                return (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.pageGridBtn,
                      isDark && styles.toolBtnDark,
                      active && { backgroundColor: palette.primary, borderColor: palette.primary },
                    ]}
                    onPress={() => jumpToPage(p)}
                  >
                    <Text style={[styles.pageGridText, isDark && styles.textLight, active && { color: '#FFFFFF' }]}>
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  toolbarOuter: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
  },
  toolbar: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  toolbarDark: { backgroundColor: '#1E293B', borderBottomColor: '#334155' },
  rtlRow: { flexDirection: 'row-reverse' },
  pagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.2,
  },
  pagePillText: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  toolActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
  },
  toolBtnDark: { backgroundColor: '#0F172A' },
  toolBtnText: { fontSize: 11.5, fontWeight: '700', color: '#0F172A' },
  extBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9 },
  centerState: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listPad: { paddingTop: 12, paddingBottom: 68, paddingHorizontal: 10 },
  pageFrame: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    elevation: 2,
  },
  pagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  placeholderPageNum: { fontSize: 16, fontWeight: '800', color: '#94A3B8' },
  sepiaOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(232, 207, 160, 0.28)',
  },
  nightOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.16)',
  },
  pageBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pageBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  stepperWrap: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  stepperBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  stepperCenter: { paddingHorizontal: 10, paddingVertical: 4 },
  stepperText: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  textLight: { color: '#F8FAFC' },
  fallbackWrap: { flex: 1, justifyContent: 'center', padding: 20 },
  fallbackCard: {
    maxWidth: 460,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  fallbackTitle: { fontSize: 16, fontWeight: '900', color: '#0F172A', textAlign: 'center' },
  fallbackDesc: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 20 },
  fallbackBtns: { flexDirection: 'row', gap: 10, marginTop: 6, width: '100%' },
  fallbackPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  fallbackPrimaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  fallbackSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.4,
  },
  fallbackSecondaryText: { fontSize: 13, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    maxHeight: '75%',
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  jumpInputRow: { flexDirection: 'row', gap: 8 },
  jumpInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  jumpGoBtn: {
    paddingHorizontal: 18,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jumpGoText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  deltaRow: { flexDirection: 'row', gap: 8 },
  deltaBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  deltaText: { fontSize: 12.5, fontWeight: '800' },
  pageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  pageGridBtn: {
    width: 54,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  pageGridText: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
});
