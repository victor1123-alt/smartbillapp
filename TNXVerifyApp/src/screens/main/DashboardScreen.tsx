import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import ApiService, { User, NumberData, TransactionData } from '../../services/ApiService';
import AppBackdrop from '../../components/AppBackdrop';
import { resolveTheme, useThemeMode } from '../../styles/theme';
import { formatNaira } from '../../utils/currency';

type RootStackParamList = {
  MainTabs: undefined;
  Airtime: undefined;
  Data: undefined;
  Electricity: undefined;
  APITools: undefined;
  FAQ: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const actionItems = [
  { label: 'Airtime', icon: 'mobile' },
  { label: 'Data', icon: 'signal' },
  { label: 'Electricity', icon: 'bolt' },
  { label: 'Cable TV', icon: 'tv' },
  { label: 'Internet', icon: 'wifi' },
  { label: 'Virtual No.', icon: 'phone' },
  { label: 'Betting', icon: 'trophy' },
  { label: 'More', icon: 'ellipsis-h' },
] as const;

const summaryCards = [
  { title: 'History', subtitle: 'Recent activity', icon: 'history' },
  { title: 'Cards', subtitle: 'Manage wallet cards', icon: 'credit-card' },
  { title: 'P2P', subtitle: 'Send and receive', icon: 'exchange' },
] as const;

const DashboardScreen: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<number>(0);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [activeNumbers, setActiveNumbers] = useState<NumberData[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation<NavigationProp>();
  const { width } = useWindowDimensions();
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);
  const styles = createStyles(theme);
  const isCompact = width <= 360;

  useEffect(() => {
    const loadBalancePreference = async () => {
      try {
        const stored = await AsyncStorage.getItem('balanceVisible');
        if (stored !== null) setBalanceVisible(stored === 'true');
      } catch (error) {
        console.warn('Unable to load balance visibility preference', error);
      }
    };

    loadBalancePreference();
  }, []);

  useEffect(() => {
    const unsubscribe = ApiService.onBalanceChange((nextBalance) => {
      setBalance(nextBalance);
    });

    return unsubscribe;
  }, []);

  const handleActionPress = (label: string) => {
    switch (label) {
      case 'Airtime':
        navigation.navigate('Airtime' as any);
        break;
      case 'Data':
        navigation.navigate('Data' as any);
        break;
      case 'Cable TV':
        navigation.navigate('CableTV' as any);
        break;
      case 'Electricity':
        navigation.navigate('Electricity' as any);
        break;
      case 'Internet':
        navigation.navigate('MainTabs' as any, { screen: 'Numbers' });
        break;
      case 'Virtual No.':
        navigation.navigate('VirtualNo' as any);
        break;
      case 'Betting':
        navigation.navigate('Recharge' as any, { mode: 'betting' });
        break;
      case 'Recharge':
        navigation.navigate('Recharge' as any);
        break;
      case 'More':
        Alert.alert('Action', `${label} is coming soon.`);
        break;
      default:
        Alert.alert('Action', `${label} pressed.`);
    }
  };

  const handleToggleBalance = async () => {
    const nextVisible = !balanceVisible;
    setBalanceVisible(nextVisible);
    try {
      await AsyncStorage.setItem('balanceVisible', String(nextVisible));
    } catch (error) {
      console.warn('Unable to save balance visibility preference', error);
    }
  };

  const loadDashboardData = async () => {
    try {
      const userData = await AsyncStorage.getItem('userData');
      if (userData) setUser(JSON.parse(userData));

      const [balanceResponse, numbersResponse, transactionsResponse] = await Promise.all([
        ApiService.getBalance(),
        ApiService.getActiveNumbers(),
        ApiService.getTransactions(),
      ]);

      if (balanceResponse.success && typeof balanceResponse.balance === 'number') {
        setBalance(balanceResponse.balance);
      } else {
        setBalance(0);
      }

      setActiveNumbers(Array.isArray(numbersResponse) ? numbersResponse.slice(0, 3) : []);
      setRecentTransactions(Array.isArray(transactionsResponse) ? transactionsResponse.slice(0, 5) : []);
    } catch (error) {
      console.error('Dashboard data load error:', error);
      Alert.alert('Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  useFocusEffect(
    React.useCallback(() => {
      loadDashboardData();
    }, [])
  );

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await ApiService.logout();
            navigation.replace('Login' as any);
          } catch (error) {
            console.error('Logout error:', error);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.safeArea}>
        <AppBackdrop variant="dashboard" />
        <View style={styles.loadingState}>
          <BlurView intensity={70} tint={theme.mode === 'dark' ? 'dark' : 'light'} style={styles.loadingCard}>
            <FontAwesome name="spinner" size={20} color={theme.colors.secondary} />
            <Text style={styles.loadingText}>Refreshing your wallet</Text>
          </BlurView>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safeArea}>
      <AppBackdrop variant="dashboard" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.header}>
          <View style={styles.brandBlock}>
            <View style={styles.avatarWrap}>
              <FontAwesome name="user" size={18} color={theme.colors.primary} />
            </View>
            <View>
              <Text style={styles.brandLabel}>PaySwift</Text>
              <Text style={styles.brandSubtext}>Welcome back, {user?.name || 'User'}</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => Alert.alert('Notifications', 'No new notifications')}
          >
            <FontAwesome name="bell" size={18} color={theme.colors.onSurface} />
          </TouchableOpacity>
        </View>

        <BlurView intensity={80} tint={theme.mode === 'dark' ? 'dark' : 'light'} style={styles.walletCard}>
          <View style={styles.walletGlow} />
          <Text style={styles.walletLabel}>Total Balance</Text>
          <View style={styles.balanceRow}>
            <Text style={styles.balanceText}>
              {balanceVisible ? formatNaira(Number(balance || 0)) : '₦••••••'}
            </Text>
            <TouchableOpacity style={styles.visibilityButton} onPress={handleToggleBalance}>
              <FontAwesome
                name={balanceVisible ? 'eye' : 'eye-slash'}
                size={16}
                color={theme.colors.onPrimary}
              />
            </TouchableOpacity>
          </View>
          <View style={styles.walletActions}>
            <TouchableOpacity style={styles.walletActionPrimary} onPress={() => handleActionPress('Recharge')}>
              <FontAwesome name="plus-circle" size={16} color={theme.colors.onPrimary} />
              <Text style={styles.walletActionTextPrimary}>Add Money</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.walletActionSecondary} onPress={() => handleActionPress('Internet')}>
              <FontAwesome name="send" size={16} color={theme.colors.primary} />
              <Text style={styles.walletActionTextSecondary}>Transfer</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.walletStatsRow}>
            <View style={styles.walletStatItem}>
              <Text style={styles.walletStatValue}>{activeNumbers.length}</Text>
              <Text style={styles.walletStatLabel}>Active numbers</Text>
            </View>
            <View style={styles.walletStatItem}>
              <Text style={styles.walletStatValue}>{recentTransactions.length}</Text>
              <Text style={styles.walletStatLabel}>Recent payments</Text>
            </View>
            <View style={styles.walletStatItem}>
              <Text style={styles.walletStatValue}>5%</Text>
              <Text style={styles.walletStatLabel}>Rewards</Text>
            </View>
          </View>
        </BlurView>

        <View style={styles.sectionHeadRow}>
          <Text style={styles.sectionTitle}>Quick Services</Text>
          <TouchableOpacity onPress={() => Alert.alert('Services', 'Browse all services')}>
            <Text style={styles.sectionAction}>All services</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.quickGrid}>
          {actionItems.map((item) => (
            <TouchableOpacity key={item.label} style={styles.actionChip} onPress={() => handleActionPress(item.label)}>
              <View style={styles.actionIconWrap}>
                <FontAwesome
                  name={item.icon as any}
                  size={18}
                  color={theme.mode === 'dark' ? '#ffffff' : theme.colors.onPrimary}
                />
              </View>
              <Text style={styles.actionLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.dualCardsRow}>
          {summaryCards.map((card) => (
            <BlurView
              key={card.title}
              intensity={70}
              tint={theme.mode === 'dark' ? 'dark' : 'light'}
              style={styles.summaryCard}
            >
              <FontAwesome name={card.icon as any} size={18} color={theme.colors.primary} />
              <Text style={styles.summaryTitle}>{card.title}</Text>
              <Text style={styles.summarySubtitle}>{card.subtitle}</Text>
            </BlurView>
          ))}
        </View>

        <View style={styles.sectionHeadRow}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>
          <TouchableOpacity onPress={() => Alert.alert('Transactions', 'View all transactions')}>
            <Text style={styles.sectionAction}>View all</Text>
          </TouchableOpacity>
        </View>

        <BlurView intensity={70} tint={theme.mode === 'dark' ? 'dark' : 'light'} style={styles.transactionCard}>
          {recentTransactions.length > 0 ? (
            recentTransactions.map((transaction, index) => (
              <View key={transaction.id} style={[styles.transactionRow, index === recentTransactions.length - 1 && styles.transactionRowLast]}>
                <View style={styles.transactionIconWrap}>
                  <FontAwesome name="shopping-bag" size={16} color={theme.colors.onPrimary} />
                </View>
                <View style={styles.transactionCopy}>
                  <Text style={styles.transactionName}>{transaction.type}</Text>
                  <Text style={styles.transactionMeta}>{transaction.date}</Text>
                </View>
                <Text
                  style={[
                    styles.transactionAmount,
                    transaction.amount > 0 ? styles.amountPositive : styles.amountNegative,
                  ]}
                >
                  {transaction.amount > 0 ? '+' : ''}{formatNaira(Math.abs(transaction.amount))}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>No recent transactions</Text>
          )}
        </BlurView>

        <View style={styles.promoBanner}>
          <View style={styles.promoGlow} />
          <Text style={styles.promoBadge}>New Offer</Text>
          <Text style={styles.promoTitle}>Upgrade to Premium</Text>
          <Text style={styles.promoText}>
            Get zero-fee transfers and cashback on selected data purchases.
          </Text>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>PaySwift App v1.0.0</Text>
      </ScrollView>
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
    contentContainer: {
      paddingHorizontal: theme.spacing.containerMargin,
      paddingTop: 14,
      paddingBottom: 120,
    },
    loadingState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    loadingCard: {
      width: '78%',
      paddingVertical: 18,
      paddingHorizontal: 18,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHigh : 'rgba(11, 59, 143, 0.10)',
    },
    loadingText: {
      color: theme.colors.onSurface,
      fontSize: 14,
      fontFamily: 'Inter_600SemiBold',
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 18,
    },
    brandBlock: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    avatarWrap: {
      width: 46,
      height: 46,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    brandLabel: {
      color: theme.colors.primary,
      fontSize: 18,
      fontFamily: 'Inter_700Bold',
    },
    brandSubtext: {
      color: theme.colors.tnxMuted,
      marginTop: 2,
      fontSize: 13,
      fontFamily: 'Inter_500Medium',
    },
    iconButton: {
      width: 44,
      height: 44,
      borderRadius: 16,
      backgroundColor: theme.colors.surfaceContainerLow,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    walletCard: {
      borderRadius: 28,
      overflow: 'hidden',
      padding: 22,
      marginBottom: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHigh : 'rgba(11, 59, 143, 0.10)',
    },
    walletGlow: {
      position: 'absolute',
      right: -50,
      top: -60,
      width: 180,
      height: 180,
      borderRadius: 90,
      backgroundColor: theme.mode === 'dark' ? 'rgba(29, 116, 216, 0.22)' : 'rgba(29, 116, 216, 0.18)',
    },
    walletLabel: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 12,
      fontFamily: 'Inter_700Bold',
      textTransform: 'uppercase',
      letterSpacing: 1.2,
    },
    balanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 10,
      marginBottom: 18,
    },
    balanceText: {
      color: theme.colors.primary,
      fontSize: isCompactFont(36),
      fontFamily: theme.typography.display.fontFamily as string,
    },
    visibilityButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    walletActions: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 18,
    },
    walletActionPrimary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: 18,
      backgroundColor: theme.colors.primary,
    },
    walletActionSecondary: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 14,
      borderRadius: 18,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHigh : theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    walletActionTextPrimary: {
      color: theme.colors.onPrimary,
      fontFamily: 'Inter_700Bold',
    },
    walletActionTextSecondary: {
      color: theme.colors.primary,
      fontFamily: 'Inter_700Bold',
    },
    walletStatsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    walletStatItem: {
      flex: 1,
      borderRadius: 18,
      paddingVertical: 12,
      paddingHorizontal: 12,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainer : theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    walletStatValue: {
      color: theme.colors.primary,
      fontSize: 18,
      fontFamily: 'Inter_700Bold',
    },
    walletStatLabel: {
      color: theme.colors.tnxMuted,
      marginTop: 4,
      fontSize: 11,
      fontFamily: 'Inter_500Medium',
    },
    sectionHeadRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
      marginTop: 6,
    },
    sectionTitle: {
      color: theme.colors.primary,
      fontSize: 20,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    sectionAction: {
      color: theme.colors.secondary,
      fontSize: 13,
      fontFamily: 'Inter_600SemiBold',
    },
    quickGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: 18,
    },
    actionChip: {
      width: '23%',
      minWidth: 74,
      alignItems: 'center',
      marginBottom: 12,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 18,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHigh : 'rgba(11, 59, 143, 0.10)',
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
    },
    actionIconWrap: {
      width: 58,
      height: 58,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHighest : theme.colors.primary,
      borderWidth: 1,
      borderColor: theme.mode === 'dark' ? theme.colors.outlineVariant : 'rgba(255,255,255,0.12)',
      marginBottom: 8,
    },
    actionLabel: {
      color: theme.mode === 'dark' ? theme.colors.tnxMuted : theme.colors.onPrimary,
      fontSize: 11,
      fontFamily: 'Inter_600SemiBold',
      textAlign: 'center',
    },
    dualCardsRow: {
      flexDirection: 'row',
      gap: 12,
      marginBottom: 18,
    },
    summaryCard: {
      flex: 1,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHigh : 'rgba(11, 59, 143, 0.08)',
      minHeight: 112,
    },
    summaryTitle: {
      color: theme.colors.primary,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
      marginTop: 16,
      marginBottom: 4,
    },
    summarySubtitle: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      lineHeight: 18,
      fontFamily: 'Inter_400Regular',
    },
    transactionCard: {
      borderRadius: 24,
      padding: 14,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      backgroundColor: theme.mode === 'dark' ? theme.colors.surfaceContainerHigh : 'rgba(11, 59, 143, 0.08)',
      marginBottom: 18,
    },
    transactionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.surfaceVariant,
    },
    transactionRowLast: {
      borderBottomWidth: 0,
      paddingBottom: 4,
    },
    transactionIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
      marginRight: 12,
    },
    transactionCopy: {
      flex: 1,
    },
    transactionName: {
      color: theme.colors.tnxText,
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
    },
    transactionMeta: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      marginTop: 3,
      fontFamily: 'Inter_400Regular',
    },
    transactionAmount: {
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
    },
    amountPositive: {
      color: '#10b981',
    },
    amountNegative: {
      color: '#ef4444',
    },
    emptyText: {
      textAlign: 'center',
      color: theme.colors.tnxMuted,
      fontFamily: 'Inter_400Regular',
      paddingVertical: 16,
    },
    promoBanner: {
      borderRadius: 26,
      padding: 18,
      marginBottom: 18,
      backgroundColor: theme.mode === 'dark' ? theme.colors.primaryContainer : theme.colors.primary,
      overflow: 'hidden',
    },
    promoGlow: {
      position: 'absolute',
      right: -40,
      top: -30,
      width: 140,
      height: 140,
      borderRadius: 70,
      backgroundColor: theme.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.12)',
    },
    promoBadge: {
      alignSelf: 'flex-start',
      backgroundColor: theme.colors.secondary,
      color: theme.colors.onSecondary,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 6,
      overflow: 'hidden',
      fontSize: 11,
      fontFamily: 'Inter_700Bold',
      marginBottom: 10,
    },
    promoTitle: {
      color: '#ffffff',
      fontSize: 24,
      fontFamily: theme.typography.heading.fontFamily as string,
      marginBottom: 6,
    },
    promoText: {
      color: 'rgba(255,255,255,0.82)',
      fontSize: 14,
      lineHeight: 22,
      fontFamily: 'Inter_400Regular',
    },
    logoutButton: {
      borderRadius: 18,
      paddingVertical: 15,
      alignItems: 'center',
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      marginBottom: 12,
    },
    logoutText: {
      color: theme.colors.error,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    versionText: {
      textAlign: 'center',
      color: theme.colors.tnxMuted,
      fontSize: 12,
      fontFamily: 'Inter_400Regular',
      marginBottom: 10,
    },
  });

function isCompactFont(baseSize: number) {
  return baseSize;
}

export default DashboardScreen;
