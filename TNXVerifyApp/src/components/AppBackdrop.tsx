import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { resolveTheme, useThemeMode } from '../styles/theme';

type AppBackdropProps = {
  variant?: 'auth' | 'dashboard' | 'form';
};

export default function AppBackdrop({ variant = 'dashboard' }: AppBackdropProps) {
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);
  const isDark = theme.mode === 'dark';

  const tint = isDark ? 'dark' : 'light';
  const blurIntensity = isDark ? 60 : 92;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={
          isDark
            ? ['#06101f', '#0b1728', '#12233d']
            : ['#eef6ff', '#f8fbff', '#ffffff']
        }
        locations={[0, 0.56, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.orb, variant === 'auth' ? styles.authOrbA : styles.dashboardOrbA, isDark && styles.darkOrbA]} />
      <View style={[styles.orb, variant === 'auth' ? styles.authOrbB : styles.dashboardOrbB, isDark && styles.darkOrbB]} />
      <View style={[styles.orb, variant === 'form' ? styles.formOrbC : styles.dashboardOrbC, isDark && styles.darkOrbC]} />
      <BlurView intensity={blurIntensity} tint={tint} style={styles.blurWash} />
      <View style={[styles.vignette, isDark ? styles.vignetteDark : styles.vignetteLight]} />
    </View>
  );
}

const styles = StyleSheet.create({
  blurWash: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.7,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
  },
  vignetteLight: {
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  vignetteDark: {
    backgroundColor: 'rgba(0,0,0,0.24)',
  },
  orb: {
    position: 'absolute',
    borderRadius: 9999,
  },
  authOrbA: {
    top: -90,
    left: -70,
    width: 280,
    height: 280,
    backgroundColor: 'rgba(11,59,143,0.92)',
  },
  authOrbB: {
    bottom: -120,
    right: -90,
    width: 300,
    height: 300,
    backgroundColor: 'rgba(29,116,216,0.78)',
  },
  dashboardOrbA: {
    top: -120,
    right: -100,
    width: 360,
    height: 360,
    backgroundColor: 'rgba(11,59,143,0.92)',
  },
  dashboardOrbB: {
    bottom: -140,
    left: -100,
    width: 340,
    height: 340,
    backgroundColor: 'rgba(29,116,216,0.78)',
  },
  dashboardOrbC: {
    top: '40%',
    left: '40%',
    width: 220,
    height: 220,
    backgroundColor: 'rgba(15,155,191,0.36)',
  },
  formOrbC: {
    top: '38%',
    right: '-8%',
    width: 200,
    height: 200,
    backgroundColor: 'rgba(15,155,191,0.30)',
  },
  darkOrbA: {
    backgroundColor: 'rgba(11,59,143,0.96)',
  },
  darkOrbB: {
    backgroundColor: 'rgba(29,116,216,0.84)',
  },
  darkOrbC: {
    backgroundColor: 'rgba(15,155,191,0.46)',
  },
});
