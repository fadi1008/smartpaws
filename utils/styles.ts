import { StyleSheet, ViewStyle, TextStyle } from 'react-native';

// Common colors
export const colors = {
  white: '#ffffff',
  gray50: '#f9fafb',
  gray200: '#e5e7eb',
  gray300: '#d1d5db',
  gray500: '#6b7280',
  gray600: '#4b5563',
  gray700: '#374151',
  blue600: '#2563eb',
  blue100: '#dbeafe',
  purple100: '#f3e8ff',
  purple600: '#9333ea',
  purple700: '#7e22ce',
  red600: '#dc2626',
  yellow600: '#ca8a04',
  green600: '#16a34a',
};

// Common spacing
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
};

// Common styles
export const globalStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.gray50,
  } as ViewStyle,
  
  screenHeader: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  } as ViewStyle,
  
  screenTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.gray700,
  } as TextStyle,
  
  card: {
    backgroundColor: colors.white,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  } as ViewStyle,
  
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  } as ViewStyle,
  
  gap1: { gap: spacing.sm } as ViewStyle,
  gap2: { gap: spacing.md } as ViewStyle,
  
  textSmall: {
    fontSize: 12,
    color: colors.gray600,
  } as TextStyle,
  
  textBase: {
    fontSize: 14,
    color: colors.gray700,
  } as TextStyle,
  
  textLarge: {
    fontSize: 16,
    color: colors.gray700,
  } as TextStyle,
  
  fontBold: {
    fontWeight: 'bold',
  } as TextStyle,
  
  fontSemibold: {
    fontWeight: '600',
  } as TextStyle,
});

// Utility function to combine styles
export const combineStyles = (...styles: (ViewStyle | TextStyle | undefined)[]): ViewStyle | TextStyle => {
  return styles.filter((style) => style !== undefined).reduce((acc, style) => ({ ...acc, ...style }), {});
};
