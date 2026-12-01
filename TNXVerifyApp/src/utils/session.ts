import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const AUTH_TOKEN_KEY = 'authToken';
export const USER_DATA_KEY = 'userData';
export const ONBOARDING_COMPLETE_KEY = 'onboardingComplete';
export const SESSION_LAST_LOGIN_KEY = 'sessionLastLoginAt';

function secureStoreAvailable() {
  return typeof SecureStore.setItemAsync === 'function' && typeof SecureStore.getItemAsync === 'function';
}

export async function storeAuthSession(token: string, userData?: unknown) {
  if (secureStoreAvailable()) {
    try {
      await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
    } catch {
      await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
    }
  } else {
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
  }

  if (userData !== undefined) {
    try {
      await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(userData));
    } catch {
      // Keep the auth token even if the cached profile cannot be persisted.
    }
  }

  try {
    await AsyncStorage.setItem(SESSION_LAST_LOGIN_KEY, new Date().toISOString());
  } catch {
    // Session timestamp is optional.
  }
}

export async function getAuthToken() {
  if (secureStoreAvailable()) {
    try {
      const token = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
      if (token) return token;
    } catch {
      // fall through to AsyncStorage compatibility path
    }
  }

  return AsyncStorage.getItem(AUTH_TOKEN_KEY);
}

export async function clearAuthSession() {
  if (secureStoreAvailable()) {
    try {
      await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
    } catch {
      // ignore SecureStore cleanup failures
    }
  }

  try {
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, USER_DATA_KEY, SESSION_LAST_LOGIN_KEY]);
  } catch {
    // Ignore storage cleanup failures; the secure token was already removed.
  }
}

export async function markOnboardingComplete() {
  await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, 'true');
}

export async function hasCompletedOnboarding() {
  return (await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY)) === 'true';
}
