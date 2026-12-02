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
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import ApiService from '../../services/ApiService';
import AppBackdrop from '../../components/AppBackdrop';
import { resolveTheme, useThemeMode } from '../../styles/theme';

type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  OTP: { email: string };
  MainTabs: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const RegisterScreen: React.FC = () => {
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigation = useNavigation<NavigationProp>();
  const { width } = useWindowDimensions();
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);
  const styles = createStyles(theme);
  const isCompact = width <= 360;

  const handleRegister = async () => {
    if (!name || !phoneNumber.trim() || !email || !password || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return;
    }

    setLoading(true);
    try {
      const response = await ApiService.register(name, email, password, phoneNumber.trim());
      if (response.success) {
        Alert.alert('Registration Successful', 'Please check your email for OTP verification', [
          { text: 'OK', onPress: () => navigation.navigate('OTP', { email }) },
        ]);
      } else {
        Alert.alert('Registration Failed', response.message);
      }
    } catch (error) {
      console.error('Registration error:', error);
      const message = error instanceof Error ? error.message : 'Please try again.';
      Alert.alert('Registration issue', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="auth" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <View style={styles.hero}>
              <Text style={[styles.title, isCompact && styles.titleCompact]}>Create account</Text>
              <Text style={styles.subtitle}>Set up your PaySwift profile in a few steps.</Text>
            </View>

            <View style={styles.card}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Name</Text>
                <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter name" placeholderTextColor={theme.colors.onSurfaceVariant} autoCapitalize="words" autoCorrect={false} />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Phone Number</Text>
                <TextInput style={styles.input} value={phoneNumber} onChangeText={setPhoneNumber} placeholder="Enter phone number" placeholderTextColor={theme.colors.onSurfaceVariant} keyboardType="phone-pad" autoCapitalize="none" autoCorrect={false} />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Email Address</Text>
                <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Enter email" placeholderTextColor={theme.colors.onSurfaceVariant} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Password</Text>
                <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Create password" placeholderTextColor={theme.colors.onSurfaceVariant} secureTextEntry autoCapitalize="none" autoCorrect={false} />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Confirm Password</Text>
                <TextInput style={styles.input} value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Confirm password" placeholderTextColor={theme.colors.onSurfaceVariant} secureTextEntry autoCapitalize="none" autoCorrect={false} />
              </View>
              <TouchableOpacity style={[styles.primaryButton, loading && styles.buttonDisabled]} onPress={handleRegister} disabled={loading}>
                {loading ? <ActivityIndicator color={theme.colors.onPrimary} /> : <Text style={styles.primaryButtonText}>Sign Up</Text>}
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.footerLink}>
              <Text style={styles.footerText}>
                Already have an account? <Text style={styles.footerLinkText}>Sign in</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
    scrollContent: {
      flexGrow: 1,
    },
    content: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
      paddingVertical: 24,
    },
    hero: {
      alignItems: 'center',
      marginBottom: 20,
    },
    title: {
      color: theme.colors.primary,
      fontSize: 30,
      fontFamily: theme.typography.heading.fontFamily as string,
      textAlign: 'center',
    },
    titleCompact: {
      fontSize: 26,
    },
    subtitle: {
      marginTop: 10,
      color: theme.colors.tnxMuted,
      fontSize: 14,
      textAlign: 'center',
      maxWidth: 280,
      lineHeight: 22,
    },
    card: {
      borderRadius: 28,
      padding: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
    },
    inputGroup: {
      marginBottom: 14,
    },
    label: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 14,
      fontFamily: 'Inter_600SemiBold',
      marginBottom: 8,
    },
    input: {
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontSize: 15,
      color: theme.colors.onBackground,
      backgroundColor: theme.colors.surfaceContainerLowest,
      fontFamily: 'Inter_500Medium',
    },
    primaryButton: {
      marginTop: 6,
      borderRadius: 18,
      paddingVertical: 16,
      alignItems: 'center',
      backgroundColor: theme.colors.primary,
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
    },
    footerLinkText: {
      color: theme.colors.secondary,
      fontFamily: 'Inter_700Bold',
    },
  });

export default RegisterScreen;
