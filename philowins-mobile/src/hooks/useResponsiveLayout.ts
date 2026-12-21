import { useWindowDimensions } from 'react-native';

export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const isTablet = width >= 680;
  const isLargeTablet = width >= 980;
  const contentWidth = Math.min(width, 1200);
  const gridColumns = isLargeTablet ? 4 : isTablet ? 3 : 2;
  const bentoPerRow = isLargeTablet ? 4 : isTablet ? 2 : 1;

  return {
    width,
    height,
    isTablet,
    isLargeTablet,
    contentWidth,
    gridColumns,
    bentoPerRow,
  };
}
