import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Dimensions,
  FlatList,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LottieView from 'lottie-react-native';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';
import { resolveTheme, useThemeMode } from '../../styles/theme';
import { markOnboardingComplete } from '../../utils/session';

type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  OTP: { email: string };
  MainTabs: undefined;
  Onboarding: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const { width } = Dimensions.get('window');

const slides = [
  {
    title: 'Instant Airtime & Data',
    description: 'Top up any network in seconds with a polished checkout flow.',
    lottie: require('../../lottie/fast_card.json'),
  },
  {
    title: 'Pay Bills with Ease',
    description: 'Settle electricity, cable TV, and utility bills from one clean hub.',
    lottie: require('../../lottie/secure.json'),
  },
  {
    title: 'Get Virtual Numbers',
    description: 'Purchase virtual numbers for OTPs and international reach instantly.',
    lottie: require('../../lottie/otp.json'),
  },
  {
    title: 'Secure Payments',
    description: 'Save cards and complete payments with a premium glass interface.',
    lottie: require('../../lottie/creditcard.json'),
  },
];

const OnboardingScreen: React.FC = () => {
  const [activeSlide, setActiveSlide] = useState(0);
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<typeof slides[number]> | null>(null);
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);
  const styles = createStyles(theme);

  const handleMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const slideIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    setActiveSlide(slideIndex);
  };

  const handleNext = () => {
    if (activeSlide === slides.length - 1) {
      void markOnboardingComplete().finally(() => navigation.replace('Login'));
      return;
    }
    const nextIndex = Math.min(activeSlide + 1, slides.length - 1);
    flatListRef.current?.scrollToOffset({ offset: nextIndex * width, animated: true });
    setActiveSlide(nextIndex);
  };

  const handleSkip = () => {
    void markOnboardingComplete().finally(() => navigation.replace('Login'));
  };

  const renderSlide = ({ item }: { item: typeof slides[number] }) => (
    <View style={[styles.slidePage, { width }]}>
      <View style={styles.illustrationShell}>
        <View style={styles.illustrationBackdrop} />
        <View style={styles.illustrationCard}>
          <LottieView source={item.lottie} autoPlay loop style={styles.animation} />
        </View>
      </View>
      <Text style={styles.slideTitle}>{item.title}</Text>
      <Text style={styles.slideDescription}>{item.description}</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
      <AppBackdrop variant="auth" />
      <View style={styles.header}>
        <BrandLogo size={160} style={styles.brandLogo} />
        <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
          <Text style={styles.skipText}>Skip</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mainContent}>
        <FlatList
          ref={(ref) => {
            flatListRef.current = ref;
          }}
          data={slides}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, index) => index.toString()}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          scrollEventThrottle={16}
          renderItem={renderSlide}
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.dotsRow}>
          {slides.map((_, index) => (
            <View key={index} style={[styles.dot, index === activeSlide && styles.dotActive]} />
          ))}
        </View>
        <TouchableOpacity onPress={handleNext} style={styles.nextButton}>
          <Text style={styles.nextText}>{activeSlide === slides.length - 1 ? 'Get Started' : 'Next'}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const createStyles = (theme: ReturnType<typeof resolveTheme>) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      // paddingVertical: 12,
    },
    brandLogo: {
      width: 210,
      height: 108,
    },
    skipButton: {
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    skipText: {
      color: theme.colors.tnxMuted,
      fontSize: 15,
      fontFamily: 'Inter_600SemiBold',
    },
    mainContent: {
      flex: 1,
      justifyContent: 'center',
    },
    slidePage: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 22,
    },
    illustrationShell: {
      width: '100%',
      maxWidth: 320,
      aspectRatio: 1,
      marginBottom: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    illustrationBackdrop: {
      position: 'absolute',
      width: '100%',
      height: '100%',
      borderRadius: 9999,
      backgroundColor: theme.mode === 'dark' ? 'rgba(168,85,247,0.10)' : 'rgba(109,40,217,0.06)',
    },
    illustrationCard: {
      width: '100%',
      height: '100%',
      borderRadius: 30,
      backgroundColor: theme.colors.tnxCard,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      overflow: 'hidden',
    },
    animation: {
      width: '100%',
      height: '100%',
    },
    slideTitle: {
      color: theme.colors.primary,
      fontSize: 30,
      textAlign: 'center',
      fontFamily: theme.typography.heading.fontFamily as string,
      marginBottom: 10,
    },
    slideDescription: {
      color: theme.colors.tnxMuted,
      fontSize: 15,
      lineHeight: 24,
      textAlign: 'center',
      maxWidth: 320,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 18,
    },
    dotsRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 14,
      gap: 8,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.outlineVariant,
    },
    dotActive: {
      width: 28,
      backgroundColor: theme.colors.secondary,
    },
    nextButton: {
      borderRadius: 18,
      paddingVertical: 16,
      alignItems: 'center',
      backgroundColor: theme.colors.primary,
    },
    nextText: {
      color: theme.colors.onPrimary,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
  });

export default OnboardingScreen;
