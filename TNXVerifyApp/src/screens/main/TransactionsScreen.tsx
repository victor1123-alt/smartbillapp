import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import ApiService, { TransactionData } from '../../services/ApiService';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { colors } from '../../styles/theme';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import AppBackdrop from '../../components/AppBackdrop';
import { formatNaira } from '../../utils/currency';

const TransactionsScreen: React.FC = () => {
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const navigation = useNavigation<any>();

  const loadTransactions = async () => {
    try {
      setErrorMessage(null);
      const data = await ApiService.getTransactions();
      setTransactions(data);
    } catch (error) {
      console.error('Load transactions error:', error);
      setErrorMessage(ApiService.formatError(error, 'Unable to load transactions.'));
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTransactions();
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadTransactions();
    }, [])
  );

  const filteredTransactions = transactions.filter((transaction) => {
    if (filter === 'all') return true;
    if (filter === 'credit') return transaction.amount > 0;
    if (filter === 'debit') return transaction.amount < 0;
    return true;
  });

  const getTransactionIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'recharge':
        return 'credit-card';
      case 'purchase':
      case 'airtime':
        return 'mobile';
      case 'data':
        return 'wifi';
      case 'electricity':
        return 'bolt';
      case 'betting':
      case 'betting top up':
        return 'trophy';
      case 'refund':
        return 'reply';
      case 'fee':
        return 'money';
      case 'wallet':
        return 'money';
      default:
        return 'file-text';
    }
  };

  const getAmountColor = (amount: number) => {
    return amount > 0 ? '#10b981' : '#ef4444';
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading transactions...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppBackdrop variant="dashboard" />
      {/* Filter Tabs */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterText, filter === 'all' && styles.filterTextActive]}>
            All
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'credit' && styles.filterTabActive]}
          onPress={() => setFilter('credit')}
        >
          <Text style={[styles.filterText, filter === 'credit' && styles.filterTextActive]}>
            Credits
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterTab, filter === 'debit' && styles.filterTabActive]}
          onPress={() => setFilter('debit')}
        >
          <Text style={[styles.filterText, filter === 'debit' && styles.filterTextActive]}>
            Debits
          </Text>
        </TouchableOpacity>
      </View>

      {errorMessage ? (
        <View style={styles.errorBanner}>
          <View style={styles.errorIcon}>
            <FontAwesome name="exclamation-triangle" size={16} color="#fff" />
          </View>
          <View style={styles.errorCopy}>
            <Text style={styles.errorTitle}>Couldn’t load transactions</Text>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadTransactions();
            }}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {filteredTransactions.length > 0 ? (
          filteredTransactions.map((transaction) => (
            <TouchableOpacity
              key={transaction.id}
              style={styles.transactionCard}
              activeOpacity={0.88}
              onPress={() => navigation.navigate('Receipt', { transaction })}
            >
              <View style={styles.transactionIcon}>
                <FontAwesome name={getTransactionIcon(transaction.type)} size={20} color={colors.primary} />
              </View>
              <View style={styles.transactionInfo}>
                <Text style={styles.transactionType}>
                  {transaction.type.charAt(0).toUpperCase() + transaction.type.slice(1)}
                </Text>
                <Text style={styles.transactionDescription}>
                  {transaction.description}
                </Text>
                <Text style={styles.transactionDate}>
                  {new Date(transaction.date).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
              <View style={styles.transactionAmount}>
                <Text style={[styles.amountText, { color: getAmountColor(transaction.amount) }]}>
                  {transaction.amount > 0 ? '+' : ''}{formatNaira(Math.abs(transaction.amount))}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: getStatusColor(transaction.status) },
                  ]}
                >
                  <Text style={styles.statusText}>{transaction.status}</Text>
                </View>
                <Text style={styles.receiptLink}>View receipt</Text>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={styles.emptyTitle}>No Transactions</Text>
            <Text style={styles.emptyText}>
              {filter === 'all'
                ? 'You haven\'t made any transactions yet'
                : `No ${filter} transactions found`
              }
            </Text>
          </View>
        )}

        {/* Transaction Summary */}
        {transactions.length > 0 && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Summary</Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>
                  {formatNaira(transactions
                    .filter(t => t.amount > 0)
                    .reduce((sum, t) => sum + t.amount, 0)
                  )}
                </Text>
                <Text style={styles.summaryLabel}>Total Credits</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryValue}>
                  {formatNaira(Math.abs(
                    transactions
                      .filter(t => t.amount < 0)
                      .reduce((sum, t) => sum + t.amount, 0)
                  ))}
                </Text>
                <Text style={styles.summaryLabel}>Total Debits</Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryValue, {
                  color: transactions.reduce((sum, t) => sum + t.amount, 0) >= 0 ? '#10b981' : '#ef4444'
                }]}>
                  {formatNaira(transactions
                    .reduce((sum, t) => sum + t.amount, 0)
                  )}
                </Text>
                <Text style={styles.summaryLabel}>Net Balance</Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const getStatusColor = (status: string) => {
  switch (status.toLowerCase()) {
    case 'completed':
    case 'success':
      return '#10b981';
    case 'pending':
      return '#f59e0b';
    case 'failed':
    case 'cancelled':
      return '#ef4444';
    default:
      return '#6b7280';
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.onSurfaceVariant,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  errorIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
  },
  errorCopy: {
    flex: 1,
  },
  errorTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  errorText: {
    color: colors.onSurfaceVariant,
    fontSize: 13,
    lineHeight: 18,
  },
  retryText: {
    color: colors.secondary,
    fontWeight: '800',
    marginTop: 4,
  },
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: colors.tnxCard,
    margin: 20,
    borderRadius: 8,
    padding: 4,
  },
  filterTab: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
    borderRadius: 6,
  },
  filterTabActive: {
    backgroundColor: colors.primary,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.tnxMuted,
  },
  filterTextActive: {
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  transactionCard: {
    backgroundColor: colors.tnxCard,
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  transactionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  iconText: {
    fontSize: 20,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionType: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.tnxText,
    marginBottom: 4,
  },
  transactionDescription: {
    fontSize: 14,
    color: colors.tnxMuted,
    marginBottom: 2,
  },
  transactionDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
  transactionAmount: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  receiptLink: {
    marginTop: 6,
    color: colors.secondary,
    fontSize: 11,
    fontWeight: '700',
  },
  emptyState: {
    alignItems: 'center',
    padding: 40,
    marginHorizontal: 20,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: '#fff',
    margin: 20,
    borderRadius: 12,
    padding: 20,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#0b3b8f',
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
});

export default TransactionsScreen;
