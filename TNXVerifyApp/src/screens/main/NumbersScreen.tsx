import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  SafeAreaView,
  TextInput,
  Image,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import AppBackdrop from '../../components/AppBackdrop';
import BrandLogo from '../../components/BrandLogo';
import { colors } from '../../styles/theme';

type ProviderId = 'Smile' | 'Spectranet' | 'Swift' | 'Starlink';
type PlanId = 'unlimited' | 'priority' | 'weekly';

type ProviderOption = {
  id: ProviderId;
  label: string;
  badge: string;
  tint: string;
  textColor: string;
};

type PlanOption = {
  id: PlanId;
  title: string;
  description: string;
  price: string;
  icon: string;
};

const providers: ProviderOption[] = [
  { id: 'Smile', label: 'Smile', badge: 'S', tint: '#ffffff', textColor: colors.primary },
  { id: 'Spectranet', label: 'Spectranet', badge: 'SP', tint: '#ffffff', textColor: colors.primary },
  { id: 'Swift', label: 'Swift', badge: 'SW', tint: '#ffffff', textColor: colors.primary },
  { id: 'Starlink', label: 'Starlink', badge: 'ST', tint: colors.secondaryContainer, textColor: colors.primary },
];

const plans: PlanOption[] = [
  { id: 'unlimited', title: 'Unlimited Monthly', description: 'Valid for 30 Days', price: '₦38,000', icon: 'wifi' },
  { id: 'priority', title: '100GB Priority Data', description: 'Valid for 30 Days', price: '₦22,500', icon: 'database' },
  { id: 'weekly', title: 'Lite Weekly (25GB)', description: 'Valid for 7 Days', price: '₦8,000', icon: 'bolt' },
];

