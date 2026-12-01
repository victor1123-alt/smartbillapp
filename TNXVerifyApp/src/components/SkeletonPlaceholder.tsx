import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { colors } from '../styles/theme';

// Neutral grey palette for skeleton placeholders
const PLACEHOLDER_LIGHT = '#e6e9ee';
const PLACEHOLDER = '#d1d5db';
const PLACEHOLDER_CARD = '#f3f4f6';

const Shimmer = ({ style }: { style?: any }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, [anim]);

  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return <Animated.View style={[styles.shimmer, style, { opacity }]} />;
};

const SkeletonPlaceholder: React.FC = () => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar} />
        <View style={styles.headerText}>
          <View style={styles.lineShort} />
          <View style={styles.lineLong} />
        </View>
      </View>

      <View style={styles.walletCard}>
        <View style={styles.walletTop}>
          <View style={styles.lineShort} />
          <View style={styles.iconPlaceholder} />
        </View>
        <View style={[styles.lineLong, { height: 32, marginTop: 8 }]} />
        <View style={styles.walletButtonsRow}>
          <View style={styles.buttonPlaceholder} />
          <View style={styles.buttonPlaceholder} />
        </View>
      </View>

      <View style={styles.actionsRow}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={styles.actionItem}>
            <View style={styles.actionCircle} />
            <View style={styles.lineShort} />
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <View style={styles.lineShort} />
          <View style={styles.lineShort} />
        </View>
        {Array.from({ length: 3 }).map((_, i) => (
          <View key={i} style={styles.transactionRow}>
            <View style={styles.txIcon} />
            <View style={styles.txTextCol}>
              <View style={styles.lineShort} />
              <View style={styles.lineLong} />
            </View>
            <View style={styles.lineShort} />
          </View>
        ))}
      </View>

      <View style={styles.promo}>
        <View style={styles.promoInner} />
      </View>

      <Shimmer style={styles.globalShimmer} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { padding: 20 },
  shimmer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  globalShimmer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: PLACEHOLDER_LIGHT },
  headerText: { marginLeft: 12, flex: 1 },
  lineShort: { height: 10, width: '40%', backgroundColor: PLACEHOLDER_LIGHT, borderRadius: 6, marginBottom: 8 },
  lineLong: { height: 12, width: '70%', backgroundColor: PLACEHOLDER_LIGHT, borderRadius: 6 },
  walletCard: { backgroundColor: PLACEHOLDER_CARD, borderRadius: 20, padding: 18, marginBottom: 18 },
  walletTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconPlaceholder: { width: 40, height: 40, borderRadius: 12, backgroundColor: PLACEHOLDER },
  walletButtonsRow: { flexDirection: 'row', marginTop: 18, justifyContent: 'space-between' },
  buttonPlaceholder: { flex: 1, height: 44, borderRadius: 12, backgroundColor: PLACEHOLDER, marginRight: 12 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 18 },
  actionItem: { width: '30%', alignItems: 'center', marginBottom: 12 },
  actionCircle: { width: 56, height: 56, borderRadius: 14, backgroundColor: PLACEHOLDER_LIGHT, marginBottom: 8 },
  section: { backgroundColor: PLACEHOLDER_CARD, borderRadius: 16, padding: 14, marginBottom: 18 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  transactionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  txIcon: { width: 44, height: 44, borderRadius: 10, backgroundColor: PLACEHOLDER, marginRight: 12 },
  txTextCol: { flex: 1 },
  promo: { height: 140, borderRadius: 16, overflow: 'hidden', backgroundColor: PLACEHOLDER_LIGHT, marginBottom: 40 },
  promoInner: { flex: 1, backgroundColor: '#f7f7f7' },
});

export default SkeletonPlaceholder;
