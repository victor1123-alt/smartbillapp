import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Alert,
  Platform,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../styles/theme';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';

type ProviderId = 'dstv' | 'gotv' | 'startimes' | 'showmax';

type Provider = {
  id: ProviderId;
  label: string;
  accent: string;
  image: { uri: string };
  packages: Array<{ label: string; price: number }>;
};

const providers: Provider[] = [
  {
    id: 'dstv',
    label: 'DSTV',
    accent: '#073B8A',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAudltopjJ3c3UYOM2bTBcT9fR6pS7M_DKBefs5F6v_qU9Mo7GQMRxKG0FUuo4cZG3KrHLHHgsT6K4CCuHNBOGYYNuA-45pj1UOMkXLen7-Aw_jg-z1AR1u3f-KntMrjvESmvela8O1k308phF9p2eOsrLx5sYGhjrw_-7tQpDiPLtXd2JZImyhVA2vDKakoL00EMrfRgpPKipyxzrIT0TrYQpd-6-3y5Bh8zJ-uwXwCKYvrO8UX7OZ8Id4MO4E-nchm0jaDjeEaI',
    },
    packages: [
      { label: 'DSTV Premium', price: 12000 },
      { label: 'DSTV Compact Plus', price: 8500 },
      { label: 'DSTV Compact', price: 5500 },
      { label: 'DSTV Confam', price: 3500 },
    ],
  },
  {
    id: 'gotv',
    label: 'GOtv',
    accent: '#FFCC00',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuB-hDatfsdjvGd8KHBgO8EhBYZPQqX8k6Tqn4K-C0ugKcNcZDBCI-Bn02i5LEWzzE0b-YOvYCJ1DJnUCHvBPzaMLvE3wEgqWBhGqLYxbUZW_pRvnZRmzSimUZjsvZVrF3jgU9g9fhIj6iWX7ZIoFTbRAKomn2HmJXRLn-JPrGoGY_QXlzsnsU7_pc7vLibJkeNROu8mmPm1rFa2sTXXKaEgWPqgg-8hC8G8MP2hRCVmy1I0_xQJu2Pz2yRFy-AIrJZjJHI_C2mtY3I',
    },
    packages: [
      { label: 'GOtv Max', price: 7300 },
      { label: 'GOtv Jolli', price: 4850 },
      { label: 'GOtv Jinja', price: 3300 },
    ],
  },
  {
    id: 'startimes',
    label: 'StarTimes',
    accent: '#0b3b8f',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDA6S8T2VfNu4aXky9ir2v1c962bu0d22Gzqh4OoCeWkj4oTAlo6jNAVjssTNh2fQKxXR_t883SUTSTNeUdkKcfnVJxNJZqUjSATiXeSxoftDkx6bHP22hg92LZw7Mz3rjR-fKUP6HEUEPHY0Ngs5hQcvZFQ89C4dHtCaBAotYj_qk05W9vObl1ApEMluJSRo6hKrEj-VRWMK9xH93gGknOxBcwxiCOlTIWRljrA4mSq-6goE2CME8fGag16BqOfaic-MMW4heEGA4',
    },
    packages: [
      { label: 'StarTimes Nova', price: 2500 },
      { label: 'StarTimes Basic', price: 4500 },
      { label: 'StarTimes Smart', price: 6500 },
    ],
  },
  {
    id: 'showmax',
    label: 'Showmax',
    accent: '#1273c7',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCZGM93TOs7ag1294BoqzI0kAdYlgBtRQpRwAKo4E9h8xO0LWLIsVR8BfaLXOZ7PryY7KplsRhOU4i0dQwldip_YTYc9X1rI55J8Pwftd1tPyncTYrlUMgeiFchB_DIyCZGUohZS19Dbe7UUyCF1A3yt0ZPIPGai4ouEQao-kzonG-UXtUZV5s7safdfdTxNhdCB7sawGcNkOebUOQdpIVTOy02h1cD0iVlReTGejINRoHQNmlVpv0bvTRXLRxNQTUWNk-mrX-taWo',
    },
    packages: [
      { label: 'Showmax Mobile', price: 2900 },
      { label: 'Showmax Standard', price: 4500 },
    ],
  },
];

