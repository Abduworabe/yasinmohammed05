import { useWindowDimensions } from 'react-native';

export function useResponsive(maxContainerWidth = 760) {
  const { width, height } = useWindowDimensions();
  const isSmallPhone = width < 360;
  const isTablet = width >= 640;
  const isLandscape = width > height;
  const horizontalPadding = isSmallPhone ? 12 : isTablet ? 24 : 16;
  const contentWidth = Math.min(width, maxContainerWidth);

  return {
    width,
    height,
    isSmallPhone,
    isTablet,
    isLandscape,
    horizontalPadding,
    contentWidth,
  };
}

export function getFontMultiplier(fontSizeMode) {
  if (fontSizeMode === 'compact') return 0.92;
  if (fontSizeMode === 'large') return 1.12;
  return 1.0;
}
