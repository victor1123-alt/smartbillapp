import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './NavigationService';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View } from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { resolveTheme, useThemeMode } from '../styles/theme';

// Splash Screen
import SplashScreen from '../screens/main/SplashScreen';

// Auth Screens
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import OTPScreen from '../screens/auth/OTPScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';

// Main Screens
import DashboardScreen from '../screens/main/DashboardScreen';
import AirtimeScreen from '../screens/main/AirtimeScreen';
import DataScreen from '../screens/main/DataScreen';
import CableTVScreen from '../screens/main/CableTVScreen';
import ElectricityScreen from '../screens/main/ElectricityScreen';
import VirtualNumberScreen from '../screens/main/VirtualNumberScreen';
import NumbersScreen from '../screens/main/NumbersScreen';
import RechargeScreen from '../screens/main/RechargeScreen';
import TransactionsScreen from '../screens/main/TransactionsScreen';
import ReceiptScreen from '../screens/main/ReceiptScreen';
import ProfileScreen from '../screens/main/ProfileScreen';
import AppearanceScreen from '../screens/main/AppearanceScreen';
import APIToolsScreen from '../screens/main/APIToolsScreen';
import FAQScreen from '../screens/main/FAQScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function TabNavigator() {
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);
  const isDark = theme.mode === 'dark';

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: 14,
          height: 76,
          borderRadius: 24,
          backgroundColor: isDark ? 'rgba(15, 18, 34, 0.88)' : 'rgba(251, 248, 255, 0.84)',
          borderTopColor: 'transparent',
          borderWidth: 1,
          borderColor: isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.08)',
          elevation: 0,
          shadowColor: '#000',
          shadowOpacity: isDark ? 0.24 : 0.12,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          paddingBottom: 10,
          paddingTop: 8,
        },
        tabBarActiveTintColor: theme.colors.primaryContainer,
        tabBarInactiveTintColor: isDark ? '#8f86a6' : '#6b7280',
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: 'Inter_600SemiBold',
        },
        tabBarItemStyle: {
          paddingTop: 2,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, size }) => (
            <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
              <FontAwesome name="home" size={20} color={color} />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Numbers"
        component={NumbersScreen}
        options={{
          tabBarLabel: 'Internet',
          tabBarIcon: ({ color, size }) => (
            <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
              <FontAwesome name="wifi" size={20} color={color} />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Recharge"
        component={RechargeScreen}
        options={{
          tabBarLabel: 'Recharge',
          tabBarIcon: ({ color, size }) => (
            <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
              <FontAwesome name="credit-card" size={20} color={color} />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Transactions"
        component={TransactionsScreen}
        options={{
          tabBarLabel: 'History',
          tabBarIcon: ({ color, size }) => (
            <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
              <FontAwesome name="bar-chart" size={20} color={color} />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
              <FontAwesome name="user" size={20} color={color} />
            </View>
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const themeMode = useThemeMode();
  const theme = resolveTheme(themeMode);

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="Splash"
          component={SplashScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Onboarding"
          component={OnboardingScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Login"
          component={LoginScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="OTP"
          component={OTPScreen}
        />
        <Stack.Screen
          name="MainTabs"
          component={TabNavigator}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="Airtime"
          component={AirtimeScreen}
        />
        <Stack.Screen
          name="Data"
          component={DataScreen}
        />
        <Stack.Screen
          name="CableTV"
          component={CableTVScreen}
        />
        <Stack.Screen
          name="Electricity"
          component={ElectricityScreen}
        />
        <Stack.Screen
          name="VirtualNo"
          component={VirtualNumberScreen}
        />
        <Stack.Screen
          name="Appearance"
          component={AppearanceScreen}
        />
        <Stack.Screen
          name="APITools"
          component={APIToolsScreen}
        />
        <Stack.Screen
          name="FAQ"
          component={FAQScreen}
        />
        <Stack.Screen
          name="Receipt"
          component={ReceiptScreen}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
