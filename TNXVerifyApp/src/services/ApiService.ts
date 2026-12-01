import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { clearAuthSession, getAuthToken } from '../utils/session';

// Base URL for the Node backend
const DEFAULT_BASE_URL = 'http://10.51.201.237:3001'; // Keep this in sync with the local backend host
const WELL_KNOWN_CONFIG_PATH = '/.well-known/tnxverify-config.json';

type RuntimeConfig = {
  apiBaseUrl?: string;
  virtualNumber?: {
    activeNumbersPath?: string;
    buyNumberPath?: string;
    rentNumberPath?: string;
    cancelNumberPath?: string;
  };
};

const defaultVirtualNumberPaths = {
  activeNumbersPath: '/api/service/active_numbers',
  buyNumberPath: '/api/service/buy_number',
  rentNumberPath: '/api/service/rent_number',
  cancelNumberPath: '/api/service/cancel_number',
};

let runtimeConfigPromise: Promise<RuntimeConfig | null> | null = null;
let runtimeConfigCache: RuntimeConfig | null = null;

function normalizeBaseUrl(value?: string | null) {
  if (!value) return DEFAULT_BASE_URL;
  return value.replace(/\/+$/, '');
}

function getFallbackBaseUrl() {
  const expoConfig = Constants.expoConfig as { extra?: { apiBaseUrl?: string } } | null;
  return normalizeBaseUrl(expoConfig?.extra?.apiBaseUrl || DEFAULT_BASE_URL);
}

async function getRuntimeConfig() {
  if (runtimeConfigCache) return runtimeConfigCache;

  if (!runtimeConfigPromise) {
    runtimeConfigPromise = (async () => {
      try {
        const baseUrl = getFallbackBaseUrl();
        const response = await fetch(new URL(WELL_KNOWN_CONFIG_PATH, baseUrl).toString(), {
          headers: { Accept: 'application/json' },
        });

        if (!response.ok) {
          return null;
        }

        const raw = await response.text();
        if (!raw) return null;

        const parsed = JSON.parse(raw) as RuntimeConfig;
        runtimeConfigCache = parsed;
        return parsed;
      } catch {
        return null;
      }
    })();
  }

  const config = await runtimeConfigPromise;
  runtimeConfigCache = config;
  return config;
}

async function getBaseUrl() {
  const config = await getRuntimeConfig();
  return normalizeBaseUrl(config?.apiBaseUrl || getFallbackBaseUrl());
}

async function getVirtualNumberPath(key: keyof typeof defaultVirtualNumberPaths) {
  const config = await getRuntimeConfig();
  return config?.virtualNumber?.[key] || defaultVirtualNumberPaths[key];
}

async function buildUrl(path: string, params?: Record<string, string | number | boolean>) {
  const url = new URL(path, await getBaseUrl());
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value));
      }
    });
  }
  return url.toString();
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? value : [];
}

function isSuccessfulStatus(value: unknown) {
  if (value === true) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return ['success', 'successful', 'completed', 'complete', 'done', '1', 'ok', 'true'].includes(normalized);
  }
  if (typeof value === 'number') {
    return value === 1;
  }
  return false;
}

function isSuccessfulResponse(response: { success?: unknown; status?: unknown; data?: { status?: unknown } }) {
  return isSuccessfulStatus(response.success) || isSuccessfulStatus(response.status) || isSuccessfulStatus(response.data?.status);
}

