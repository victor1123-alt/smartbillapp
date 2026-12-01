import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import { BlurView } from 'expo-blur';
import ApiService, { WalletFundingAccount } from '../../services/ApiService';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { WebView } from 'react-native-webview';
import AppBackdrop from '../../components/AppBackdrop';
import { resolveTheme } from '../../styles/theme';
import { formatNaira } from '../../utils/currency';

const presetAmounts = [1000, 5000, 10000, 25000];
const bettingPlatforms = ['Bet9ja', 'SportyBet', '1xBet', 'NaijaBet', 'BabaIjebu'];

const RechargeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const isBettingMode = String(route?.params?.mode || '').toLowerCase() === 'betting';
  const [amount, setAmount] = useState('1000');
  const [selectedMethod, setSelectedMethod] = useState('card');
  const [bettingPlatform, setBettingPlatform] = useState(bettingPlatforms[0]);
  const [bettingAccount, setBettingAccount] = useState('');
  const [loading, setLoading] = useState(false);
  const [balance, setBalance] = useState(0);
  const [showBankDetails, setShowBankDetails] = useState(false);
  const [fundingAccount, setFundingAccount] = useState<WalletFundingAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [checkoutReference, setCheckoutReference] = useState<string | null>(null);
  const [checkoutResolving, setCheckoutResolving] = useState(false);
  const scheme = useColorScheme();
  const theme = resolveTheme(scheme);
  const styles = createStyles(theme);

  useEffect(() => {
    const loadBalance = async () => {
      try {
        const response = await ApiService.refreshBalance();
        if (response.success) setBalance(response.balance);
      } catch (error) {
        console.warn('Unable to load balance', error);
      }
    };
    loadBalance();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (isBettingMode || selectedMethod !== 'bank_transfer' || !fundingAccount) return undefined;

      const refreshWalletBalance = () => {
        void ApiService.refreshBalance().catch((error) => {
          console.warn('Unable to refresh wallet balance after transfer', error);
        });
      };

      refreshWalletBalance();
      const intervalId = setInterval(refreshWalletBalance, 10000);
      return () => clearInterval(intervalId);
    }, [fundingAccount, isBettingMode, selectedMethod])
  );

  useEffect(() => {
    const unsubscribe = ApiService.onBalanceChange((nextBalance) => {
      setBalance(nextBalance);
    });

    return unsubscribe;
  }, []);

  const handleSelectAmount = (value: number) => {
    setAmount(value.toString());
    setFundingAccount(null);
  };
  const loadFundingAccount = async (requestedAmount?: number) => {
    setAccountLoading(true);
    try {
      const amountToFund = Number.isFinite(requestedAmount as number) ? Number(requestedAmount) : parseFloat(amount.replace(/,/g, ''));
      const response = await ApiService.getWalletFundingAccount(amountToFund, {
        purpose: isBettingMode ? 'betting' : 'wallet',
        platform: isBettingMode ? bettingPlatform : undefined,
        account_identifier: isBettingMode ? bettingAccount : undefined,
      });
      if (response.success && response.account) {
        setFundingAccount(response.account);
        setShowBankDetails(true);
      } else {
        Alert.alert('Bank transfer unavailable', response.message || 'Unable to load your dedicated account');
      }
    } catch (error) {
      console.error('Funding account error:', error);
      const details = (error as any)?.details;
      const backendMessage =
        details?.message ||
        details?.details?.message ||
        details?.error ||
        (typeof details === 'string' ? details : '') ||
        (error as Error)?.message ||
        'Unable to load your dedicated virtual account. Please try again.';
      Alert.alert('Error', backendMessage);
    } finally {
      setAccountLoading(false);
    }
  };

  const handleMethodPress = (method: string) => {
    setSelectedMethod(method);
    setShowBankDetails(method === 'bank_transfer');
    if (method === 'bank_transfer' && !fundingAccount) {
      void loadFundingAccount();
    }
  };

  const closeCheckout = async (shouldRefresh = false) => {
    setCheckoutVisible(false);
    setCheckoutUrl(null);
    setCheckoutReference(null);
    if (shouldRefresh) {
      try {
        await ApiService.refreshBalance();
      } catch (error) {
        console.warn('Unable to refresh balance after checkout', error);
      }
    }
  };

  const handleCheckoutNavigation = async (state: { url: string }) => {
    const nextUrl = state.url || '';
    if (!checkoutVisible || !nextUrl || checkoutResolving) {
      return;
    }

    if (nextUrl.includes('/api/recharge/paystack/done')) {
      setCheckoutResolving(true);
      try {
        const url = new URL(nextUrl);
        const status = url.searchParams.get('status');
        await closeCheckout(status === 'success');
        if (status === 'success') {
          Alert.alert('Success', isBettingMode ? 'Betting wallet funded successfully.' : 'Wallet funded successfully.');
          setAmount('1000');
          setSelectedMethod('card');
          setShowBankDetails(false);
          setBettingAccount('');
        } else if (status === 'failed') {
          Alert.alert('Payment not completed', 'The transaction did not complete successfully.');
        }
      } finally {
        setCheckoutResolving(false);
      }
    }
  };

  const handleRecharge = async () => {
    const numAmount = parseFloat(amount.replace(/,/g, ''));
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    if (!selectedMethod) {
      Alert.alert('Error', 'Please select a payment method');
      return;
    }

    if (selectedMethod === 'bank_transfer') {
      if (!fundingAccount) {
        await loadFundingAccount();
        return;
      }

      try {
        await ApiService.requeryWalletFundingAccount(fundingAccount.merchant_reference || fundingAccount.reference || undefined, isBettingMode ? 'fincra' : 'paystack');
      } catch {
        // A requery failure should not block the user from checking the account.
      }

      try {
        await ApiService.refreshBalance();
      } catch {
        // Ignore refresh failures; the balance will update once the webhook lands.
      }

      Alert.alert('Transfer status checked', 'If the deposit is confirmed, your wallet balance will update automatically.');
      return;
    }

    setLoading(true);
    try {
      const response = await ApiService.recharge(numAmount, selectedMethod, {
        purpose: isBettingMode ? 'betting' : 'wallet',
        platform: isBettingMode ? bettingPlatform : undefined,
        account_identifier: isBettingMode ? bettingAccount : undefined,
      });
      const paymentUrl = response.payment_url || response.authorization_url;

      if (paymentUrl) {
        setCheckoutReference(response.reference || null);
        setCheckoutUrl(paymentUrl);
        setCheckoutVisible(true);
        return;
      }

      if (response.success) {
        await ApiService.refreshBalance();
        Alert.alert('Success', isBettingMode ? 'Betting wallet funded successfully.' : 'Wallet funded successfully.');
        setAmount('1000');
        setBettingAccount('');
        setFundingAccount(null);
      } else {
        Alert.alert('Recharge Failed', ApiService.describeFailure(response, 'Failed to initiate recharge'));
      }
    } catch (error) {
      console.error('Recharge error:', error);
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <AppBackdrop variant="form" />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerButton} onPress={() => navigation.navigate('Dashboard')}>
            <FontAwesome name="arrow-left" size={18} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isBettingMode ? 'Betting' : 'Add Money'}</Text>
          <View style={styles.avatarShell}>
            <FontAwesome name={isBettingMode ? 'trophy' : 'credit-card'} size={18} color={theme.colors.primary} />
          </View>
        </View>

        <BlurView intensity={theme.mode === 'dark' ? 44 : 88} tint={theme.mode === 'dark' ? 'dark' : 'light'} style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Current Balance</Text>
          <Text style={styles.balanceAmount}>{formatNaira(balance)}</Text>
        </BlurView>

        {isBettingMode ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Betting Details</Text>
            <View style={styles.modeCard}>
              <Text style={styles.modeTitle}>Tell us where the funds should go</Text>
              <Text style={styles.modeSubtitle}>
                Add the betting platform and account name so we can keep the record clean.
              </Text>
              <View style={styles.chipRow}>
                {bettingPlatforms.map((platform) => (
                  <TouchableOpacity
                    key={platform}
                    style={[styles.presetChip, bettingPlatform === platform && styles.presetChipActive]}
                    onPress={() => setBettingPlatform(platform)}
                  >
                    <Text style={[styles.presetText, bettingPlatform === platform && styles.presetTextActive]}>
                      {platform}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.accountField}>
                <Text style={styles.accountLabel}>Betting account / username</Text>
                <TextInput
                  style={styles.accountInput}
                  value={bettingAccount}
                  onChangeText={setBettingAccount}
                  placeholder="Enter betting username or phone number"
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                  autoCapitalize="none"
                />
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{isBettingMode ? 'Bet Amount' : 'Enter Amount'}</Text>
          <View style={styles.amountInputWrapper}>
            <Text style={styles.currencyPrefix}>₦</Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={(value) => {
                  setAmount(value.replace(/[^0-9.,]/g, ''));
                  setFundingAccount(null);
                }}
                placeholder="1,000"
                placeholderTextColor={theme.colors.onSurfaceVariant}
                keyboardType="decimal-pad"
              />
          </View>
          <View style={styles.chipRow}>
            {presetAmounts.map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[styles.presetChip, amount === preset.toString() && styles.presetChipActive]}
                onPress={() => handleSelectAmount(preset)}
              >
                <Text style={[styles.presetText, amount === preset.toString() && styles.presetTextActive]}>
                  ₦{preset.toLocaleString()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionHeading}>{isBettingMode ? 'Funding Method' : 'Payment Method'}</Text>
          <TouchableOpacity
            style={[
              styles.methodCard,
              selectedMethod === 'bank_transfer' && styles.methodCardSelected,
            ]}
            onPress={() => handleMethodPress('bank_transfer')}
          >
            <View style={[styles.methodIcon, { backgroundColor: theme.colors.primaryFixed }]}>
              <FontAwesome name="bank" size={18} color={theme.colors.onPrimaryFixed} />
            </View>
            <View style={styles.methodCopy}>
              <Text style={styles.methodTitle}>Bank Transfer</Text>
              <Text style={styles.methodSubtitle}>
                {isBettingMode ? 'Dedicated Fincra account for betting funding' : 'Your dedicated Paystack bank account'}
              </Text>
            </View>
            <FontAwesome name={showBankDetails ? 'chevron-up' : 'chevron-down'} size={18} color={theme.colors.onSurfaceVariant} />
          </TouchableOpacity>

          {showBankDetails && selectedMethod === 'bank_transfer' && (
            <View style={styles.bankDetails}>
              {accountLoading && !fundingAccount ? (
                <View style={styles.loaderRow}>
                  <ActivityIndicator color={theme.colors.primary} />
                  <Text style={styles.loaderText}>Creating your dedicated account...</Text>
                </View>
              ) : fundingAccount ? (
                <>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Bank Name</Text>
                    <Text style={styles.detailValue}>{fundingAccount.bank_name}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Account Number</Text>
                    <Text style={styles.detailValue}>{fundingAccount.account_number}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Account Name</Text>
                    <Text style={styles.detailValue}>{fundingAccount.account_name}</Text>
                  </View>
                  {fundingAccount.merchant_reference ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Reference</Text>
                      <Text style={styles.detailValue}>{fundingAccount.merchant_reference}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.bankHint}>
                    Transfer exactly the amount you want to add. Your wallet updates automatically after the transfer is confirmed.
                  </Text>
                </>
              ) : (
                <Text style={styles.bankHint}>Tap the bank transfer option again if your dedicated account does not appear immediately.</Text>
              )}
            </View>
          )}

          <TouchableOpacity style={[styles.methodCard, selectedMethod === 'card' && styles.methodCardSelected]} onPress={() => handleMethodPress('card')}>
            <View style={[styles.methodIcon, { backgroundColor: theme.colors.secondaryContainer }]}>
              <FontAwesome name="credit-card" size={18} color={theme.colors.primary} />
            </View>
            <View style={styles.methodCopy}>
              <Text style={styles.methodTitle}>Credit / Debit Card</Text>
              <Text style={styles.methodSubtitle}>Checkout opens in a secure in-app webview</Text>
            </View>
            <FontAwesome name="chevron-right" size={18} color={theme.colors.onSurfaceVariant} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.methodCard, selectedMethod === 'ussd' && styles.methodCardSelected]} onPress={() => handleMethodPress('ussd')}>
            <View style={[styles.methodIcon, { backgroundColor: theme.colors.primaryFixed }]}>
              <FontAwesome name="phone" size={18} color={theme.colors.primary} />
            </View>
            <View style={styles.methodCopy}>
              <Text style={styles.methodTitle}>USSD Code</Text>
              <Text style={styles.methodSubtitle}>Coming soon</Text>
            </View>
            <FontAwesome name="chevron-right" size={18} color={theme.colors.onSurfaceVariant} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[styles.ctaButton, (loading || !selectedMethod) && styles.ctaButtonDisabled]} onPress={handleRecharge} disabled={loading || !selectedMethod}>
          <Text style={styles.ctaText}>
            {loading
              ? 'Processing...'
              : selectedMethod === 'bank_transfer'
                ? 'Check Transfer Status'
                : isBettingMode
                  ? 'Fund Betting Wallet'
                  : 'Proceed to Pay'}
          </Text>
          <FontAwesome name="arrow-right" size={16} color={theme.colors.onPrimary} />
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={checkoutVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => void closeCheckout(false)}>
        <View style={styles.checkoutContainer}>
          <View style={styles.checkoutHeader}>
            <View>
              <Text style={styles.checkoutTitle}>{isBettingMode ? 'Betting Checkout' : 'Paystack Checkout'}</Text>
              <Text style={styles.checkoutSubtitle}>
                {checkoutReference ? `Reference ${checkoutReference}` : 'Complete your card payment securely'}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={() => void closeCheckout(false)}>
              <FontAwesome name="times" size={18} color={theme.colors.onSurface} />
            </TouchableOpacity>
          </View>
          <View style={styles.checkoutWebviewShell}>
            {checkoutUrl ? (
              <WebView
                source={{ uri: checkoutUrl }}
                onNavigationStateChange={handleCheckoutNavigation}
                startInLoadingState
                renderLoading={() => (
                  <View style={styles.webLoading}>
                    <ActivityIndicator color={theme.colors.primary} />
                    <Text style={styles.webLoadingText}>Loading secure checkout...</Text>
                  </View>
                )}
              />
            ) : (
              <View style={styles.webLoading}>
                <ActivityIndicator color={theme.colors.primary} />
                <Text style={styles.webLoadingText}>Preparing checkout...</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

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
      paddingBottom: 40,
      paddingHorizontal: 20,
      paddingTop: 16,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 22,
    },
    headerButton: {
      width: 44,
      height: 44,
      borderRadius: 16,
      backgroundColor: theme.colors.surfaceContainerLow,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    headerTitle: {
      color: theme.colors.primary,
      fontSize: 22,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    avatarShell: {
      width: 44,
      height: 44,
      borderRadius: 16,
      backgroundColor: theme.colors.surfaceContainerLow,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    balanceCard: {
      marginBottom: 22,
      borderRadius: 28,
      paddingHorizontal: 18,
      paddingVertical: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: 'transparent',
      overflow: 'hidden',
    },
    balanceLabel: {
      color: theme.colors.onSurfaceVariant,
      textTransform: 'uppercase',
      letterSpacing: 1.1,
      fontSize: 12,
      fontFamily: 'Inter_700Bold',
      marginBottom: 8,
    },
    balanceAmount: {
      color: theme.colors.primary,
      fontSize: 36,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    section: {
      marginBottom: 22,
    },
    sectionLabel: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
      marginBottom: 12,
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    amountInputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 22,
      backgroundColor: theme.colors.surfaceContainerLowest,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      paddingVertical: 18,
      paddingHorizontal: 18,
    },
    currencyPrefix: {
      marginRight: 12,
      fontSize: 28,
      fontFamily: theme.typography.heading.fontFamily as string,
      color: theme.colors.primary,
    },
    amountInput: {
      flex: 1,
      fontSize: 28,
      color: theme.colors.onBackground,
      fontFamily: 'Inter_600SemiBold',
    },
    modeCard: {
      backgroundColor: theme.colors.surfaceContainerLowest,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    modeTitle: {
      color: theme.colors.primary,
      fontSize: 16,
      fontFamily: 'Inter_700Bold',
      marginBottom: 6,
    },
    modeSubtitle: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: 'Inter_400Regular',
      marginBottom: 14,
    },
    accountField: {
      marginTop: 12,
    },
    accountLabel: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 12,
      marginBottom: 8,
      fontFamily: 'Inter_600SemiBold',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    accountInput: {
      minHeight: 52,
      borderRadius: 18,
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: theme.colors.surfaceContainerLow,
      color: theme.colors.onBackground,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      fontSize: 15,
      fontFamily: 'Inter_500Medium',
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginTop: 16,
    },
    presetChip: {
      backgroundColor: theme.colors.surfaceContainerLowest,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      borderRadius: 999,
      paddingVertical: 12,
      paddingHorizontal: 18,
    },
    presetChipActive: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    presetText: {
      color: theme.colors.onBackground,
      fontSize: 14,
      fontFamily: 'Inter_600SemiBold',
    },
    presetTextActive: {
      color: theme.colors.onPrimary,
    },
    sectionHeading: {
      fontSize: 22,
      color: theme.colors.primary,
      fontFamily: theme.typography.heading.fontFamily as string,
      marginBottom: 16,
    },
    methodCard: {
      backgroundColor: theme.colors.tnxCard,
      borderRadius: 24,
      padding: 18,
      marginBottom: 14,
      borderWidth: 1,
      borderColor: 'transparent',
      flexDirection: 'row',
      alignItems: 'center',
    },
    methodCardSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
    methodIcon: {
      width: 52,
      height: 52,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 14,
    },
    methodCopy: {
      flex: 1,
    },
    methodTitle: {
      fontSize: 16,
      color: theme.colors.primary,
      fontFamily: 'Inter_700Bold',
      marginBottom: 4,
    },
    methodSubtitle: {
      fontSize: 13,
      color: theme.colors.tnxMuted,
      fontFamily: 'Inter_400Regular',
    },
    bankDetails: {
      marginTop: 0,
      marginBottom: 14,
      backgroundColor: theme.colors.surfaceContainerLowest,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    loaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    loaderText: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 13,
      fontFamily: 'Inter_500Medium',
    },
    detailRow: {
      marginBottom: 12,
    },
    detailLabel: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 12,
      marginBottom: 6,
      fontFamily: 'Inter_600SemiBold',
    },
    detailValueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    detailValue: {
      color: theme.colors.primary,
      fontFamily: 'Inter_700Bold',
      fontSize: 15,
    },
    bankHint: {
      marginTop: 4,
      color: theme.colors.onSurfaceVariant,
      fontSize: 13,
      lineHeight: 19,
      fontFamily: 'Inter_400Regular',
    },
    ctaButton: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.colors.primaryContainer,
      borderRadius: 22,
      paddingVertical: 18,
      marginBottom: 20,
      gap: 10,
    },
    ctaButtonDisabled: {
      opacity: 0.6,
    },
    ctaText: {
      color: theme.colors.onPrimary,
      fontSize: 16,
      fontFamily: 'Inter_700Bold',
    },
    checkoutContainer: {
      flex: 1,
      backgroundColor: theme.colors.background,
      paddingTop: 16,
      paddingHorizontal: 16,
      paddingBottom: 16,
    },
    checkoutHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    checkoutTitle: {
      color: theme.colors.primary,
      fontSize: 22,
      fontFamily: theme.typography.heading.fontFamily as string,
      marginBottom: 4,
    },
    checkoutSubtitle: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 13,
      fontFamily: 'Inter_400Regular',
    },
    closeButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    checkoutWebviewShell: {
      flex: 1,
      borderRadius: 24,
      overflow: 'hidden',
      backgroundColor: theme.colors.surfaceContainerLowest,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    webLoading: {
      flex: 1,
      minHeight: 280,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
    },
    webLoadingText: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 14,
      fontFamily: 'Inter_500Medium',
    },
  });

export default RechargeScreen;
