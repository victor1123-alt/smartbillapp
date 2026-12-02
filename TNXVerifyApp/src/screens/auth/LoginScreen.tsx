import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import ApiService from '../../services/ApiService';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';
import { resolveTheme, useThemeMode } from '../../styles/theme';
import { markOnboardingComplete, storeAuthSession } from '../../utils/session';

type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  OTP: { email: string };
  MainTabs: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const LoginScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigation = useNavigation<NavigationProp>();
  const { width } = useWindowDimensions();
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);
  const styles = createStyles(theme);
  const isCompact = width <= 360;

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await ApiService.login(email, password);
      if (response.success && response.token && response.user) {
        await storeAuthSession(response.token, response.user);
        await markOnboardingComplete();
        navigation.replace('MainTabs');
      } else {
        Alert.alert('Login Failed', response.message || 'Invalid credentials');
      }
    } catch (error) {
      console.error('Login error:', error);
      const message = error instanceof Error ? error.message : 'Please try again later.';
      Alert.alert('Could not sign in', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="auth" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <View style={styles.content}>
          <View style={styles.hero}>
            <BrandLogo size={240} style={styles.brandLogo} />
            <Text style={[styles.title, isCompact && styles.titleCompact]}>Sign in</Text>
            <Text style={styles.subtitle}>Access your balance, services, and payment history.</Text>
          </View>

          <BlurView intensity={theme.mode === 'dark' ? 48 : 90} tint={theme.mode === 'dark' ? 'dark' : 'light'} style={styles.card}>
            <View style={styles.cardInner}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address</Text>
                <View style={styles.inputShell}>
                  <FontAwesome name="envelope-o" size={16} color={theme.colors.onSurfaceVariant} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="name@example.com"
                    placeholderTextColor={theme.colors.onSurfaceVariant}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.inputShell}>
                  <FontAwesome name="lock" size={16} color={theme.colors.onSurfaceVariant} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={theme.colors.onSurfaceVariant}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => setShowPassword((value) => !value)} style={styles.eyeButton}>
                    <FontAwesome name={showPassword ? 'eye' : 'eye-slash'} size={16} color={theme.colors.onSurfaceVariant} />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity style={[styles.primaryButton, loading && styles.buttonDisabled]} onPress={handleLogin} disabled={loading}>
                {loading ? <ActivityIndicator color={theme.colors.onPrimary} /> : <Text style={styles.primaryButtonText}>Sign In</Text>}
              </TouchableOpacity>
            </View>
          </BlurView>

          <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.footerLink}>
            <Text style={styles.footerText}>
              Don't have an account? <Text style={styles.footerLinkText}>Sign up</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (theme: ReturnType<typeof resolveTheme>) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    keyboardView: {
      flex: 1,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
      paddingVertical: 24,
    },
    hero: {
      alignItems: 'center',
      marginBottom: 22,
    },
    brandLogo: {
      width: 410,
      height: 108,
      // marginBottom: 1,
    },
    title: {
      fontSize: 30,
      fontFamily: theme.typography.heading.fontFamily as string,
      color: theme.colors.primary,
    },
    titleCompact: {
      fontSize: 26,
    },
    subtitle: {
      marginTop: 10,
      fontSize: 14,
      lineHeight: 22,
      color: theme.colors.tnxMuted,
      textAlign: 'center',
      maxWidth: 280,
    },
    card: {
      borderRadius: 28,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
      shadowColor: '#000',
      shadowOpacity: theme.mode === 'dark' ? 0.22 : 0.08,
      shadowRadius: 30,
      shadowOffset: { width: 0, height: 18 },
      elevation: 8,
      overflow: 'hidden',
    },
    cardInner: {
      padding: 18,
    },
    inputGroup: {
      marginBottom: 16,
    },
    label: {
      fontSize: 14,
      color: theme.colors.onSurfaceVariant,
      fontFamily: 'Inter_600SemiBold',
      marginBottom: 8,
    },
    inputShell: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      borderRadius: 18,
      backgroundColor: theme.colors.surfaceContainerLowest,
      paddingHorizontal: 14,
    },
    inputIcon: {
      marginRight: 10,
    },
    input: {
      flex: 1,
      paddingVertical: 14,
      color: theme.colors.onBackground,
      fontSize: 15,
      fontFamily: 'Inter_500Medium',
    },
    eyeButton: {
      paddingVertical: 10,
      paddingLeft: 10,
    },
    primaryButton: {
      marginTop: 8,
      borderRadius: 18,
      paddingVertical: 16,
      alignItems: 'center',
      backgroundColor: theme.colors.primary,
      shadowColor: theme.colors.primary,
      shadowOpacity: 0.22,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 10 },
      elevation: 5,
    },
    buttonDisabled: {
      opacity: 0.7,
    },
    primaryButtonText: {
      color: theme.colors.onPrimary,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    footerLink: {
      alignSelf: 'center',
      marginTop: 18,
      padding: 8,
    },
    footerText: {
      color: theme.colors.tnxMuted,
      fontSize: 14,
      fontFamily: 'Inter_400Regular',
    },
    footerLinkText: {
      color: theme.colors.secondary,
      fontFamily: 'Inter_700Bold',
    },
  });

export default LoginScreen;