const NumbersScreen: React.FC = () => {
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('Smile');
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('weekly');
  const [accountId, setAccountId] = useState('');

  const handleProceed = () => {
    if (!accountId.trim()) {
      Alert.alert('Missing account ID', 'Enter the account or user ID first.');
      return;
    }

    const plan = plans.find((item) => item.id === selectedPlan);
    Alert.alert(
      'Proceed to Payment',
      `Provider: ${selectedProvider}\nAccount ID: ${accountId.trim()}\nPlan: ${plan?.title || 'Selected plan'}`
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AppBackdrop variant="dashboard" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => Alert.alert('Navigation', 'Back action can be wired if you want this screen to return to the previous view.')}
          >
            <FontAwesome name="arrow-left" size={18} color={colors.primary} />
          </TouchableOpacity>

          <View style={styles.brandRow}>
            <View style={styles.brandAvatar}>
              <BrandLogo size={64} style={styles.brandLogo} />
            </View>
            <Text style={styles.brandTitle}>PaySwift</Text>
          </View>

          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => Alert.alert('Profile', 'Notifications panel is not wired yet.')}
          >
            <Text style={styles.profileBadge}>TN</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.heroSection}>
          <Text style={styles.heroTitle}>Internet & Broadband</Text>
          <Text style={styles.heroSubtitle}>Fast, clean top-up for data and broadband services.</Text>
        </View>

        <View style={styles.cardShell}>
          <Text style={styles.sectionLabel}>Select Provider</Text>
          <View style={styles.providerGrid}>
            {providers.map((provider) => {
              const isActive = selectedProvider === provider.id;
              return (
                <TouchableOpacity
                  key={provider.id}
                  style={styles.providerButton}
                  onPress={() => setSelectedProvider(provider.id)}
                >
                  <View
                    style={[
                      styles.providerLogoWrap,
                      isActive && styles.providerLogoWrapActive,
                    ]}
                  >
                    <Text style={[styles.providerBadge, { color: provider.textColor }]}>{provider.badge}</Text>
                  </View>
                  <Text style={[styles.providerLabel, isActive && styles.providerLabelActive]}>
                    {provider.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.cardShell}>
          <Text style={styles.sectionLabel}>Account Details</Text>
          <View style={styles.inputBlock}>
            <Text style={styles.inputLabel}>Account/User ID</Text>
            <View style={styles.inputWrap}>
              <TextInput
                style={styles.input}
                placeholder="Enter ID e.g. 1234567890"
                placeholderTextColor={colors.onSurfaceVariant}
                value={accountId}
                onChangeText={setAccountId}
                keyboardType="default"
                autoCapitalize="none"
              />
              <FontAwesome name="address-book" size={18} color={colors.onSurfaceVariant} />
            </View>
          </View>
        </View>

        <View style={styles.planHeaderRow}>
          <Text style={styles.sectionLabel}>Available Plans</Text>
          <TouchableOpacity onPress={() => Alert.alert('Filter', 'Plan filtering is not wired yet.')}>
            <Text style={styles.filterText}>Filter</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.planList}>
          {plans.map((plan) => {
            const isSelected = selectedPlan === plan.id;
            return (
              <TouchableOpacity
                key={plan.id}
                style={[
                  styles.planCard,
                  isSelected && styles.planCardSelected,
                ]}
                onPress={() => setSelectedPlan(plan.id)}
              >
                <View style={styles.planLeft}>
                  <View style={styles.planIconWrap}>
                    <FontAwesome
                      name={plan.icon as any}
                      size={18}
                      color={isSelected ? colors.secondary : colors.primary}
                    />
                  </View>
                  <View>
                    <Text style={styles.planTitle}>{plan.title}</Text>
                    <Text style={styles.planSubtitle}>{plan.description}</Text>
                  </View>
                </View>
                <View style={styles.planRight}>
                  <Text style={styles.planPrice}>{plan.price}</Text>
                  <View style={[styles.radioOuter, isSelected && styles.radioOuterActive]}>
                    <View style={[styles.radioInner, isSelected && styles.radioInnerActive]} />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>

      <View style={styles.floatingFooter}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryCopy}>
            <Text style={styles.summaryLabel}>Total Amount</Text>
            <Text style={styles.summaryValue}>
              {plans.find((item) => item.id === selectedPlan)?.price || '₦0'}
            </Text>
          </View>
          <TouchableOpacity style={styles.payButton} onPress={handleProceed}>
            <Text style={styles.payButtonText}>Proceed to Pay</Text>
            <FontAwesome name="arrow-right" size={16} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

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
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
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
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBadge: {
    color: colors.primaryFixed,
    fontWeight: '800',
    fontSize: 14,
  },
  heroSection: {
    marginBottom: 18,
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 16,
    lineHeight: 24,
    color: colors.onSurfaceVariant,
  },
  cardShell: {
    backgroundColor: colors.tnxCard,
    borderRadius: 24,
    padding: 18,
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onSurfaceVariant,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 14,
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  providerButton: {
    width: '23%',
    minWidth: 72,
    alignItems: 'center',
    marginBottom: 8,
  },
  providerLogoWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  providerLogoWrapActive: {
    borderColor: colors.secondary,
    backgroundColor: 'rgba(11, 59, 143, 0.08)',
  },
  providerBadge: {
    fontSize: 14,
    fontWeight: '800',
  },
  providerLabel: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    fontWeight: '600',
  },
  providerLabelActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  inputBlock: {
    gap: 10,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.onSurfaceVariant,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    backgroundColor: colors.surfaceContainerLowest,
    borderRadius: 18,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: colors.onBackground,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.secondary,
  },
  planList: {
    gap: 12,
  },
  planCard: {
    backgroundColor: colors.tnxCard,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  planCardSelected: {
    borderColor: colors.secondary,
    backgroundColor: 'rgba(11, 59, 143, 0.05)',
  },
  planLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 12,
  },
  planIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  planTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.onBackground,
    marginBottom: 4,
  },
  planSubtitle: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
  },
  planRight: {
    alignItems: 'flex-end',
    gap: 10,
  },
  planPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.primary,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: colors.secondary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'transparent',
  },
  radioInnerActive: {
    backgroundColor: colors.secondary,
  },
  bottomSpace: {
    height: 20,
  },
  floatingFooter: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
  },
  summaryCard: {
    backgroundColor: colors.tnxCard,
    borderRadius: 24,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 8,
  },
  summaryCopy: {
    flex: 1,
    paddingRight: 12,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.primary,
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  payButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
});

export default NumbersScreen;
