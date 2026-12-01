import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  useColorScheme,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ApiService, { User } from '../../services/ApiService';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import AppBackdrop from '../../components/AppBackdrop';
import { resolveTheme } from '../../styles/theme';
import { useNavigation } from '@react-navigation/native';
import { formatNaira } from '../../utils/currency';

function normalizeBalance(value: unknown) {
  const parsed = typeof value === 'string' ? parseFloat(value) : typeof value === 'number' ? value : 0;
  return Number.isFinite(parsed) ? parsed : 0;
}

const ProfileScreen: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', phone_number: '' });
  const navigation = useNavigation<any>();
  const scheme = useColorScheme();
  const theme = resolveTheme(scheme);
  const styles = createStyles(theme);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem('userData');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        setUser({ ...parsedUser, balance: normalizeBalance(parsedUser?.balance) });
        setFormData({ name: parsedUser.name || '', email: parsedUser.email || '', phone_number: parsedUser.phone_number || '' });
      }
    } catch (error) {
      console.error('Load user data error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    const unsubscribe = ApiService.onBalanceChange((nextBalance) => {
      setUser((current) => {
        if (!current) return current;
        return { ...current, balance: nextBalance };
      });
    });

    return unsubscribe;
  }, []);

  const handleUpdateProfile = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Error', 'Name is required');
      return;
    }
    if (!formData.phone_number.trim()) {
      Alert.alert('Error', 'Phone number is required for Paystack bank transfers');
      return;
    }
    if (!user) {
      Alert.alert('Error', 'User data is not available');
      return;
    }

    setUpdating(true);
    try {
      const response = await ApiService.updateProfile({ name: formData.name.trim(), phone_number: formData.phone_number.trim() });
      if (response.success) {
        const updatedUser: User = {
          ...user,
          name: formData.name.trim(),
          phone_number: formData.phone_number.trim(),
          balance: normalizeBalance(user.balance),
        };
        await AsyncStorage.setItem('userData', JSON.stringify(updatedUser));
        setUser(updatedUser);
        setEditMode(false);
        Alert.alert('Success', 'Profile updated successfully');
      } else {
        Alert.alert('Update Failed', response.message);
      }
    } catch (error) {
      console.error('Update profile error:', error);
      Alert.alert('Error', 'Failed to update profile');
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await ApiService.logout();
            navigation.replace('Login');
          } catch (error) {
            console.error('Logout error:', error);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <AppBackdrop variant="form" />
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <AppBackdrop variant="dashboard" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0)?.toUpperCase() || 'U'}</Text>
          </View>
          <Text style={styles.userName}>{user?.name || 'User'}</Text>
          <Text style={styles.userEmail}>{user?.email || ''}</Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Personal Information</Text>
            <TouchableOpacity onPress={() => setEditMode(!editMode)} disabled={updating}>
              <Text style={styles.editText}>{editMode ? 'Cancel' : 'Edit'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Full Name</Text>
            {editMode ? (
              <TextInput
                style={styles.input}
                value={formData.name}
                onChangeText={(text) => setFormData({ ...formData, name: text })}
                placeholder="Enter your name"
                placeholderTextColor={theme.colors.onSurfaceVariant}
              />
            ) : (
              <Text style={styles.fieldValue}>{user?.name || 'Not set'}</Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Phone Number</Text>
            {editMode ? (
              <TextInput
                style={styles.input}
                value={formData.phone_number}
                onChangeText={(text) => setFormData({ ...formData, phone_number: text })}
                placeholder="Enter your phone number"
                placeholderTextColor={theme.colors.onSurfaceVariant}
                keyboardType="phone-pad"
              />
            ) : (
              <Text style={styles.fieldValue}>{user?.phone_number || 'Not set'}</Text>
            )}
            <Text style={styles.fieldNote}>Required to create your Paystack bank transfer account</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Email Address</Text>
            <Text style={styles.fieldValue}>{user?.email || 'Not set'}</Text>
            <Text style={styles.fieldNote}>Email cannot be changed</Text>
          </View>

          {editMode && (
            <TouchableOpacity style={[styles.updateButton, updating && styles.buttonDisabled]} onPress={handleUpdateProfile} disabled={updating}>
              {updating ? <ActivityIndicator color={theme.colors.onPrimary} /> : <Text style={styles.updateButtonText}>Update Profile</Text>}
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Actions</Text>
          {[
            { title: 'Appearance', desc: 'Switch light and dark mode', icon: 'moon-o', action: () => navigation.navigate('Appearance') },
            { title: 'Change Password', desc: 'Update your account password', icon: 'lock' },
            { title: 'Notifications', desc: 'Manage notification preferences', icon: 'bell' },
            { title: 'Support', desc: 'Get help and contact support', icon: 'life-ring' },
          ].map((item) => (
            <TouchableOpacity
              key={item.title}
              style={styles.actionButton}
              onPress={item.action || (item.title === 'Change Password' ? handleLogout : undefined)}
            >
              <FontAwesome name={item.icon as any} size={18} color={theme.colors.primary} style={styles.actionIcon} />
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>{item.title}</Text>
                <Text style={styles.actionDescription}>{item.desc}</Text>
              </View>
              <Text style={styles.actionArrow}>›</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{formatNaira(normalizeBalance(user?.balance))}</Text>
              <Text style={styles.statLabel}>Balance</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>Active Numbers</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>Total Spent</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>0</Text>
              <Text style={styles.statLabel}>Transactions</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>PaySwift App v1.0.0</Text>
      </ScrollView>
    </View>
  );
};

const createStyles = (theme: ReturnType<typeof resolveTheme>) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 32,
    },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.background,
      gap: 10,
    },
    loadingText: {
      color: theme.colors.tnxMuted,
      fontSize: 15,
    },
    headerCard: {
      alignItems: 'center',
      padding: 22,
      borderRadius: 28,
      backgroundColor: theme.colors.tnxCard,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      marginBottom: 16,
    },
    avatar: {
      width: 84,
      height: 84,
      borderRadius: 28,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    avatarText: {
      fontSize: 32,
      color: theme.colors.onPrimary,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    userName: {
      color: theme.colors.primary,
      fontSize: 24,
      fontFamily: theme.typography.heading.fontFamily as string,
    },
    userEmail: {
      marginTop: 4,
      color: theme.colors.tnxMuted,
      fontSize: 14,
    },
    section: {
      backgroundColor: theme.colors.tnxCard,
      borderRadius: 24,
      padding: 18,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      marginBottom: 16,
    },
    sectionHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 18,
    },
    sectionTitle: {
      fontSize: 18,
      color: theme.colors.primary,
      fontFamily: 'Inter_700Bold',
    },
    editText: {
      color: theme.colors.secondary,
      fontFamily: 'Inter_700Bold',
    },
    field: {
      marginBottom: 16,
    },
    fieldLabel: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 13,
      fontFamily: 'Inter_600SemiBold',
      marginBottom: 8,
    },
    fieldValue: {
      color: theme.colors.tnxText,
      fontSize: 15,
      fontFamily: 'Inter_500Medium',
    },
    fieldNote: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      marginTop: 4,
    },
    input: {
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      borderRadius: 18,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 15,
      color: theme.colors.onBackground,
      backgroundColor: theme.colors.surfaceContainerLowest,
    },
    updateButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: 18,
      paddingVertical: 15,
      alignItems: 'center',
      marginTop: 8,
    },
    buttonDisabled: {
      opacity: 0.7,
    },
    updateButtonText: {
      color: theme.colors.onPrimary,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    actionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.surfaceVariant,
    },
    actionIcon: {
      width: 40,
      textAlign: 'center',
    },
    actionContent: {
      flex: 1,
    },
    actionTitle: {
      color: theme.colors.onBackground,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    actionDescription: {
      color: theme.colors.tnxMuted,
      fontSize: 13,
      marginTop: 3,
    },
    actionArrow: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 22,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
    },
    statItem: {
      width: '48%',
      borderRadius: 18,
      padding: 16,
      marginBottom: 12,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: theme.colors.outlineVariant,
      alignItems: 'center',
    },
    statValue: {
      color: theme.colors.primary,
      fontSize: 20,
      fontFamily: 'Inter_700Bold',
      marginBottom: 4,
    },
    statLabel: {
      color: theme.colors.tnxMuted,
      fontSize: 12,
      textAlign: 'center',
    },
    logoutButton: {
      backgroundColor: theme.colors.error,
      borderRadius: 18,
      paddingVertical: 15,
      alignItems: 'center',
      marginBottom: 16,
    },
    logoutButtonText: {
      color: theme.colors.onError,
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
    },
    versionText: {
      color: theme.colors.tnxMuted,
      textAlign: 'center',
      fontSize: 12,
    },
  });

export default ProfileScreen;
