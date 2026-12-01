import React from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { resolveTheme, useThemeMode } from '../styles/theme';

type BrandLogoProps = {
  size?: number;
  style?: StyleProp<ImageStyle>;
};

export default function BrandLogo({ size = 120, style }: BrandLogoProps) {
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);

  return (
    <Image
      source={require('../../assets/payswift-icon.png')}
      resizeMode="contain"
      style={[
        {
          width: size,
          height: size,
          tintColor: theme.colors.primary,
        },
        style,
      ]}
    />
  );
}
