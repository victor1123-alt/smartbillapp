import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  Switch,
  ScrollView,
  useColorScheme,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import AppBackdrop from '../../components/AppBackdrop';
import {
  THEME_MODE_STORAGE_KEY,
  ThemeMode,
  resolveTheme,
  setThemePreference,
  useThemeMode,
} from '../../styles/theme';

export default function AppearanceScreen() {
  const scheme = useColorScheme();
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode || scheme);
  const styles = createStyles(theme);
  const isDark = theme.mode === 'dark';

  const applyTheme = async (mode: ThemeMode | null) => {
    setThemePreference(mode);
    try {
      if (mode) {
        await AsyncStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
      } else {
        await AsyncStorage.removeItem(THEME_MODE_STORAGE_KEY);
      }
    } catch {
      // ignore persistence failures and keep the in-memory choice
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="form" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.kicker}>Display</Text>
          <Text style={styles.title}>Appearance</Text>
          <Text style={styles.subtitle}>
            Switch between light and dark mode. The choice is saved on this device.
          </Text>
        </View>

        <View style={styles.previewCard}>
          <View style={styles.previewRow}>
            <View style={styles.previewIcon}>
              <FontAwesome name={isDark ? 'moon-o' : 'sun-o'} size={18} color={theme.colors.onPrimary} />
            </View>
            <View style={styles.previewCopy}>
              <Text style={styles.previewLabel}>Current theme</Text>
              <Text style={styles.previewValue}>{isDark ? 'Dark mode' : 'Light mode'}</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={(value) => applyTheme(value ? 'dark' : 'light')}
              thumbColor={isDark ? theme.colors.secondary : theme.colors.primaryFixed}
              trackColor={{
                false: theme.colors.surfaceContainerLow,
                true: theme.colors.secondary,
              }}
            />
          </View>
        </View>

        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.optionCard, theme.mode === 'light' && styles.optionCardActive]}
            onPress={() => applyTheme('light')}
          >
            <View style={styles.optionIconWrap}>
              <FontAwesome name="sun-o" size={18} color={theme.colors.primary} />
            </View>
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>Light mode</Text>
              <Text style={styles.optionDescription}>Bright surfaces and a softer contrast profile.</Text>
            </View>
            {theme.mode === 'light' ? <FontAwesome name="check-circle" size={18} color={theme.colors.secondary} /> : null}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.optionCard, theme.mode === 'dark' && styles.optionCardActive]}
            onPress={() => applyTheme('dark')}
          >
            <View style={styles.optionIconWrap}>
              <FontAwesome name="moon-o" size={18} color={theme.colors.primary} />
            </View>
            <View style={styles.optionCopy}>
              <Text style={styles.optionTitle}>Dark mode</Text>
              <Text style={styles.optionDescription}>Deeper surfaces with higher contrast at night.</Text>
            </View>
            {theme.mode === 'dark' ? <FontAwesome name="check-circle" size={18} color={theme.colors.secondary} /> : null}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.secondaryButton} onPress={() => applyTheme(null)}>
          <Text style={styles.secondaryButtonText}>Use system setting</Text>
          <FontAwesome name="desktop" size={16} color={theme.colors.secondary} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ReturnType<typeof resolveTheme>) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      paddingHorizontal: theme.spacing.containerMargin,
      paddingTop: 18,
      paddingBottom: 32,
      gap: 16,
    },
    header: {
      paddingVertical: 12,
      gap: 8,
    },
    kicker: {
      color: theme.colors.secondary,
      fontSize: 12,
      fontFamily: 'Inter_700Bold',
      letterSpacing: 1.6,
      textTransform: 'uppercase',
    },
    title: {
      color: theme.colors.primary,
      fontSize: 32,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    subtitle: {
      color: theme.colors.tnxMuted,
      fontSize: 14,
      lineHeight: 22,
      fontFamily: 'Inter_400Regular',
      maxWidth: 320,
    },
    previewCard: {
      borderRadius: 28,
      padding: 18,
      backgroundColor: theme.colors.tnxCard,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    previewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },
    previewIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
    },
    previewCopy: {
      flex: 1,
    },
    previewLabel: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 1,
      fontFamily: 'Inter_700Bold',
    },
    previewValue: {
      color: theme.colors.primary,
      fontSize: 18,
      marginTop: 4,
      fontFamily: 'Inter_700Bold',
    },
    section: {
      gap: 12,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      borderRadius: 24,
      padding: 16,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    optionCardActive: {
      borderColor: theme.colors.secondary,
      backgroundColor: theme.colors.surfaceContainerLowest,
    },
    optionIconWrap: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primaryFixed,
    },
    optionCopy: {
      flex: 1,
    },
    optionTitle: {
      color: theme.colors.primary,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    optionDescription: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 4,
      fontFamily: 'Inter_400Regular',
    },
    secondaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderRadius: 18,
      paddingVertical: 16,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    secondaryButtonText: {
      color: theme.colors.secondary,
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
    },
  });