export default function CableTVScreen() {
  const navigation = useNavigation<any>();
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('dstv');
  const [iucNumber, setIucNumber] = useState('');
  const [selectedPackage, setSelectedPackage] = useState<string>('DSTV Premium');

  const provider = useMemo(
    () => providers.find((item) => item.id === selectedProvider) ?? providers[0],
    [selectedProvider]
  );

  const currentPackage = useMemo(
    () => provider.packages.find((pkg) => pkg.label === selectedPackage) ?? provider.packages[0],
    [provider, selectedPackage]
  );

  const totalAmount = currentPackage ? currentPackage.price + 100 : 0;

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs' as any);
    }
  };

  const handleProviderPress = (id: ProviderId) => {
    setSelectedProvider(id);
    const nextProvider = providers.find((item) => item.id === id) ?? providers[0];
    setSelectedPackage(nextProvider.packages[0]?.label ?? '');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="form" />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBack}>
            <FontAwesome name="arrow-left" size={18} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Cable TV Subscription</Text>
          <View style={styles.profileWrap}>
            <BrandLogo size={40} style={styles.profileImage} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Select Provider</Text>
          <View style={styles.providerGrid}>
            {providers.map((item) => {
              const active = item.id === selectedProvider;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.providerButton,
                    { backgroundColor: active ? item.accent : colors.surfaceContainerLow },
                    active && styles.providerButtonActive,
                  ]}
                  onPress={() => handleProviderPress(item.id)}
                >
                  <View style={styles.providerLogoBox}>
                    <Image source={item.image} style={styles.providerLogo} />
                  </View>
                  <Text style={[styles.providerLabel, active && styles.providerLabelActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Input Fields</Text>
          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Smartcard / IUC Number</Text>
            <View style={styles.inputRow}>
              <TextInput
                style={styles.textInput}
                value={iucNumber}
                onChangeText={setIucNumber}
                placeholder="Enter 10-digit number"
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="numeric"
              />
              <TouchableOpacity style={styles.verifyButton} onPress={() => Alert.alert('Verify', 'Verification flow can be wired here.')}>
                <Text style={styles.verifyText}>Verify</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Select Package</Text>
            <View style={styles.selectBox}>
              <Text style={styles.selectText}>{selectedPackage || 'Choose a subscription plan'}</Text>
              <FontAwesome name="chevron-down" size={14} color={colors.primary} />
            </View>
            <View style={styles.packageList}>
              {provider.packages.map((pkg) => {
                const active = pkg.label === selectedPackage;
                return (
                  <TouchableOpacity
                    key={pkg.label}
                    style={[styles.packageItem, active && styles.packageItemActive]}
                    onPress={() => setSelectedPackage(pkg.label)}
                  >
                    <Text style={[styles.packageName, active && styles.packageNameActive]}>{pkg.label}</Text>
                    <Text style={[styles.packagePrice, active && styles.packagePriceActive]}>₦{pkg.price.toLocaleString()} / month</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        <View style={[styles.card, styles.summaryCard]}>
          <Text style={styles.summaryTitle}>Payment Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Provider</Text>
            <Text style={styles.summaryValue}>{provider.label}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Smartcard Number</Text>
            <Text style={styles.summaryValue}>{iucNumber || '—'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Package</Text>
            <Text style={styles.summaryValue}>{selectedPackage || 'No plan selected'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Transaction Fee</Text>
            <Text style={styles.summaryValue}>₦100.00</Text>
          </View>

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalAmount}>₦{totalAmount.toLocaleString()}</Text>
            <Text style={styles.totalMeta}>VAT inclusive</Text>
          </View>

          <TouchableOpacity
            style={[styles.payButton, { backgroundColor: provider.accent }]}
            onPress={() => Alert.alert('Proceed to Pay', 'Payment gateway can be connected here next.')}
          >
            <Text style={styles.payText}>Proceed to Pay</Text>
            <FontAwesome name="arrow-right" size={16} color={colors.onPrimary} />
          </TouchableOpacity>

          <View style={styles.secureRow}>
            <FontAwesome name="lock" size={12} color={colors.onSurfaceVariant} />
            <Text style={styles.secureText}>Secure Bank-Level Encryption</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLow,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
    paddingHorizontal: 12,
  },
  profileWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.primaryContainer,
  },
  profileImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  card: {
    backgroundColor: colors.tnxCard,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    marginBottom: 16,
  },
  summaryCard: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 14,
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  providerButton: {
    flexGrow: 1,
    flexBasis: '46%',
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  providerButtonActive: {
    borderColor: colors.primary,
  },
  providerLogoBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  providerLogo: {
    width: 44,
    height: 44,
    resizeMode: 'contain',
  },
  providerLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onSurfaceVariant,
  },
  providerLabelActive: {
    color: colors.onPrimary,
  },
  fieldBlock: {
    marginBottom: 18,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
    marginBottom: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    overflow: 'hidden',
  },
  textInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: colors.onBackground,
    fontSize: 15,
  },
  verifyButton: {
    backgroundColor: colors.secondaryContainer,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  verifyText: {
    color: colors.onSecondaryContainer,
    fontWeight: '700',
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
  },
  selectText: {
    color: colors.onBackground,
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    paddingRight: 10,
  },
  packageList: {
    gap: 10,
  },
  packageItem: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    padding: 14,
  },
  packageItemActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(11, 59, 143, 0.06)',
  },
  packageName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.onBackground,
    marginBottom: 4,
  },
  packageNameActive: {
    color: colors.primary,
  },
  packagePrice: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
  },
  packagePriceActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  summaryTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 18,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  summaryLabel: {
    color: colors.onSurfaceVariant,
    fontSize: 14,
  },
  summaryValue: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
    paddingLeft: 12,
  },
  totalBox: {
    marginTop: 18,
    marginBottom: 18,
    borderRadius: 16,
    backgroundColor: 'rgba(11, 59, 143, 0.06)',
    padding: 16,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 6,
  },
  totalAmount: {
    fontSize: 32,
    fontWeight: '900',
    color: colors.primary,
  },
  totalMeta: {
    marginTop: 4,
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    paddingVertical: 16,
  },
  payText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  secureRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secureText: {
    color: colors.onSurfaceVariant,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
});