function payloadLooksSuccessful(payload: any) {
  if (!payload || typeof payload !== 'object') return false;
  return (
    isSuccessfulStatus(payload.success) ||
    isSuccessfulStatus(payload.status) ||
    isSuccessfulStatus(payload.data?.status) ||
    Boolean(payload.payment_url)
  );
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

async function request<T>(path: string, method: 'GET' | 'POST' = 'GET', body?: any, params?: Record<string, string | number | boolean>): Promise<T> {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(await buildUrl(path, params), {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

    if (!response.ok) {
      if (payloadLooksSuccessful(data)) {
        return data as T;
      }

      if (response.status === 401) {
        await clearAuthSession();
      }
    const errorMessage = data?.message || data?.msg || data?.error || `Request failed with status ${response.status}`;
    const error: any = new Error(errorMessage);
    error.status = response.status;
    error.code = data?.code || data?.status_code || null;
    error.details = data?.details || data?.errors || null;
    error.raw = data;
    throw error;
  }

  return data as T;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone_number?: string;
  balance: number;
}
export interface LoginResponse {
  success: boolean;
  token?: string;
  user?: User;
  message?: string;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
  user?: User;
}

export interface BalanceResponse {
  success: boolean;
  balance: number;
  currency: string;
}

export interface NumberData {
  id: string;
  number: string;
  country: string;
  status: string;
  expiry: string;
  price: number;
}

export interface TransactionData {
  id: string;
  type: string;
  amount: number;
  description: string;
  date: string;
  status: string;
  source?: string;
  reference?: string | null;
  receipt?: Record<string, unknown> | null;
}

export interface AirtimeNetwork {
  id: string;
  label: string;
  serviceKey: string;
}

export interface DataPlan {
  variation_id: string;
  service_name: string;
  service_id: string;
  data_plan: string;
  sell_price: number;
  profit?: number;
}

export interface ElectricityVerificationResponse {
  success: boolean;
  message?: string;
  customer_name?: string;
  customer_address?: string;
}

export interface ElectricityPurchaseResponse {
  success: boolean;
  message?: string;
  balance?: number;
  hold_balance?: number;
  status?: string;
  request_id?: string;
  order_id?: string;
  amount?: number;
  amount_charged?: number;
  discount?: number;
  token?: string | null;
  units?: string | number | null;
  customer_name?: string | null;
  customer_address?: string | null;
  api_status?: string;
}

export interface WalletFundingAccount {
  provider?: string;
  customer_id?: string | null;
  customer_code?: string | null;
  dedicated_account_id?: string | null;
  account_name: string;
  account_number: string;
  bank_name: string;
  bank_slug?: string | null;
  reference?: string | null;
  status?: string;
  merchant_reference?: string | null;
  expires_at?: string | null;
  expected_amount?: number | null;
}

export interface WalletFundingAccountResponse {
  success: boolean;
  message?: string;
  account?: WalletFundingAccount;
  created?: boolean;
}

export interface RechargeResponse {
  success: boolean;
  message?: string;
  payment_method?: string;
  payment_url?: string;
  authorization_url?: string;
  reference?: string;
  account?: WalletFundingAccount;
}

export interface RechargeContext {
  purpose?: string;
  platform?: string;
  account_identifier?: string;
}

class ApiService {
  private balanceListeners = new Set<(balance: number) => void>();

  private parseBalance(value: unknown) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  }

  private extractBalanceSnapshot(payload: any) {
    const balance = this.parseBalance(payload?.balance ?? payload?.data?.balance ?? payload?.data?.data?.balance);
    const holdBalance = this.parseBalance(
      payload?.hold_balance ?? payload?.data?.hold_balance ?? payload?.data?.data?.hold_balance
    );

    return { balance, holdBalance };
  }

  private notifyBalanceChange(balance: number) {
    this.balanceListeners.forEach((listener) => {
      try {
        listener(balance);
      } catch {
        // Ignore listener failures so one screen cannot break balance sync.
      }
    });
  }

  async syncBalance(balance: number, holdBalance?: number) {
    const normalizedBalance = this.parseBalance(balance);
    if (normalizedBalance === null) return null;

    try {
      const userDataRaw = await AsyncStorage.getItem('userData');
      if (userDataRaw) {
        const userData = JSON.parse(userDataRaw);
        const updatedUser: Record<string, unknown> = {
          ...userData,
          balance: normalizedBalance,
        };

        if (typeof holdBalance === 'number' && Number.isFinite(holdBalance)) {
          updatedUser.hold_balance = holdBalance;
        }

        await AsyncStorage.setItem('userData', JSON.stringify(updatedUser));
      }
    } catch (error) {
      console.warn('[ApiService] Failed to sync balance to storage:', error);
    }

    this.notifyBalanceChange(normalizedBalance);
    return normalizedBalance;
  }

  async refreshBalance() {
    const response = await this.getBalance();
    await this.syncBalance(response.balance);
    return response;
  }

  onBalanceChange(listener: (balance: number) => void) {
    this.balanceListeners.add(listener);
    return () => {
      this.balanceListeners.delete(listener);
    };
  }

  formatError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
    if (!error) return fallback;
    if (typeof error === 'string') return error;

    const err = error as any;
    const status = typeof err.status === 'number' ? err.status : null;
    const code = err.code ? String(err.code) : null;
    const message = err.message || fallback;
    const details = err.details;

    if (Array.isArray(details) && details.length > 0) {
      return `${message}: ${details.map((item) => (typeof item === 'string' ? item : JSON.stringify(item))).join(', ')}`;
    }

    if (details && typeof details === 'object') {
      return `${message}: ${JSON.stringify(details)}`;
    }

    if (code && status) {
      return `${message} (code: ${code}, status: ${status})`;
    }

    if (code) {
      return `${message} (code: ${code})`;
    }

    if (status) {
      return `${message} (status: ${status})`;
    }

    return message || fallback;
  }

  describeFailure(payload: any, fallback = 'Transaction failed.'): string {
    if (!payload || typeof payload !== 'object') {
      return fallback;
    }

    const message = firstString(
      payload.message,
      payload.msg,
      payload.error,
      payload.reason,
      payload.data?.message,
      payload.data?.msg,
      payload.data?.error,
      payload.data?.reason
    );

    const code = firstString(payload.code, payload.error_code, payload.data?.code, payload.data?.error_code);
    const status = firstString(payload.status, payload.data?.status);
    const details = payload.details || payload.errors || payload.data?.details || payload.data?.errors;

    const parts: string[] = [];
    if (message) parts.push(message);
    if (status && !message) parts.push(`Status: ${status}`);
    if (code) parts.push(`Code: ${code}`);

    if (Array.isArray(details) && details.length > 0) {
      const detailText = details
        .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
        .filter(Boolean)
        .join(', ');
      if (detailText) parts.push(detailText);
    } else if (details && typeof details === 'object') {
      parts.push(JSON.stringify(details));
    }

    if (parts.length === 0) {
      return fallback;
    }

    return parts.join(' - ');
  }

  // Authentication
  async login(email: string, password: string): Promise<LoginResponse> {
    try {
      const response = await request<{ success?: boolean; status?: string; token?: string; user?: User; message?: string; msg?: string }>('/api/auth/login', 'POST', { email, password });
      return {
        success: response.success === true || response.status === '1',
        token: response.token,
        user: response.user,
        message: response.message || response.msg,
      };
    } catch (error) {
      throw error;
    }
  }

  async register(name: string, email: string, password: string, phone_number: string): Promise<RegisterResponse> {
    const response = await request<{ success?: boolean; status?: string; message?: string; msg?: string }>('/api/auth/register', 'POST', { name, email, password, phone_number });
    return {
      success: response.success === true || response.status === '1',
      message: response.message || response.msg || 'Registration failed',
    };
  }
  async verifyOTP(email: string, otp: string): Promise<{ success: boolean; token?: string; user?: User; message?: string }> {
    try {
      const response = await request<{ success?: boolean; token?: string; user?: User; message?: string }>('/api/auth/verify_otp', 'POST', { email, otp });
      return {
        success: response.success === true,
        token: response.token,
        user: response.user,
        message: response.message,
      };
    } catch (error) {
      throw error;
    }
  }

  // User data
  async getBalance(): Promise<BalanceResponse> {
    try {
      const response = await request<{ success?: boolean; user?: User }>('/api/auth/me');
      console.log('[ApiService] getBalance response:', JSON.stringify(response));
      const rawBalance = response.user?.balance ?? 0;
      const parsedBalance = typeof rawBalance === 'string' ? parseFloat(rawBalance) : rawBalance;
      const balance = Number.isFinite(parsedBalance) ? parsedBalance : 0;
      console.log('[ApiService] extracted balance:', rawBalance, 'parsed:', balance, 'type:', typeof rawBalance);
      return {
        success: response.success === true,
        balance,
        currency: 'NGN',
      };
    } catch (error) {
      console.error('[ApiService] getBalance error:', error);
      throw error;
    }
  }

  async getUserData(): Promise<User> {
    try {
      const response = await request<{ success?: boolean; user?: User }>('/api/auth/me');
      return response.user as User;
    } catch (error) {
      throw error;
    }
  }

  // Numbers
  async getActiveNumbers(): Promise<NumberData[]> {
    try {
      const response = await request<{
        numbers?: NumberData[] | { data?: NumberData[]; numbers?: NumberData[]; active_numbers?: NumberData[] };
        data?: NumberData[] | { data?: NumberData[]; numbers?: NumberData[]; active_numbers?: NumberData[] };
        active_numbers?: NumberData[];
      }>(await getVirtualNumberPath('activeNumbersPath'));

      if (Array.isArray(response)) {
        return response;
      }

      const nestedNumbers = response.numbers;
      const nestedData = response.data;
      if (Array.isArray(nestedNumbers)) return nestedNumbers;
      if (Array.isArray(nestedData)) return nestedData;
      if (nestedNumbers && typeof nestedNumbers === 'object') {
        return asArray<NumberData>(nestedNumbers.data || nestedNumbers.numbers || nestedNumbers.active_numbers);
      }
      if (nestedData && typeof nestedData === 'object') {
        return asArray<NumberData>(nestedData.data || nestedData.numbers || nestedData.active_numbers);
      }

      return asArray<NumberData>(response.active_numbers);
    } catch (error) {
      throw error;
    }
  }

  async buyNumber(country: string, service: string): Promise<{ success: boolean; number?: NumberData; message?: string }> {
    try {
      const response = await request<{ success?: boolean; data?: NumberData; number?: NumberData; message?: string }>(
        await getVirtualNumberPath('buyNumberPath'),
        'POST',
        { country, service }
      );
      if (isSuccessfulResponse(response)) {
        await this.refreshBalance();
      }
      return {
        success: isSuccessfulResponse(response),
        number: response.data || response.number,
        message: response.message,
      };
    } catch (error) {
      throw error;
    }
  }

  async rentNumber(numberId: string, duration: number): Promise<{ success: boolean; message: string }> {
    try {
      const response = await request<{ success: boolean; message: string }>(
        await getVirtualNumberPath('rentNumberPath'),
        'POST',
        { number_id: numberId, duration }
      );
      if (isSuccessfulResponse(response)) {
        await this.refreshBalance();
      }
      return {
        success: isSuccessfulResponse(response),
        message: response.message,
      };
    } catch (error) {
      throw error;
    }
  }

  // Transactions
  async getTransactions(): Promise<TransactionData[]> {
    try {
      const response = await request<{
        transactions?: TransactionData[] | { data?: TransactionData[]; transactions?: TransactionData[] };
        data?: TransactionData[] | { data?: TransactionData[]; transactions?: TransactionData[] };
      }>('/api/service/transactions');

      if (Array.isArray(response)) {
        return response;
      }

      if (Array.isArray(response.transactions)) return response.transactions;
      if (Array.isArray(response.data)) return response.data;
      if (response.transactions && typeof response.transactions === 'object') {
        return asArray<TransactionData>(response.transactions.data || response.transactions.transactions);
      }
      if (response.data && typeof response.data === 'object') {
        return asArray<TransactionData>(response.data.data || response.data.transactions);
      }

      return [];
    } catch (error) {
      throw error;
    }
  }

  // Recharge/Billing
  async recharge(amount: number, paymentMethod: string, context?: RechargeContext): Promise<RechargeResponse> {
    const response = await request<any>('/api/recharge', 'POST', {
      amount,
      payment_method: paymentMethod,
      purpose: context?.purpose,
      platform: context?.platform,
      account_identifier: context?.account_identifier,
    });
    const data = response?.data || {};
    return {
      ...response,
      success: isSuccessfulResponse(response) || Boolean(data.payment_url || response.payment_url || data.authorization_url || response.authorization_url || data.account || response.account),
      payment_method: data.payment_method || response.payment_method,
      payment_url: data.payment_url || response.payment_url,
      authorization_url: data.authorization_url || response.authorization_url,
      reference: data.reference || response.reference,
      account: data.account || response.account,
    };
  }

  async getWalletFundingAccount(amount?: number, context?: RechargeContext): Promise<WalletFundingAccountResponse> {
    const isBetting = context?.purpose === 'betting';
    const response = await request<any>(
      isBetting ? '/api/recharge/fincra/account' : '/api/recharge/paystack/dedicated-account',
      'POST',
      isBetting ? {
        amount,
        purpose: context?.purpose,
        platform: context?.platform,
        account_identifier: context?.account_identifier,
      } : {}
    );
    return {
      success: response?.success === true || response?.status === 'success',
      message: response?.message,
      account: response?.data?.account || response?.account,
      created: response?.data?.created ?? response?.created,
    };
  }

  async requeryWalletFundingAccount(reference?: string, provider: 'paystack' | 'fincra' = 'paystack'): Promise<{ success: boolean; message?: string; response?: unknown }> {
    const response = provider === 'fincra'
      ? await request<any>('/api/recharge/fincra/requery', 'POST', reference ? { merchant_reference: reference } : {})
      : await request<any>('/api/recharge/paystack/dedicated-account/requery', 'POST', {});
    return {
      success: response?.success === true || response?.status === 'success',
      message: response?.message,
      response: response?.data?.response || response?.data,
    };
  }
  async getDataPlans(): Promise<DataPlan[]> {
    try {
      const response = await request<{ status?: string; plans?: DataPlan[] }>('/api/subs/get_data_variations');
      return response.plans || [];
    } catch (error) {
      throw error;
    }
  }

  async buyAirtime(phone: string, amount: number, service: string): Promise<{ success: boolean; message?: string; balance?: number; hold_balance?: number; status?: string; request_id?: string; order_id?: string | null; amount_charged?: number; discount?: number }> {
    try {
      const response = await request<{ status?: string; message?: string; data?: { balance?: number; hold_balance?: number; status?: string; request_id?: string; order_id?: string | null; amount_charged?: number; discount?: number } }>('/api/subs/buy_airtime', 'POST', {
        phone,
        amount,
        service,
      });
      const { balance, holdBalance } = this.extractBalanceSnapshot(response);
      if (balance !== null) {
        await this.syncBalance(balance, holdBalance ?? undefined);
      }
      try {
        await this.refreshBalance();
      } catch {
        // Keep the purchase response intact even if the follow-up balance sync fails.
      }
      const responseStatus = (response as any).status;
      return {
        success: isSuccessfulResponse(response),
        message: response.message,
        balance: balance ?? response.data?.balance,
        hold_balance: holdBalance ?? response.data?.hold_balance,
        status: responseStatus || response.data?.status,
        request_id: response.data?.request_id,
        order_id: response.data?.order_id,
        amount_charged: response.data?.amount_charged,
        discount: response.data?.discount,
      };
    } catch (error) {
      throw error;
    }
  }

  async buyData(phone: string, service: string, variation: string, amount: number): Promise<{ success: boolean; message?: string; balance?: number; hold_balance?: number; status?: string; request_id?: string; order_id?: string | null; amount_charged?: number; discount?: number }> {
    try {
      const response = await request<{ status?: string; message?: string; data?: { balance?: number; hold_balance?: number; status?: string; request_id?: string; order_id?: string | null; amount_charged?: number; discount?: number } }>('/api/subs/data_purchase', 'POST', {
        phone,
        service,
        variation,
        amount,
      });
      const { balance, holdBalance } = this.extractBalanceSnapshot(response);
      if (balance !== null) {
        await this.syncBalance(balance, holdBalance ?? undefined);
      }
      try {
        await this.refreshBalance();
      } catch {
        // Keep the purchase response intact even if the follow-up balance sync fails.
      }
      const responseStatus = (response as any).status;
      return {
        success: isSuccessfulResponse(response),
        message: response.message,
        balance: balance ?? response.data?.balance,
        hold_balance: holdBalance ?? response.data?.hold_balance,
        status: responseStatus || response.data?.status,
        request_id: response.data?.request_id,
        order_id: response.data?.order_id,
        amount_charged: response.data?.amount_charged,
        discount: response.data?.discount,
      };
    } catch (error) {
      throw error;
    }
  }

  async verifyElectricityCustomer(customerId: string, service: string, variation: string): Promise<ElectricityVerificationResponse> {
    try {
      const response = await request<{ success?: boolean; status?: string; message?: string; data?: { customer_name?: string; customer_address?: string } }>(
        '/api/subs/verify_electricity_customer',
        'POST',
        {
          customer_id: customerId,
          service_id: service,
          variation_id: variation,
        }
      );

      return {
        success: response.success === true || response.status === 'success' || response.status === '1',
        message: response.message,
        customer_name: response.data?.customer_name,
        customer_address: response.data?.customer_address,
      };
    } catch (error) {
      throw error;
    }
  }

  async buyElectricity(
    customerId: string,
    service: string,
    variation: string,
    amount: number
  ): Promise<ElectricityPurchaseResponse> {
    try {
      const response = await request<{
        success?: boolean;
        status?: string;
        message?: string;
        data?: {
          balance?: number;
          hold_balance?: number;
          status?: string;
          request_id?: string;
          order_id?: string;
          amount?: number;
          amount_charged?: number;
          discount?: number;
          token?: string | null;
          units?: string | number | null;
          customer_name?: string | null;
          customer_address?: string | null;
          api_status?: string;
        };
      }>('/api/subs/electricity_purchase', 'POST', {
        customer_id: customerId,
        service_id: service,
        variation_id: variation,
        amount,
      });
      const { balance, holdBalance } = this.extractBalanceSnapshot(response);
      if (balance !== null) {
        await this.syncBalance(balance, holdBalance ?? undefined);
      }
      try {
        await this.refreshBalance();
      } catch {
        // Keep the purchase response intact even if the follow-up balance sync fails.
      }
      const responseStatus = (response as any).status;

      return {
        success: isSuccessfulResponse(response),
        message: response.message,
        balance: balance ?? response.data?.balance,
        hold_balance: holdBalance ?? response.data?.hold_balance,
        status: responseStatus || response.data?.status,
        request_id: response.data?.request_id,
        order_id: response.data?.order_id,
        amount: response.data?.amount,
        amount_charged: response.data?.amount_charged,
        discount: response.data?.discount,
        token: response.data?.token,
        units: response.data?.units,
        customer_name: response.data?.customer_name,
        customer_address: response.data?.customer_address,
        api_status: response.data?.api_status,
      };
    } catch (error) {
      throw error;
    }
  }

  // API Tools
  async getAPITools(): Promise<any[]> {
    try {
      const response = await request<{ tools?: any[] }>('/api/service/tools');
      return response.tools || [];
    } catch (error) {
      throw error;
    }
  }

  // Generic API call method for API tools
  async callApi(endpoint: string, method: 'GET' | 'POST' = 'GET', data?: any): Promise<any> {
    try {
      if (method === 'GET') {
        return await request(endpoint, 'GET', undefined, data);
      }
      return await request(endpoint, method, data);
    } catch (error) {
      throw error;
    }
  }

  // Additional methods for Numbers screen
  async cancelNumber(numberId: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await request<{ success: boolean; message: string }>(
        await getVirtualNumberPath('cancelNumberPath'),
        'POST',
        { number_id: numberId }
      );
      if (isSuccessfulResponse(response)) {
        await this.refreshBalance();
      }
      return {
        success: isSuccessfulResponse(response),
        message: response.message,
      };
    } catch (error) {
      throw error;
    }
  }

  // Additional auth methods
  async resendOTP(email: string): Promise<{ success: boolean; message: string }> {
    try {
      const response = await request<{ success: boolean; message: string }>('/api/auth/resend_otp', 'POST', { email });
      return response;
    } catch (error) {
      throw error;
    }
  }

  async updateProfile(data: { name: string; phone_number: string }): Promise<{ success: boolean; user?: User; message?: string }> {
    try {
      const response = await request<{ success: boolean; user?: User; message?: string }>('/api/auth/update_profile', 'POST', data);
      return response;
    } catch (error) {
      throw error;
    }
  }

  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', 'POST');
    } catch (error) {
      // ignore network errors and clean local storage anyway
    } finally {
      await clearAuthSession();
    }
  }
}

export default new ApiService();
