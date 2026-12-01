import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useNavigation } from '@react-navigation/native';
import ApiService from '../../services/ApiService';
import { colors } from '../../styles/theme';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';
import { formatNaira } from '../../utils/currency';

type ProviderId = 'ikedc' | 'ekedc' | 'phed' | 'aedc';
type MeterType = 'prepaid' | 'postpaid';

type Provider = {
  id: ProviderId;
  label: string;
  accent: string;
  image: { uri: string };
};

const providers: Provider[] = [
  {
    id: 'ikedc',
    label: 'IKEDC',
    accent: '#0F766E',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCpCK5gnWWfXba7dXgNms_Jxmb7r24HfDG10NsCU87Yg8Ymt-Y1uDSVAbhY0HZ4T8DfHtHrHPPZ2RmAa7_GikR2PBe4hVmRoMkik_ye58fhgQBmRBgVNY_UpP2rsjyeD8mQDxjJRH7y468U3UZNt2C_nFziPRZRDyZaaaNhf5dXF1eSy_1AsGsMz8iQdb6aJ1DL1JVuNRA2c30UxrQcGdDme4xBTU0XjkdnlQMzsatqava3hnYprGqYCtdOeeGDdkb5MIf5-NRwyGI',
    },
  },
  {
    id: 'ekedc',
    label: 'EKEDC',
    accent: '#0b3b8f',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDEolpd9_vUAdBiUO4nIYl1WISveA4QXUIBBKWzpC4q7PfZbbnUNz71Z22s92GHRnODItB9-z4IHrE0yEiCctNuTcmL1tQXj6SQf2gSz75OswcGbDUL72kjTju89wKwIzQtZQkdtb5RtTUbnfU_ybw10Kvo-FpS4xMj86XGMq5zMjacz08Xc0JSbqMkpww3qBH_sJyIoDeuyKQ2o27N3dezSumZTU7Scx6ZnK-uoKxEqjcOPNTsxlIgxItnfOQITtGVSl8n71HxpNM',
    },
  },
  {
    id: 'phed',
    label: 'PHED',
    accent: '#2563EB',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuCWIrkG76L6os0kZsfHxLyDwAoSNsYgaF4VqlXfJN5J-hdBz1-Hl-J2fgyB-slCjM6G8-XOauNXRcmow8ejRxCd_F_qWkdZDwqUvby669Gg7XMhN3FiFlv6Vrb616te8y2nlSOgU78QAOduvNq_8GyvKOHODaakS9fGoUCFmP3i6LijatQpXUVbxNfnesGEFtrEtCWIbxC7UiPER2l17cUSL7PisciY-5op6xS88EZu64TGX5969LPOR3to3oQNksEkERm3u6DRBGY',
    },
  },
  {
    id: 'aedc',
    label: 'AEDC',
    accent: '#DC2626',
    image: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAmY-xpzalJz6bO_DsITvUDtVSSqyA4Pzg_nu135UVctQP9cFmsTLcroOkTWyy2r04GvtPZ4_kqY7qJ3C2yAeh4ALxTZqiD-boTTykTrLbyeGmLaau-ZKNxu2jgwIYx1hqHtcvMRBb5fbo-aDdls1vNIEMdI69-w2B2J5FWOdvS0ZlvZW66zPDh7w8vwro45VvUdT-4IdnCqeG4qqEBSOIB6Zzyix4qI5FoABtUVPi6PG11JcSiPWhlcU2idUIa0RFLF2mMMkcM',
    },
  },
];

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) {
    return `rgba(0, 0, 0, ${alpha})`;
  }

  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function ElectricityScreen() {
  const navigation = useNavigation<any>();
  const [meterType, setMeterType] = useState<MeterType>('prepaid');
  const [providerId, setProviderId] = useState<ProviderId>('ikedc');
  const [meterNumber, setMeterNumber] = useState('');
  const [meterName, setMeterName] = useState('');
  const [meterAddress, setMeterAddress] = useState('');
  const [statusText, setStatusText] = useState('');
  const [amount, setAmount] = useState('2000');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const lastVerifiedKey = useRef('');

  const provider = useMemo(
    () => providers.find((item) => item.id === providerId) ?? providers[0],
    [providerId]
  );

  const parsedAmount = Number(amount) || 0;
  const fee = parsedAmount > 0 ? Math.ceil(parsedAmount * 0.1) : 0;
  const totalAmount = parsedAmount + fee;
  const meterTypeLabel = meterType === 'prepaid' ? 'Prepaid' : 'Postpaid';

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate('MainTabs' as any);
  };

  const handleMeterChange = (value: string) => {
    const next = value.replace(/[^0-9]/g, '');
    setMeterNumber(next);

    if (next.length < 11) {
      setMeterName('');
      setMeterAddress('');
      setStatusText('');
      lastVerifiedKey.current = '';
    }
  };

  const handleVerifyCustomer = useCallback(async (): Promise<boolean> => {
    if (meterNumber.length !== 11) {
      Alert.alert('Verification required', 'Enter an 11-digit meter number first.');
      return false;
    }

    const key = `${meterNumber}-${provider.id}-${meterType}`;
    setIsVerifying(true);
    setStatusText('Verifying meter...');

    try {
      const response = await ApiService.verifyElectricityCustomer(meterNumber, provider.id, meterType);
      if (!response.success) {
        throw new Error(response.message || 'Unable to verify meter');
      }

      const resolvedName = response.customer_name?.trim() || 'Verified customer';
      const resolvedAddress = response.customer_address?.trim() || '';

      setMeterName(resolvedName);
      setMeterAddress(resolvedAddress);
      setStatusText(response.message || 'Meter verified successfully');
      lastVerifiedKey.current = key;
      return true;
    } catch (error) {
      const message = ApiService.formatError(error, 'Unable to verify meter');
      setMeterName('');
      setMeterAddress('');
      setStatusText('');
      Alert.alert('Verification failed', message);
      return false;
    } finally {
      setIsVerifying(false);
    }
  }, [meterNumber, provider.id, meterType]);

  useEffect(() => {
    if (meterNumber.length !== 11) {
      return;
    }

    const key = `${meterNumber}-${provider.id}-${meterType}`;
    if (lastVerifiedKey.current === key || isVerifying) {
      return;
    }

    const timer = setTimeout(() => {
      void handleVerifyCustomer();
    }, 350);

    return () => clearTimeout(timer);
  }, [meterNumber, provider.id, meterType, handleVerifyCustomer, isVerifying]);

  const handlePurchase = async () => {
    if (meterNumber.length !== 11) {
      Alert.alert('Missing meter number', 'Enter a valid 11-digit meter number before continuing.');
      return;
    }

    if (!parsedAmount || parsedAmount <= 0) {
      Alert.alert('Invalid amount', 'Enter a valid amount for the electricity purchase.');
      return;
    }

    if (!meterName) {
      const verified = await handleVerifyCustomer();
      if (!verified) {
        return;
      }
    }

    setIsPurchasing(true);
    try {
      const response = await ApiService.buyElectricity(meterNumber, provider.id, meterType, parsedAmount);
      const responseStatus = String(response.status || '').trim().toLowerCase();
      if (responseStatus === 'refunded') {
        if (typeof response.balance === 'number') {
          await ApiService.syncBalance(response.balance, response.hold_balance);
        }
        const balanceLine = response.balance !== undefined ? `\nWallet balance: ${formatNaira(response.balance ?? 0)}` : '';
        Alert.alert('Refunded', `${response.message || 'The request timed out and your money was refunded.'}${balanceLine}`);
        return;
      }

      const processed = response.success || typeof response.balance === 'number' || typeof response.hold_balance === 'number';
      if (!processed) {
        throw new Error(ApiService.describeFailure(response, 'Electricity payment failed'));
      }

      if (typeof response.balance === 'number') {
        await ApiService.syncBalance(response.balance, response.hold_balance);
      }

      const receiptTransaction = {
        id: response.request_id || response.order_id || `electricity-${Date.now()}`,
        source: 'service',
        type: 'electricity',
        amount: -Math.abs(totalAmount),
        description: `${provider.label} electricity payment for ${meterNumber}`,
        date: new Date().toISOString(),
        status: response.success ? 'success' : 'processed',
        reference: response.request_id || response.order_id || null,
        receipt: {
          source: 'service',
          reference: response.request_id || response.order_id || null,
          request_id: response.request_id || null,
          order_id: response.order_id || null,
          customer_id: meterNumber,
          service: provider.id,
          product_name: `${provider.label} ${meterTypeLabel}`,
          amount: totalAmount,
          amount_charged: response.amount_charged ?? totalAmount,
          discount: response.discount ?? 0,
          status: response.success ? 'success' : 'processed',
          api_status: response.api_status || response.status || null,
          token: response.token || null,
          units: response.units || null,
          customer_name: response.customer_name || meterName || null,
          customer_address: response.customer_address || meterAddress || null,
        },
      };

      navigation.replace('Receipt' as any, { transaction: receiptTransaction });
      return;
    } catch (error) {
      const message = ApiService.formatError(error, 'Electricity payment failed');
      Alert.alert('Purchase failed', message);
    } finally {
      setIsPurchasing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="form" />
      <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBack} activeOpacity={0.88}>
            <FontAwesome name="arrow-left" size={18} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Electricity Bill</Text>
          <View style={styles.profileWrap}>
            <BrandLogo size={40} style={styles.profileImage} />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionTop}>
            <Text style={styles.sectionTitle}>Select Provider</Text>
            <Text style={styles.sectionAction}>View All</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.providerRow}>
            {providers.map((item) => {
              const active = item.id === providerId;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.providerButton,
                    {
                      backgroundColor: active ? hexToRgba(item.accent, 0.10) : colors.surfaceContainerLow,
                      borderColor: active ? item.accent : 'transparent',
                    },
                  ]}
                  onPress={() => setProviderId(item.id)}
                  activeOpacity={0.88}
                >
                  <View style={[styles.providerLogoWrap, active && { borderColor: item.accent }]}> 
                    <Image source={item.image} style={styles.providerLogo} />
                  </View>
                  <Text style={[styles.providerLabel, active && styles.providerLabelActive]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Payment Form</Text>

          <View style={styles.meterToggleWrap}>
            <Text style={styles.fieldLabel}>Meter Type</Text>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleButton, meterType === 'prepaid' && styles.toggleButtonActive]}
                onPress={() => setMeterType('prepaid')}
                activeOpacity={0.9}
              >
                <Text style={[styles.toggleText, meterType === 'prepaid' && styles.toggleTextActive]}>Prepaid</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleButton, meterType === 'postpaid' && styles.toggleButtonActive]}
                onPress={() => setMeterType('postpaid')}
                activeOpacity={0.9}
              >
                <Text style={[styles.toggleText, meterType === 'postpaid' && styles.toggleTextActive]}>Postpaid</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Meter Number</Text>
            <View style={styles.inputWrap}>
              <TextInput
                style={styles.input}
                value={meterNumber}
                onChangeText={handleMeterChange}
                placeholder="Enter 11-digit meter number"
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="number-pad"
                maxLength={11}
              />
              <TouchableOpacity
                style={[styles.verifyButton, isVerifying && styles.verifyButtonDisabled]}
                onPress={handleVerifyCustomer}
                activeOpacity={0.85}
                disabled={isVerifying}
              >
                {isVerifying ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Text style={styles.verifyButtonText}>Verify</Text>
                )}
              </TouchableOpacity>
            </View>
            <Text style={styles.meterName}>{meterName}</Text>
            {!!meterAddress && <Text style={styles.meterAddress}>{meterAddress}</Text>}
            {!!statusText && !meterName && <Text style={styles.meterStatus}>{statusText}</Text>}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.fieldLabel}>Amount (?)</Text>
            <View style={styles.amountWrap}>
              <Text style={styles.currencyPrefix}>₦</Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={(value) => setAmount(value.replace(/[^0-9]/g, ''))}
                placeholder="0.00"
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.chipRow}>
              {['2000', '5000', '10000', '20000'].map((value) => (
                <TouchableOpacity key={value} style={styles.chip} onPress={() => setAmount(value)} activeOpacity={0.9}>
                  <Text style={styles.chipText}>₦{Number(value).toLocaleString()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.infoCard}>
          <FontAwesome name="info-circle" size={18} color={colors.secondary} />
          <Text style={styles.infoText}>
            Transactions attract a ₦100 convenience fee. Your token will be sent to your registered phone number and email instantly.
          </Text>
        </View>

        <View style={[styles.card, styles.summaryCard]}>
          <Text style={styles.summaryTitle}>Payment Summary</Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Provider</Text>
            <Text style={styles.summaryValue}>{provider.label}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Meter Type</Text>
            <Text style={styles.summaryValue}>{meterTypeLabel}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Meter Number</Text>
            <Text style={styles.summaryValue}>{meterNumber || '—'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Customer</Text>
            <Text style={styles.summaryValue}>{meterName || 'Not verified yet'}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Amount</Text>
            <Text style={styles.summaryValue}>{formatNaira(parsedAmount)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Fee</Text>
            <Text style={styles.summaryValue}>{formatNaira(fee)}</Text>
          </View>

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalAmount}>{formatNaira(totalAmount)}</Text>
          </View>

          <TouchableOpacity
            style={[styles.payButton, { backgroundColor: provider.accent }, (isPurchasing || isVerifying) && styles.payButtonDisabled]}
            onPress={handlePurchase}
            disabled={isPurchasing || isVerifying}
            activeOpacity={0.9}
          >
            {isPurchasing ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <>
                <Text style={styles.payText}>Proceed to Pay</Text>
                <FontAwesome name="arrow-right" size={16} color={colors.onPrimary} />
              </>
            )}
          </TouchableOpacity>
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
  sectionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionAction: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  providerRow: {
    gap: 12,
  },
  providerButton: {
    width: 112,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
  },
  providerLogoWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  providerLogo: {
    width: 50,
    height: 50,
    resizeMode: 'contain',
  },
  providerLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurfaceVariant,
  },
  providerLabelActive: {
    color: colors.primary,
  },
  meterToggleWrap: {
    marginBottom: 18,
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
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainer,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 10,
  },
  toggleButtonActive: {
    backgroundColor: colors.secondaryContainer,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onSurfaceVariant,
  },
  toggleTextActive: {
    color: colors.onSecondaryContainer,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    paddingLeft: 14,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    color: colors.onBackground,
    fontSize: 15,
  },
  verifyButton: {
    minWidth: 78,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: colors.primary,
  },
  verifyButtonDisabled: {
    opacity: 0.7,
  },
  verifyButtonText: {
    color: colors.onPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  meterName: {
    minHeight: 18,
    marginTop: 8,
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '700',
  },
  meterAddress: {
    marginTop: 4,
    color: colors.onSurfaceVariant,
    fontSize: 12,
    lineHeight: 18,
  },
  meterStatus: {
    minHeight: 18,
    marginTop: 8,
    color: colors.onSurfaceVariant,
    fontSize: 12,
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    paddingHorizontal: 14,
  },
  currencyPrefix: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    paddingVertical: 14,
    color: colors.onBackground,
    fontSize: 24,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  chipText: {
    color: colors.onBackground,
    fontSize: 13,
    fontWeight: '700',
  },
  infoCard: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(11, 59, 143, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(11, 59, 143, 0.12)',
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    color: colors.onSurfaceVariant,
    fontSize: 13,
    lineHeight: 20,
  },
  summaryCard: {
    marginBottom: 8,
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
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 16,
    paddingVertical: 16,
  },
  payButtonDisabled: {
    opacity: 0.75,
  },
  payText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});

