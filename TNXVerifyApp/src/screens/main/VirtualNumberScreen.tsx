import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  RefreshControl,
  Alert,
  TextInput,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useNavigation } from '@react-navigation/native';
import AppBackdrop from '../../components/AppBackdrop';
import ApiService, { NumberData } from '../../services/ApiService';
import { resolveTheme, useThemeMode } from '../../styles/theme';

type CountryId = 'all' | 'usa' | 'uk' | 'canada' | 'australia';
type DurationId = 7 | 30 | 90;

type CountryOption = {
  id: CountryId;
  label: string;
  dialCode: string;
  accent: string;
};

type DurationOption = {
  id: DurationId;
  label: string;
  hint: string;
};

const countries: CountryOption[] = [
  { id: 'all', label: 'All', dialCode: 'Any', accent: '#0b3b8f' },
  { id: 'usa', label: 'USA', dialCode: '+1', accent: '#1d74d8' },
  { id: 'uk', label: 'UK', dialCode: '+44', accent: '#0f9bbf' },
  { id: 'canada', label: 'Canada', dialCode: '+1', accent: '#1273c7' },
  { id: 'australia', label: 'Australia', dialCode: '+61', accent: '#0F766E' },
];

const durations: DurationOption[] = [
  { id: 7, label: '7 Days', hint: 'Best for quick verification' },
  { id: 30, label: '30 Days', hint: 'Monthly rental' },
  { id: 90, label: '90 Days', hint: 'Longer retention' },
];

