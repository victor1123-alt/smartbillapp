import React from 'react';
import { StatusBar } from 'expo-status-bar';
import AppNavigator from './src/navigation/AppNavigator';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import * as Linking from 'expo-linking';
import NavigationService from './src/navigation/NavigationService';
import ApiService from './src/services/ApiService';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text } from 'react-native';
import { THEME_MODE_STORAGE_KEY, resolveTheme, setThemePreference, useThemeMode } from './src/styles/theme';

export default function App() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);

  React.useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(THEME_MODE_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark') {
          setThemePreference(stored);
        }
      } catch {
        // ignore storage failures and keep current mode
      }
    })();
  }, []);

  React.useEffect(() => {
    const NativeText = Text as any;
    const baseTextStyle = {
      fontFamily: 'Inter_500Medium',
      includeFontPadding: false,
      color: theme.colors.onSurface,
    };

    NativeText.defaultProps = {
      ...(NativeText.defaultProps ?? {}),
      style: baseTextStyle,
    };
  }, [theme.colors.onSurface]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top', 'left', 'right']}>
        <AppNavigator />
        {/* Deep link listener to handle payment callback redirects */}
        <DeepLinkHandler />
        <StatusBar style={theme.mode === 'dark' ? 'light' : 'dark'} backgroundColor={theme.colors.background} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function DeepLinkHandler() {
  React.useEffect(() => {
    const handleUrl = async (event: { url: string }) => {
      try {
        const parsed = Linking.parse(event.url);
        const { path, queryParams } = parsed;
        if (path && path.includes('recharge-callback')) {
          // Return the user to the main wallet view after gateway verification.
          NavigationService.navigate('MainTabs', { screen: 'Dashboard' });
        }
        // If query indicates success, refresh the cached balance from the server.
        if (queryParams && (queryParams.status === 'success' || queryParams.status === 'failed')) {
          try { await ApiService.refreshBalance(); } catch (e) { /* ignore */ }
        }
      } catch (err) {
        // no-op
      }
    };

    // handle initial URL
    (async () => {
      try {
        const initial = await Linking.getInitialURL();
        if (initial) {
          handleUrl({ url: initial });
        }
      } catch (e) {}
    })();

    const sub = Linking.addEventListener('url', handleUrl as any);
    return () => {
      try { sub.remove(); } catch (e) { /* ignore */ }
    };
  }, []);
  return null;
}
