import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  Image,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useNavigation } from '@react-navigation/native';
import ApiService, { DataPlan } from '../../services/ApiService';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';
import { colors } from '../../styles/theme';
import { formatNaira } from '../../utils/currency';

type ScreenMode = 'airtime' | 'data';

type Provider = {
  id: string;
  label: string;
  color: string;
  serviceKey: string;
  logo: { uri: string };
};

type AirtimeDataScreenShellProps = {
  initialTab: ScreenMode;
};

const providers: Provider[] = [
  {
    id: 'mtn',
    label: 'MTN',
    color: '#FFCC00',
    serviceKey: 'mtn',
    logo: {
      uri: 'https://cdn.punchng.com/wp-content/uploads/2024/10/31093544/New-mtn-logo-800x630.jpg',
    },
  },
  {
    id: 'airtel',
    label: 'Airtel',
    color: '#FF0000',
    serviceKey: 'airtel',
    logo: {
      uri: 'https://tse3.mm.bing.net/th/id/OIP.1q-75CU1kgKXNs78tZxLYQHaIC?r=0&rs=1&pid=ImgDetMain&o=7&rm=3',
    },
  },
  {
    id: 'glo',
    label: 'Glo',
    color: '#008000',
    serviceKey: 'glo',
    logo: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuD5NAl4JugkTrHGbjAbCUdSSNouQ6m5zl_8NSddv9Q4J-phSY_nXSey6R5uzTBHi4Jwuq5ZJkSCtoA9JBif4zOyeq6neHFwG3uM4ziis9oa-mcGRf7f090JlsafLX9b8jeGzkYhjZzJoEZ9_aH-e5STFZX7sP-pdlJC3-MO14AwhoHe3VcXEP0dAqK9Tmfj94coXRFX1_zswop6xaPw_Xa_OzDv4qrouHw1hUMY8DKy0ehA46CRaIvClES4w9VgVuVjbdQtY2Q8Qac',
    },
  },
  {
    id: '9mobile',
    label: '9mobile',
    color: '#004225',
    serviceKey: '9mobile',
    logo: {
      uri: 'https://lh3.googleusercontent.com/aida-public/AB6AXuC4IWygNK_3DzxqlDTi7d04HcrseEaelUaEZKR2NctkSYSLI7YBhhbOAWzviP5EYIZbGRBeVFPlslg-h2_PbUJ4qA1esiYpn0qZ29pToOGo86Iugz83GVVuLsJ1k1LSodyH2U25drXYqI8jT_Th8dYd16Th640IEfTwxg0_iAuclTKqY2HFWaBEkIeLt13JBXEHTZkyIZa-VlvSxT51dJSgoTl-pEhXdXVPqkjuc-F7ycATdtZyeASk6BhOQbvCQwSY76ZDbdEflL0',
    },
  },
];

const airtimeAmounts = [100, 200, 500, 1000, 2000];

function normalizeText(value: string) {
  return value.trim().toLowerCase();
}

