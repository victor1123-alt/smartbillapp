import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Easing, useColorScheme } from 'react-native';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';
import { resolveTheme } from '../../styles/theme';
import ApiService from '../../services/ApiService';
import { getAuthToken, hasCompletedOnboarding } from '../../utils/session';

const SplashScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.86)).current;
  const scheme = useColorScheme();
  const theme = resolveTheme(scheme);
  const styles = createStyles(theme);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 450,
        easing: Easing.ease,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    let active = true;

    const timer = setTimeout(() => {
      (async () => {
        try {
          const onboardingComplete = await hasCompletedOnboarding();
          const token = await getAuthToken();

          if (token) {
            try {
              await ApiService.getUserData();
              if (active) navigation.replace('MainTabs');
              return;
            } catch {
              // Token is stale or the session was revoked.
            }
          }

          if (!active) return;
          navigation.replace(onboardingComplete ? 'Login' : 'Onboarding');
        } catch {
          if (active) navigation.replace('Login');
        }
      })();
    }, 1800);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [navigation, opacityAnim, scaleAnim]);

  return (
    <View style={styles.container}>
      <AppBackdrop variant="auth" />
      <View style={styles.content}>
        <Animated.View style={[styles.logoCard, { opacity: opacityAnim, transform: [{ scale: scaleAnim }] }]}>
          <BrandLogo size={240} style={styles.logo} />
        </Animated.View>
      </View>
    </View>
  );
};

const createStyles = (theme: ReturnType<typeof resolveTheme>) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      flex: 1,
      paddingHorizontal: 24,
      paddingTop: 36,
      paddingBottom: 28,
      justifyContent: 'center',
      alignItems: 'center',
    },
    logoCard: {
      width: 400,
      height: 250,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
      overflow: 'hidden',
    },
    logo: {
      width: '100%',
      height: '100%',
    },
  });

export default SplashScreen;