export default function VirtualNumberScreen() {
  const navigation = useNavigation<any>();
  const scheme = useColorScheme();
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode || scheme);
  const styles = createStyles(theme);

  const [selectedCountry, setSelectedCountry] = useState<CountryId>('usa');
  const [selectedDuration, setSelectedDuration] = useState<DurationId>(30);
  const [search, setSearch] = useState('');
  const [numbers, setNumbers] = useState<NumberData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadNumbers = async () => {
    try {
      const data = await ApiService.getActiveNumbers();
      setNumbers(data);
    } catch (error) {
      console.error('Load virtual numbers error:', error);
      Alert.alert('Error', ApiService.formatError(error, 'Failed to load virtual numbers'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadNumbers();
  }, []);

  const filteredNumbers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return numbers.filter((item) => {
      const countryMatch =
        selectedCountry === 'all' || item.country.toLowerCase().includes(selectedCountry.toLowerCase());
      const queryMatch =
        !query ||
        item.number.toLowerCase().includes(query) ||
        item.country.toLowerCase().includes(query) ||
        item.status.toLowerCase().includes(query);
      return countryMatch && queryMatch;
    });
  }, [numbers, search, selectedCountry]);

  const selectedCountryMeta = countries.find((item) => item.id === selectedCountry) || countries[0];

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate('MainTabs');
  };

  const handleBuyNumber = async () => {
    setSubmitting(true);
    try {
      const response = await ApiService.buyNumber(selectedCountry === 'all' ? 'usa' : selectedCountry, 'virtual_number');
      if (!response.success) {
        Alert.alert('Purchase failed', ApiService.describeFailure(response, 'The server rejected the request.'));
        return;
      }

      await loadNumbers();
      Alert.alert('Success', response.message || 'Virtual number purchased successfully.');
    } catch (error) {
      console.error('Buy virtual number error:', error);
      Alert.alert('Error', ApiService.formatError(error, 'Unable to buy a virtual number.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRentNumber = async (number: NumberData) => {
    setSubmitting(true);
    try {
      const response = await ApiService.rentNumber(number.id, selectedDuration);
      Alert.alert(response.success ? 'Success' : 'Rent failed', response.success ? response.message || 'Request completed.' : ApiService.describeFailure(response, 'Request completed.'));
      await loadNumbers();
    } catch (error) {
      console.error('Rent virtual number error:', error);
      Alert.alert('Error', ApiService.formatError(error, 'Unable to rent this number.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelNumber = async (number: NumberData) => {
    Alert.alert('Cancel number', `Release ${number.number}?`, [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Cancel number',
        style: 'destructive',
        onPress: async () => {
          setSubmitting(true);
          try {
            const response = await ApiService.cancelNumber(number.id);
            Alert.alert(response.success ? 'Success' : 'Cancel failed', response.success ? response.message || 'Request completed.' : ApiService.describeFailure(response, 'Request completed.'));
            await loadNumbers();
          } catch (error) {
            console.error('Cancel virtual number error:', error);
            Alert.alert('Error', ApiService.formatError(error, 'Unable to cancel this number.'));
          } finally {
            setSubmitting(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <AppBackdrop variant="dashboard" />
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={theme.colors.secondary} />
          <Text style={styles.loadingText}>Loading virtual numbers...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="dashboard" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadNumbers(); }} />}
      >
        <View style={styles.header}>
          <TouchableOpacity style={styles.iconButton} onPress={goBack}>
            <FontAwesome name="arrow-left" size={18} color={theme.colors.primary} />
          </TouchableOpacity>
          <View style={styles.headerCopy}>
            <Text style={styles.kicker}>Connectivity</Text>
            <Text style={styles.title}>Virtual Numbers</Text>
          </View>
          <TouchableOpacity style={styles.iconButton} onPress={loadNumbers}>
            <FontAwesome name="refresh" size={18} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroBadge}>
              <FontAwesome name="phone" size={16} color={theme.colors.onPrimary} />
            </View>
            <Text style={styles.heroStatus}>{numbers.length} active number{numbers.length === 1 ? '' : 's'}</Text>
          </View>
          <Text style={styles.heroTitle}>Buy, rent, and cancel from one place.</Text>
          <Text style={styles.heroText}>
            The app now talks to the backend instead of the placeholder list, so the numbers you see come from the API.
          </Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Country</Text>
            <Text style={styles.sectionMeta}>{selectedCountryMeta.label}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.countryRow}>
            {countries.map((country) => {
              const active = country.id === selectedCountry;
              return (
                <TouchableOpacity
                  key={country.id}
                  style={[styles.countryCard, active && styles.countryCardActive, { borderColor: active ? country.accent : theme.colors.outlineVariant }]}
                  onPress={() => setSelectedCountry(country.id)}
                >
                  <View style={[styles.countryDot, { backgroundColor: country.accent }]} />
                  <Text style={[styles.countryLabel, active && styles.countryLabelActive]}>{country.label}</Text>
                  <Text style={[styles.countryDial, active && styles.countryDialActive]}>{country.dialCode}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.searchCard}>
            <FontAwesome name="search" size={18} color={theme.colors.onSurfaceVariant} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search number, country or status"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={search}
              onChangeText={setSearch}
            />
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Rental Duration</Text>
            <Text style={styles.sectionMeta}>Selected: {selectedDuration} days</Text>
          </View>
          <View style={styles.durationRow}>
            {durations.map((duration) => {
              const active = duration.id === selectedDuration;
              return (
                <TouchableOpacity
                  key={duration.id}
                  style={[styles.durationCard, active && styles.durationCardActive]}
                  onPress={() => setSelectedDuration(duration.id)}
                >
                  <Text style={[styles.durationLabel, active && styles.durationLabelActive]}>{duration.label}</Text>
                  <Text style={[styles.durationHint, active && styles.durationHintActive]}>{duration.hint}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Available Numbers</Text>
            <Text style={styles.sectionMeta}>{filteredNumbers.length} shown</Text>
          </View>

          {filteredNumbers.length > 0 ? (
            filteredNumbers.map((number) => (
              <View key={number.id} style={styles.numberCard}>
                <View style={styles.numberCopy}>
                  <View style={styles.numberTopRow}>
                    <Text style={styles.numberValue}>{number.number}</Text>
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusBadgeText}>{number.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.numberMeta}>
                    {number.country} • Expires {number.expiry}
                  </Text>
                  <Text style={styles.numberMeta}>
                    Price: {number.price} NGN
                  </Text>
                </View>
                <View style={styles.numberActions}>
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() => handleRentNumber(number)}
                    disabled={submitting}
                  >
                    <Text style={styles.smallButtonText}>Rent</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.smallButton, styles.smallButtonDanger]}
                    onPress={() => handleCancelNumber(number)}
                    disabled={submitting}
                  >
                    <Text style={styles.smallButtonTextDanger}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <FontAwesome name="phone" size={28} color={theme.colors.secondary} />
              <Text style={styles.emptyTitle}>No numbers found</Text>
              <Text style={styles.emptyText}>
                Try another country or refresh the list after purchasing a number.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Country</Text>
            <Text style={styles.summaryValue}>{selectedCountryMeta.label}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Duration</Text>
            <Text style={styles.summaryValue}>{selectedDuration} days</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Active numbers</Text>
            <Text style={styles.summaryValue}>{numbers.length}</Text>
          </View>
          <TouchableOpacity style={styles.primaryButton} onPress={handleBuyNumber} disabled={submitting}>
            {submitting ? (
              <ActivityIndicator color={theme.colors.onPrimary} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>Buy Virtual Number</Text>
                <FontAwesome name="arrow-right" size={16} color={theme.colors.onPrimary} />
              </>
            )}
          </TouchableOpacity>
          <Text style={styles.footerText}>
            The backend token in `AsyncStorage` is sent as a Bearer header, and the app now resolves virtual-number
            routes from `/.well-known/tnxverify-config.json` when it is available.
          </Text>
        </View>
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
    container: {
      flex: 1,
    },
    content: {
      paddingHorizontal: theme.spacing.containerMargin,
      paddingTop: 16,
      paddingBottom: 32,
      gap: 16,
    },
    loadingState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    loadingText: {
      color: theme.colors.tnxMuted,
      fontSize: 14,
      fontFamily: 'Inter_500Medium',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerCopy: {
      flex: 1,
      alignItems: 'center',
    },
    kicker: {
      color: theme.colors.secondary,
      fontSize: 11,
      fontFamily: 'Inter_700Bold',
      letterSpacing: 1.5,
      textTransform: 'uppercase',
    },
    title: {
      color: theme.colors.primary,
      fontSize: 24,
      fontFamily: theme.typography.heading.fontFamily as string,
      marginTop: 2,
    },
    iconButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    heroCard: {
      borderRadius: 28,
      padding: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
      gap: 10,
    },
    heroTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    heroBadge: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
    },
    heroStatus: {
      color: theme.colors.secondary,
      fontSize: 12,
      fontFamily: 'Inter_700Bold',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    heroTitle: {
      color: theme.colors.primary,
      fontSize: 24,
      lineHeight: 32,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    heroText: {
      color: theme.colors.tnxMuted,
      fontSize: 14,
      lineHeight: 22,
      fontFamily: 'Inter_400Regular',
    },
    section: {
      gap: 12,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      color: theme.colors.primary,
      fontSize: 18,
      fontFamily: 'Inter_700Bold',
    },
    sectionMeta: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      fontFamily: 'Inter_600SemiBold',
    },
    countryRow: {
      gap: 10,
    },
    countryCard: {
      width: 108,
      borderRadius: 20,
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderWidth: 1,
      backgroundColor: theme.colors.surfaceContainerLow,
      alignItems: 'center',
      gap: 8,
    },
    countryCardActive: {
      backgroundColor: theme.colors.surfaceContainerLowest,
    },
    countryDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
    },
    countryLabel: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
    },
    countryLabelActive: {
      color: theme.colors.primary,
    },
    countryDial: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      fontFamily: 'Inter_500Medium',
    },
    countryDialActive: {
      color: theme.colors.secondary,
    },
    searchCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
      paddingHorizontal: 14,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 14,
      color: theme.colors.onBackground,
      fontSize: 15,
      fontFamily: 'Inter_500Medium',
    },
    durationRow: {
      flexDirection: 'row',
      gap: 10,
    },
    durationCard: {
      flex: 1,
      borderRadius: 18,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
      gap: 6,
    },
    durationCardActive: {
      borderColor: theme.colors.secondary,
      backgroundColor: theme.colors.surfaceContainerLowest,
    },
    durationLabel: {
      color: theme.colors.primary,
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
    },
    durationLabelActive: {
      color: theme.colors.secondary,
    },
    durationHint: {
      color: theme.colors.tnxMuted,
      fontSize: 11,
      lineHeight: 16,
      fontFamily: 'Inter_400Regular',
    },
    durationHintActive: {
      color: theme.colors.onSurfaceVariant,
    },
    numberCard: {
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
      gap: 14,
    },
    numberCopy: {
      gap: 8,
    },
    numberTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    numberValue: {
      flex: 1,
      color: theme.colors.primary,
      fontSize: 16,
      fontFamily: 'Inter_700Bold',
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 999,
      backgroundColor: theme.colors.primaryFixed,
    },
    statusBadgeText: {
      color: theme.colors.onPrimaryFixed,
      fontSize: 11,
      fontFamily: 'Inter_700Bold',
      textTransform: 'uppercase',
    },
    numberMeta: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: 'Inter_400Regular',
    },
    numberActions: {
      flexDirection: 'row',
      gap: 10,
    },
    smallButton: {
      flex: 1,
      borderRadius: 14,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    smallButtonDanger: {
      borderColor: 'rgba(225, 29, 72, 0.25)',
    },
    smallButtonText: {
      color: theme.colors.primary,
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
    },
    smallButtonTextDanger: {
      color: theme.colors.error,
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
    },
    emptyState: {
      borderRadius: 22,
      padding: 24,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
    },
    emptyTitle: {
      color: theme.colors.primary,
      fontSize: 16,
      fontFamily: 'Inter_700Bold',
    },
    emptyText: {
      color: theme.colors.tnxMuted,
      fontSize: 13,
      lineHeight: 20,
      textAlign: 'center',
      fontFamily: 'Inter_400Regular',
    },
    summaryCard: {
      borderRadius: 26,
      padding: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.colors.tnxCard,
      gap: 12,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    summaryLabel: {
      color: theme.colors.tnxMuted,
      fontSize: 13,
      fontFamily: 'Inter_500Medium',
    },
    summaryValue: {
      color: theme.colors.primary,
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
    },
    primaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      borderRadius: 18,
      backgroundColor: theme.colors.primary,
      paddingVertical: 16,
      marginTop: 4,
    },
    primaryButtonText: {
      color: theme.colors.onPrimary,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    footerText: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      lineHeight: 18,
      textAlign: 'center',
      fontFamily: 'Inter_400Regular',
    },
  });