export default function AirtimeDataScreenShell({ initialTab }: AirtimeDataScreenShellProps) {
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<ScreenMode>(initialTab);
  const [providerId, setProviderId] = useState('mtn');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [airtimeAmount, setAirtimeAmount] = useState('1000');
  const [dataPlans, setDataPlans] = useState<DataPlan[]>([]);
  const [selectedPlanKey, setSelectedPlanKey] = useState<string>('');
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const provider = useMemo(
    () => providers.find((item) => item.id === providerId) ?? providers[0],
    [providerId]
  );

  const filteredPlans = useMemo(() => {
    const providerName = normalizeText(provider.label);
    const providerKey = normalizeText(provider.id);
    const filtered = dataPlans.filter((plan) => {
      const serviceName = normalizeText(plan.service_name || '');
      const serviceId = normalizeText(plan.service_id || '');
      const dataPlan = normalizeText(plan.data_plan || '');
      return (
        serviceName.includes(providerName) ||
        serviceName.includes(providerKey) ||
        serviceId.includes(providerKey) ||
        dataPlan.includes(providerName)
      );
    });
    return filtered.length > 0 ? filtered : dataPlans;
  }, [dataPlans, provider.id, provider.label]);

  const selectedPlan = useMemo(
    () => filteredPlans.find((plan) => plan.variation_id === selectedPlanKey) ?? filteredPlans[0] ?? null,
    [filteredPlans, selectedPlanKey]
  );

  useEffect(() => {
    if (activeTab !== 'data') return;

    let mounted = true;
    const loadPlans = async () => {
      setLoadingPlans(true);
      try {
        const plans = await ApiService.getDataPlans();
        if (!mounted) return;
        setDataPlans(plans);
      } catch (error: any) {
        if (!mounted) return;
        Alert.alert('Error', error?.message || 'Unable to fetch data plans.');
      } finally {
        if (mounted) setLoadingPlans(false);
      }
    };

    loadPlans();
    return () => {
      mounted = false;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'data') {
      const firstPlan = filteredPlans[0];
      if (firstPlan && !filteredPlans.some((plan) => plan.variation_id === selectedPlanKey)) {
        setSelectedPlanKey(firstPlan.variation_id);
      }
    }
  }, [activeTab, filteredPlans, selectedPlanKey]);

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs' as any);
    }
  };

  const handlePurchase = async () => {
    const phone = phoneNumber.trim();
    if (!phone) {
      Alert.alert('Missing phone number', 'Enter the recipient phone number.');
      return;
    }

    setSubmitting(true);
    try {
      if (activeTab === 'airtime') {
        const amount = parseFloat(airtimeAmount);
        if (!Number.isFinite(amount) || amount <= 0) {
          Alert.alert('Invalid amount', 'Enter a valid airtime amount.');
          return;
        }

        const response = await ApiService.buyAirtime(phone, amount, provider.serviceKey);
        const responseStatus = String(response.status || '').trim().toLowerCase();
        if (responseStatus === 'refunded') {
          if (typeof response.balance === 'number') {
            await ApiService.syncBalance(response.balance, response.hold_balance);
          }
          const balanceNote = typeof response.balance === 'number' ? `\nWallet balance: ${formatNaira(response.balance)}` : '';
          Alert.alert(
            'Airtime refunded',
            `${response.message || 'The request timed out and your money was refunded.'}${balanceNote}`
          );
          setAirtimeAmount('1000');
          return;
        }

        const processed = response.success || typeof response.balance === 'number' || typeof response.hold_balance === 'number';
        if (processed) {
          if (typeof response.balance === 'number') {
            await ApiService.syncBalance(response.balance, response.hold_balance);
          }
          const receiptTransaction = {
            id: response.request_id || response.order_id || `airtime-${Date.now()}`,
            source: 'service',
            type: 'airtime',
            amount: -Math.abs(amount),
            description: `${provider.label} airtime for ${phone}`,
            date: new Date().toISOString(),
            status: response.success ? 'success' : 'processed',
            reference: response.request_id || response.order_id || null,
            receipt: {
              source: 'service',
              reference: response.request_id || response.order_id || null,
              request_id: response.request_id || null,
              order_id: response.order_id || null,
              phone,
              service: provider.serviceKey,
              product_name: `${provider.label} Airtime`,
              amount: amount,
              amount_charged: amount,
              discount: 0,
              status: response.success ? 'success' : 'processed',
              api_status: response.status || null,
            },
          };
          navigation.replace('Receipt' as any, { transaction: receiptTransaction });
          setAirtimeAmount('1000');
          return;
        }

        Alert.alert('Purchase failed', ApiService.describeFailure(response, 'Unable to complete airtime purchase.'));
        return;
      }

      const amount = selectedPlan ? selectedPlan.sell_price : 0;
      if (!selectedPlan) {
        Alert.alert('No plan selected', 'Choose a data plan first.');
        return;
      }

      const response = await ApiService.buyData(
        phone,
        selectedPlan.service_id,
        selectedPlan.variation_id,
        amount
      );

      const responseStatus = String(response.status || '').trim().toLowerCase();
      if (responseStatus === 'refunded') {
        if (typeof response.balance === 'number') {
          await ApiService.syncBalance(response.balance, response.hold_balance);
        }
        const balanceNote = typeof response.balance === 'number' ? `\nWallet balance: ${formatNaira(response.balance)}` : '';
        Alert.alert(
          'Data refunded',
          `${response.message || 'The request timed out and your money was refunded.'}${balanceNote}`
        );
        return;
      }

      const processed = response.success || typeof response.balance === 'number' || typeof response.hold_balance === 'number';
      if (processed) {
        if (typeof response.balance === 'number') {
          await ApiService.syncBalance(response.balance, response.hold_balance);
        }
        const receiptTransaction = {
          id: response.request_id || response.order_id || `data-${Date.now()}`,
          source: 'service',
          type: 'data',
          amount: -Math.abs(amount),
          description: `${provider.label} ${selectedPlan?.data_plan || selectedPlan?.service_name || 'Data'} for ${phone}`,
          date: new Date().toISOString(),
          status: response.success ? 'success' : 'processed',
          reference: response.request_id || response.order_id || null,
          receipt: {
            source: 'service',
            reference: response.request_id || response.order_id || null,
            request_id: response.request_id || null,
            order_id: response.order_id || null,
            phone,
            service: selectedPlan?.service_id || provider.serviceKey,
            product_name: selectedPlan?.data_plan || selectedPlan?.service_name || 'Data',
            variation_id: selectedPlan?.variation_id || null,
            amount: amount,
            amount_charged: amount,
            discount: 0,
            status: response.success ? 'success' : 'processed',
            api_status: response.status || null,
          },
        };
        navigation.replace('Receipt' as any, { transaction: receiptTransaction });
        return;
      }

      Alert.alert('Purchase failed', ApiService.describeFailure(response, 'Unable to complete data purchase.'));
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const purchaseLabel = activeTab === 'airtime' ? 'Buy Airtime' : 'Buy Data';

  const totalDue = useMemo(() => {
    if (activeTab === 'airtime') {
      const amount = parseFloat(airtimeAmount);
      return Number.isFinite(amount) ? amount : 0;
    }
    return selectedPlan?.sell_price || 0;
  }, [activeTab, airtimeAmount, selectedPlan]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="form" />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={goBack}>
            <FontAwesome name="arrow-left" size={18} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.brandRow}>
            <View style={styles.brandAvatar}>
              <BrandLogo size={58} style={styles.brandLogo} />
            </View>
            <Text style={styles.brandTitle}>PaySwift</Text>
          </View>

          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => Alert.alert('Notifications', 'No new notifications')}
          >
            <FontAwesome name="bell" size={16} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>

        <View style={styles.heroCard}>
          <Text style={styles.heroKicker}>Services</Text>
          <Text style={styles.heroTitle}>
            {activeTab === 'airtime' ? 'Buy Airtime' : 'Buy Data'}
          </Text>
          <Text style={styles.heroSubtitle}>
            {activeTab === 'airtime'
              ? 'Top up any network in a few taps.'
              : 'Choose a data plan and purchase instantly.'}
          </Text>
        </View>

        <View style={styles.segmentedControl}>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'airtime' && styles.segmentButtonActive]}
            onPress={() => setActiveTab('airtime')}
          >
            <Text style={[styles.segmentText, activeTab === 'airtime' && styles.segmentTextActive]}>
              Airtime
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentButton, activeTab === 'data' && styles.segmentButtonActive]}
            onPress={() => setActiveTab('data')}
          >
            <Text style={[styles.segmentText, activeTab === 'data' && styles.segmentTextActive]}>
              Data
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Select Network</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.providerGrid}
          >
            {providers.map((item) => {
              const active = item.id === providerId;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.providerCard,
                    { backgroundColor: active ? `${item.color}18` : colors.surfaceContainerLow },
                    active && styles.providerCardActive,
                  ]}
                  onPress={() => setProviderId(item.id)}
                >
                  <View style={styles.providerLogoWrap}>
                    <Image source={item.logo} style={styles.providerLogo} />
                  </View>
                  <Text style={[styles.providerLabel, active && styles.providerLabelActive]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionLabel}>Phone Number</Text>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="0800 000 0000"
              placeholderTextColor={colors.onSurfaceVariant}
              keyboardType="phone-pad"
            />
            <FontAwesome name="address-card" size={18} color={colors.secondary} />
          </View>
        </View>

        {activeTab === 'airtime' ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionLabel}>Amount</Text>
            <View style={styles.amountInputWrap}>
              <Text style={styles.currencyPrefix}>₦</Text>
              <TextInput
                style={styles.amountInput}
                value={airtimeAmount}
                onChangeText={(value) => setAirtimeAmount(value.replace(/[^0-9]/g, ''))}
                placeholder="0"
                placeholderTextColor={colors.onSurfaceVariant}
                keyboardType="number-pad"
              />
            </View>
            <View style={styles.chipRow}>
              {airtimeAmounts.map((preset) => (
                <TouchableOpacity key={preset} style={styles.chip} onPress={() => setAirtimeAmount(String(preset))}>
                  <Text style={styles.chipText}>₦{preset}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionLabel}>Select Data Plan</Text>
              {loadingPlans ? <Text style={styles.sectionAction}>Loading...</Text> : null}
            </View>
            <View style={styles.planList}>
              {filteredPlans.map((plan) => {
                const active = plan.variation_id === selectedPlan?.variation_id;
                return (
                  <TouchableOpacity
                    key={plan.variation_id}
                    style={[styles.planCard, active && styles.planCardActive]}
                    onPress={() => setSelectedPlanKey(plan.variation_id)}
                  >
                    <View style={styles.planTextWrap}>
                      <Text style={styles.planName}>{plan.data_plan || plan.service_name}</Text>
                      <Text style={styles.planValidity}>{plan.service_name}</Text>
                    </View>
                    <Text style={styles.planPrice}>{formatNaira(plan.sell_price)}</Text>
                  </TouchableOpacity>
                );
              })}
              {!loadingPlans && filteredPlans.length === 0 ? (
                <Text style={styles.emptyText}>No data plans available for this network.</Text>
              ) : null}
            </View>
          </View>
        )}

        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Payment Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Network</Text>
            <Text style={styles.summaryValue}>{provider.label}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Phone</Text>
            <Text style={styles.summaryValue}>{phoneNumber || '—'}</Text>
          </View>
          {activeTab === 'airtime' ? (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Amount</Text>
              <Text style={styles.summaryValue}>{formatNaira(totalDue)}</Text>
            </View>
          ) : (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Plan</Text>
              <Text style={styles.summaryValue}>
                {selectedPlan ? `${selectedPlan.data_plan || selectedPlan.service_name}` : 'No plan selected'}
              </Text>
            </View>
          )}
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Due</Text>
            <Text style={styles.totalValue}>{formatNaira(totalDue)}</Text>
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, { backgroundColor: provider.color }]}
            onPress={handlePurchase}
            disabled={submitting || (activeTab === 'data' && loadingPlans)}
          >
            <Text style={styles.primaryButtonText}>
              {submitting ? 'Processing...' : purchaseLabel}
            </Text>
            <FontAwesome name="arrow-right" size={16} color={colors.onPrimary} />
          </TouchableOpacity>

          <Text style={styles.footerText}>
            {activeTab === 'airtime'
              ? 'Airtime is delivered through the VTU provider used by the backend.'
              : 'Data plans are fetched live from the backend and sold at the configured price.'}
          </Text>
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
    marginBottom: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceContainerLow,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandAvatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandLogo: {
    width: 46,
    height: 46,
    resizeMode: 'contain',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    backgroundColor: colors.tnxCard,
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
  },
  heroKicker: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    color: colors.secondary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    color: colors.primary,
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.onSurfaceVariant,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceContainerHigh,
    borderRadius: 18,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  segmentButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  segmentButtonActive: {
    backgroundColor: colors.secondaryContainer,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onSurfaceVariant,
  },
  segmentTextActive: {
    color: colors.onSecondaryContainer,
  },
  sectionCard: {
    backgroundColor: colors.tnxCard,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 14,
  },
  sectionAction: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 10,
    paddingBottom: 2,
  },
  providerCard: {
    width: 88,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  providerCardActive: {
    borderColor: colors.secondary,
  },
  providerLogoWrap: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: colors.surfaceContainerLowest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    overflow: 'hidden',
  },
  providerLogo: {
    width: 34,
    height: 34,
    resizeMode: 'contain',
  },
  providerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
    textAlign: 'center',
  },
  providerLabelActive: {
    color: colors.primary,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    color: colors.onBackground,
    fontSize: 15,
  },
  amountInputWrap: {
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
  planList: {
    gap: 10,
  },
  planCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planCardActive: {
    borderColor: colors.secondary,
    backgroundColor: 'rgba(11, 59, 143, 0.06)',
  },
  planTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  planName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.onBackground,
    marginBottom: 4,
  },
  planValidity: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  planPrice: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  emptyText: {
    fontSize: 13,
    color: colors.onSurfaceVariant,
    fontStyle: 'italic',
  },
  summaryCard: {
    backgroundColor: colors.tnxCard,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    padding: 18,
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
    marginBottom: 12,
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
  divider: {
    height: 1,
    backgroundColor: colors.outlineVariant,
    marginVertical: 8,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  totalLabel: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.primary,
  },
  totalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.secondary,
  },
  primaryButton: {
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  primaryButtonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    color: colors.onSurfaceVariant,
    marginTop: 12,
  },
});
