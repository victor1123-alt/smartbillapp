const express = require('express');
const axios = require('axios');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../db');
const auth = require('../middleware/auth');
const { sendError, sendSuccess } = require('../utils/http');

const router = express.Router();
const manualRequestsDir = path.join(__dirname, '../../manual-requests');
fs.mkdirSync(manualRequestsDir, { recursive: true });

const PAYSTACK_DVA_PREFERRED_BANK = (process.env.PAYSTACK_DVA_PREFERRED_BANK || 'wema-bank').trim();
const FINCRA_BASE_URL = (
  process.env.FINCRA_BASE_URL ||
  (process.env.NODE_ENV !== 'production' || /test/i.test(process.env.FINCRA_API_KEY || process.env.FINCRA_SECRET_KEY || '')
    ? 'https://sandboxapi.fincra.com'
    : 'https://api.fincra.com')
).trim().replace(/\/+$/, '');
const FINCRA_API_KEY = (process.env.FINCRA_API_KEY || process.env.FINCRA_SECRET_KEY || '').trim();
const FINCRA_WEBHOOK_SECRET = (process.env.FINCRA_WEBHOOK_SECRET || process.env.FINCRA_WEBHOOK_SECRET_KEY || '').trim();
const FINCRA_TRANSFER_CHANNEL = (process.env.FINCRA_TRANSFER_CHANNEL || 'globus').trim();
const FINCRA_ACCOUNT_EXPIRY_MINUTES = Number(process.env.FINCRA_ACCOUNT_EXPIRY_MINUTES || 30);
let walletFundingSchemaReady = null;
let fincraFundingSchemaReady = null;

const storage = multer.diskStorage({
  destination: manualRequestsDir,
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

async function getSettings() {
  const rows = await db.query('SELECT * FROM settings WHERE id = ?', [1]);
  return rows[0] || {};
}

async function ensureWalletFundingSchema() {
  if (!walletFundingSchemaReady) {
    walletFundingSchemaReady = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS wallet_funding_accounts (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          user_id BIGINT NOT NULL,
          provider VARCHAR(32) NOT NULL DEFAULT 'paystack',
          customer_id VARCHAR(32) DEFAULT NULL,
          customer_code VARCHAR(64) DEFAULT NULL,
          dedicated_account_id VARCHAR(32) DEFAULT NULL,
          account_name VARCHAR(128) NOT NULL,
          account_number VARCHAR(32) NOT NULL,
          bank_name VARCHAR(128) NOT NULL,
          bank_slug VARCHAR(64) DEFAULT NULL,
          reference VARCHAR(128) DEFAULT NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'active',
          raw_payload LONGTEXT DEFAULT NULL,
          created_at DATETIME NOT NULL,
          updated_at DATETIME NOT NULL,
          UNIQUE KEY uniq_wallet_funding_user_provider (user_id, provider),
          UNIQUE KEY uniq_wallet_funding_customer_code (customer_code),
          UNIQUE KEY uniq_wallet_funding_account_number (account_number)
        )
      `);
    })();
  }

  return walletFundingSchemaReady;
}

async function ensureFincraFundingSchema() {
  if (!fincraFundingSchemaReady) {
    fincraFundingSchemaReady = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS fincra_wallet_funding_requests (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          user_id BIGINT NOT NULL,
          amount DECIMAL(18,2) NOT NULL,
          merchant_reference VARCHAR(128) NOT NULL,
          virtual_account_id VARCHAR(128) DEFAULT NULL,
          account_name VARCHAR(128) NOT NULL,
          account_number VARCHAR(32) NOT NULL,
          bank_name VARCHAR(128) NOT NULL,
          channel VARCHAR(32) DEFAULT NULL,
          expires_at DATETIME NOT NULL,
          status VARCHAR(32) NOT NULL DEFAULT 'pending',
          raw_payload LONGTEXT DEFAULT NULL,
          created_at DATETIME NOT NULL,
          updated_at DATETIME NOT NULL,
          UNIQUE KEY uniq_fincra_merchant_reference (merchant_reference),
          UNIQUE KEY uniq_fincra_virtual_account (virtual_account_id)
        )
      `);
    })();
  }

  return fincraFundingSchemaReady;
}

function splitName(fullName = '') {
  const normalized = String(fullName || '').trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { firstName: 'Wallet', lastName: 'User' };
  }

  const parts = normalized.split(' ');
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: 'User' };
  }

  return {
    firstName: parts.shift(),
    lastName: parts.join(' ')
  };
}

function firstNonEmpty(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
  }
  return '';
}

function normalizeProviderSlug(value) {
  return String(value || '').trim().toLowerCase();
}

function buildFincraHeaders() {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'api-key': FINCRA_API_KEY,
  };
}

function getFincraApiUrl(pathname) {
  return `${FINCRA_BASE_URL}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

function parseFincraAccountInfo(responseBody) {
  const root = responseBody?.data || responseBody || {};
  const accountInformation =
    root.accountInformation ||
    root.virtualAccount ||
    root.account ||
    root.accountInfo ||
    root.virtual_account ||
    {};

  return {
    id: String(root.id || accountInformation.id || root.virtualAccountId || root.virtual_account_id || ''),
    accountNumber: firstNonEmpty(
      accountInformation.accountNumber,
      accountInformation.account_number,
      root.accountNumber,
      root.account_number
    ),
    bankName: firstNonEmpty(
      accountInformation.bankName,
      accountInformation.bank_name,
      root.bankName,
      root.bank_name,
      'Fincra Virtual Account'
    ),
    accountName: firstNonEmpty(
      accountInformation.accountName,
      accountInformation.account_name,
      root.accountName,
      root.account_name,
      root.accountHolderName,
      'Wallet Funding'
    ),
    reference: firstNonEmpty(
      root.merchantReference,
      root.merchant_reference,
      root.reference,
      accountInformation.reference
    ),
    expiresAt: firstNonEmpty(root.expiresAt, root.expires_at, accountInformation.expiresAt, accountInformation.expires_at),
  };
}

function parseFincraCollection(collectionResponse) {
  const root = collectionResponse?.data || collectionResponse || {};
  const collection = root.results?.[0] || root.collection || root || {};

  return {
    reference: firstNonEmpty(collection.reference, collection.merchantReference, collection.collectionReference),
    merchantReference: firstNonEmpty(collection.merchantReference, collection.collectionMerchantReference),
    virtualAccountId: firstNonEmpty(collection.virtualAccountId, collection.virtualAccount),
    status: firstNonEmpty(collection.status, root.status),
    amountReceived: Number(collection.amountReceived ?? collection.sourceAmount ?? collection.destinationAmount ?? 0),
    amountExpected: Number(collection.amountExpected ?? collection.destinationAmount ?? collection.sourceAmount ?? 0),
    amountSettled: Number(collection.amountSettled ?? collection.amountReceived ?? collection.destinationAmount ?? 0),
    varianceType: firstNonEmpty(collection.varianceType, collection.collectionVarianceType),
    sourceAmount: Number(collection.sourceAmount ?? 0),
    destinationAmount: Number(collection.destinationAmount ?? 0),
  };
}

function formatExpiryDate(minutes = FINCRA_ACCOUNT_EXPIRY_MINUTES) {
  const expiry = new Date(Date.now() + minutes * 60 * 1000);
  return expiry.toISOString().slice(0, 19).replace('T', ' ');
}

async function fetchLatestFincraRequest(userId, amount) {
  const params = [userId];
  let where = 'user_id = ? AND status = ?';
  params.push('pending');

  if (Number.isFinite(amount)) {
    where += ' AND amount = ?';
    params.push(Number(amount));
  }

  const rows = await db.query(
    `SELECT * FROM fincra_wallet_funding_requests WHERE ${where} AND expires_at > NOW() ORDER BY id DESC LIMIT 1`,
    params
  );
  return rows[0] || null;
}

async function storeFincraRequest(userId, account, rawPayload, amount) {
  const now = formatSqlDate();
  const expiresAt = account.expiresAt || formatExpiryDate();
  const parsedExpiresAt = new Date(expiresAt);
  const expirySql = Number.isNaN(parsedExpiresAt.getTime()) ? formatExpiryDate() : parsedExpiresAt.toISOString().slice(0, 19).replace('T', ' ');
  const payloadJson = rawPayload ? JSON.stringify(rawPayload) : null;

  await db.query(
    `
      INSERT INTO fincra_wallet_funding_requests (
        user_id, amount, merchant_reference, virtual_account_id, account_name, account_number,
        bank_name, channel, expires_at, status, raw_payload, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        amount = VALUES(amount),
        virtual_account_id = VALUES(virtual_account_id),
        account_name = VALUES(account_name),
        account_number = VALUES(account_number),
        bank_name = VALUES(bank_name),
        channel = VALUES(channel),
        expires_at = VALUES(expires_at),
        status = VALUES(status),
        raw_payload = VALUES(raw_payload),
        updated_at = VALUES(updated_at)
    `,
    [
      userId,
      Number(amount),
      account.reference,
      account.id || null,
      account.accountName,
      account.accountNumber,
      account.bankName,
      FINCRA_TRANSFER_CHANNEL,
      expirySql,
      'pending',
      payloadJson,
      now,
      now,
    ]
  );
}

async function creditWalletFromFincraCollection({ userId, reference, amount, rawPayload, receiptData }) {
  if (!userId || !reference || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    return false;
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.execute('SELECT id, status FROM user_transaction WHERE txn_id = ? LIMIT 1 FOR UPDATE', [reference]);
    const existing = existingRows[0];
    if (existing && String(existing.status) === '1') {
      await conn.commit();
      conn.release();
      return true;
    }

    const [walletRows] = await conn.execute('SELECT * FROM user_wallet WHERE user_id = ? FOR UPDATE', [userId]);
    const wallet = walletRows[0];
    if (!wallet) {
      await conn.rollback();
      conn.release();
      return false;
    }

    const numericAmount = Number(amount);
    const now = formatSqlDate();
    const nextBalance = Number(wallet.balance || 0) + numericAmount;
    const nextRecharge = Number(wallet.total_recharge || 0) + numericAmount;
    const receipt = receiptData ? JSON.stringify(receiptData) : JSON.stringify(rawPayload || {});

    if (existing) {
      await conn.execute('UPDATE user_transaction SET amount = ?, date = ?, type = ?, receipt = ?, status = ? WHERE txn_id = ?', [
        numericAmount,
        now,
        'Fincra Transfer',
        receipt,
        '1',
        reference,
      ]);
    } else {
      await conn.execute(
        'INSERT INTO user_transaction (user_id, amount, date, type, txn_id, receipt, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, numericAmount, now, 'Fincra Transfer', reference, receipt, '1']
      );
    }

    await conn.execute('UPDATE user_wallet SET balance = ?, total_recharge = ? WHERE user_id = ?', [
      nextBalance,
      nextRecharge,
      userId,
    ]);

    await conn.commit();
    conn.release();
    return true;
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback failures
    }
    conn.release();
    throw error;
  }
}

async function fetchFundingAccountByUser(userId) {
  const rows = await db.query(
    'SELECT * FROM wallet_funding_accounts WHERE user_id = ? AND provider = ? LIMIT 1',
    [userId, 'paystack']
  );
  return rows[0] || null;
}

async function upsertFundingAccount(userId, account, rawPayload) {
  const now = formatSqlDate();
  const payloadJson = rawPayload ? JSON.stringify(rawPayload) : null;
  await db.query(
    `
      INSERT INTO wallet_funding_accounts (
        user_id, provider, customer_id, customer_code, dedicated_account_id,
        account_name, account_number, bank_name, bank_slug, reference, status,
        raw_payload, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        customer_id = VALUES(customer_id),
        customer_code = VALUES(customer_code),
        dedicated_account_id = VALUES(dedicated_account_id),
        account_name = VALUES(account_name),
        account_number = VALUES(account_number),
        bank_name = VALUES(bank_name),
        bank_slug = VALUES(bank_slug),
        reference = VALUES(reference),
        status = VALUES(status),
        raw_payload = VALUES(raw_payload),
        updated_at = VALUES(updated_at)
    `,
    [
      userId,
      'paystack',
      account.customer_id || null,
      account.customer_code || null,
      account.dedicated_account_id || null,
      account.account_name,
      account.account_number,
      account.bank_name,
      account.bank_slug || null,
      account.reference || null,
      account.status || 'active',
      payloadJson,
      now,
      now
    ]
  );
}

function serializeFundingAccount(row) {
  if (!row) return null;
  return {
    provider: row.provider,
    customer_id: row.customer_id,
    customer_code: row.customer_code,
    dedicated_account_id: row.dedicated_account_id,
    account_name: row.account_name,
    account_number: row.account_number,
    bank_name: row.bank_name,
    bank_slug: row.bank_slug,
    reference: row.reference,
    status: row.status,
  };
}

async function fetchWalletFundingUser({ customerCode, accountNumber }) {
  const params = [];
  const clauses = [];

  if (customerCode) {
    clauses.push('customer_code = ?');
    params.push(customerCode);
  }

  if (accountNumber) {
    clauses.push('account_number = ?');
    params.push(accountNumber);
  }

  if (!clauses.length) {
    return null;
  }

  const rows = await db.query(
    `SELECT * FROM wallet_funding_accounts WHERE ${clauses.join(' OR ')} LIMIT 1`,
    params
  );
  return rows[0] || null;
}

async function creditWalletFromFunding({ userId, amount, reference, rawPayload, receiptData, transactionType = 'Paystack DVA Funding' }) {
  if (!userId || !amount || !reference) {
    return false;
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.execute('SELECT id, status FROM user_transaction WHERE txn_id = ? LIMIT 1 FOR UPDATE', [reference]);
    const existing = existingRows[0];
    if (existing && String(existing.status) === '1') {
      await conn.commit();
      conn.release();
      return true;
    }

    const [walletRows] = await conn.execute('SELECT * FROM user_wallet WHERE user_id = ? FOR UPDATE', [userId]);
    const wallet = walletRows[0];
    if (!wallet) {
      await conn.rollback();
      conn.release();
      return false;
    }

    const numericAmount = Number(amount);
    const now = formatSqlDate();
    const nextBalance = Number(wallet.balance || 0) + numericAmount;
    const nextRecharge = Number(wallet.total_recharge || 0) + numericAmount;
    const receipt = receiptData ? JSON.stringify(receiptData) : JSON.stringify(rawPayload || {});

    if (existing) {
      await conn.execute('UPDATE user_transaction SET amount = ?, date = ?, type = ?, receipt = ?, status = ? WHERE txn_id = ?', [
        numericAmount,
        now,
        transactionType,
        receipt,
        '1',
        reference
      ]);
    } else {
      await conn.execute(
        'INSERT INTO user_transaction (user_id, amount, date, type, txn_id, receipt, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [userId, numericAmount, now, transactionType, reference, receipt, '1']
      );
    }

    await conn.execute('UPDATE user_wallet SET balance = ?, total_recharge = ? WHERE user_id = ?', [
      nextBalance,
      nextRecharge,
      userId
    ]);

    await conn.commit();
    conn.release();
    return true;
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // ignore rollback failures
    }
    conn.release();
    throw error;
  }
}

function isPaystackDedicatedTransfer(data) {
  const authorization = data?.authorization || {};
  const channel = normalizeProviderSlug(firstNonEmpty(data?.channel, authorization?.channel));
  const cardType = normalizeProviderSlug(firstNonEmpty(authorization?.card_type, data?.card_type));
  return (
    channel.includes('dedicated') ||
    channel.includes('bank') ||
    channel.includes('transfer') ||
    cardType === 'transfer' ||
    cardType.includes('dedicated')
  );
}

function extractFundingIdentifiers(data) {
  const authorization = data?.authorization || {};
  const customer = data?.customer || {};
  return {
    reference: firstNonEmpty(data?.reference, data?.trxref, data?.transaction_reference),
    customerCode: firstNonEmpty(customer?.customer_code, customer?.code, data?.metadata?.customer_code, data?.metadata?.customer),
    accountNumber: firstNonEmpty(
      authorization?.receiver_bank_account_number,
      authorization?.account_number,
      data?.metadata?.account_number,
      data?.metadata?.receiver_bank_account_number
    )
  };
}

async function createPaystackCustomer(user) {
  const secret = PAYSTACK_SECRET;
  const nameParts = splitName(user.name || user.full_name || user.username || user.email);
  const phone = firstNonEmpty(user.phone_number, user.phone, user.mobile);
  const payload = {
    email: user.email,
    first_name: nameParts.firstName,
    last_name: nameParts.lastName,
  };

  if (phone) {
    payload.phone = phone;
  }

  const response = await axios.post('https://api.paystack.co/customer', payload, {
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json'
    },
    timeout: 30000
  });

  const body = response.data || {};
  if (!body.status || !body.data) {
    throw new Error(body.message || 'Failed to create Paystack customer');
  }

  return body.data;
}

async function createPaystackDedicatedAccount(customer, user, preferredBank = PAYSTACK_DVA_PREFERRED_BANK) {
  const secret = PAYSTACK_SECRET;
  const nameParts = splitName(user.name || user.full_name || user.username || user.email);
  const phone = firstNonEmpty(user.phone_number, user.phone, user.mobile);
  const payload = {
    customer: customer.customer_code || customer.id,
    first_name: nameParts.firstName,
    last_name: nameParts.lastName,
  };

  if (preferredBank) {
    payload.preferred_bank = preferredBank;
  }

  if (phone) {
    payload.phone = phone;
  }

  const response = await axios.post('https://api.paystack.co/dedicated_account', payload, {
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json'
    },
    timeout: 30000
  });

  const body = response.data || {};
  if (!body.status || !body.data) {
    throw new Error(body.message || 'Failed to create dedicated account');
  }

  return body.data;
}

async function createDedicatedAccountWithFallback(customer, user) {
  const attempts = [PAYSTACK_DVA_PREFERRED_BANK, undefined];
  let lastError = null;

  for (const preferredBank of attempts) {
    try {
      return await createPaystackDedicatedAccount(customer, user, preferredBank);
    } catch (error) {
      lastError = error;
      const paystackMessage = error?.response?.data?.message || error?.response?.data?.error || error?.message || '';
      const bankSlug = String(preferredBank || '').trim();
      console.warn(
        '[Paystack DVA] create failed',
        bankSlug ? `bank=${bankSlug}` : 'bank=auto',
        paystackMessage
      );

      const normalizedMessage = paystackMessage.toLowerCase();
      if (
        normalizedMessage.includes('dedicated nuban is not available') ||
        normalizedMessage.includes('not available for your business') ||
        normalizedMessage.includes('access denied')
      ) {
        const featureError = new Error(paystackMessage || 'Dedicated virtual accounts are not enabled for this business');
        featureError.code = 'PAYSTACK_DVA_NOT_ENABLED';
        featureError.details = error?.response?.data || null;
        throw featureError;
      }
    }
  }

  throw lastError || new Error('Failed to create dedicated account');
}

async function fetchFundingRecordByReference(reference) {
  const rows = await db.query('SELECT id, status, user_id FROM user_transaction WHERE txn_id = ? LIMIT 1', [reference]);
  return rows[0] || null;
}

router.post('/fincra/account', auth, async (req, res) => {
  try {
    if (!FINCRA_API_KEY || !FINCRA_BASE_URL) {
      return sendError(res, 500, 'FINCRA_NOT_CONFIGURED', 'Fincra is not configured');
    }

    const userId = req.auth.user;
    const amount = Number(req.body.amount || 0);
    const purpose = normalizeFundingPurpose(req.body.purpose);
    const platform = firstNonEmpty(req.body.platform);
    const accountIdentifier = firstNonEmpty(req.body.account_identifier);
    if (!amount || amount <= 0) {
      return sendError(res, 400, 'INVALID_AMOUNT', 'Invalid amount');
    }

    await ensureFincraFundingSchema();
    const userRows = await db.query('SELECT id, name, email, phone_number FROM user_data WHERE id = ? LIMIT 1', [userId]);
    const user = userRows[0];
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }

    const existing = await fetchLatestFincraRequest(userId, amount);
    if (existing) {
      return sendSuccess(res, 200, 'Fincra account loaded', {
        account: {
          provider: 'fincra',
          account_name: existing.account_name,
          account_number: existing.account_number,
          bank_name: existing.bank_name,
          merchant_reference: existing.merchant_reference,
          expires_at: existing.expires_at,
          status: existing.status,
          expected_amount: Number(existing.amount || amount),
        },
        created: false,
      });
    }

    const merchantReference = `fincra_wallet_${userId}_${Date.now()}`;
    const payload = {
      amount: Number(amount).toFixed(2),
      merchantReference,
      channel: FINCRA_TRANSFER_CHANNEL,
      expiresAt: String(FINCRA_ACCOUNT_EXPIRY_MINUTES),
    };

    const response = await axios.post(getFincraApiUrl('/profile/virtual-accounts/transfer'), payload, {
      headers: buildFincraHeaders(),
      timeout: 30000,
    });

    const body = response.data || {};
    if (!body.status && !body.success && !body.data) {
      return sendError(res, 502, 'FINCRA_ACCOUNT_CREATE_FAILED', 'Unable to create dedicated account', body);
    }

    const account = parseFincraAccountInfo(body);
    if (!account.accountNumber) {
      return sendError(res, 502, 'FINCRA_ACCOUNT_CREATE_FAILED', 'No account number returned from Fincra', body);
    }

    await storeFincraRequest(userId, account, body, amount);
    await db.query(
      'INSERT INTO user_transaction (user_id, amount, date, type, txn_id, receipt, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        userId,
        amount,
        formatSqlDate(),
        getFundingTransactionType(purpose, 'Fincra Transfer'),
        account.reference,
        JSON.stringify({
          provider: 'fincra',
          account_number: account.accountNumber,
          account_name: account.accountName,
          bank_name: account.bankName,
          merchant_reference: account.reference,
          expires_at: account.expiresAt,
          purpose: purpose || 'wallet',
          platform: platform || null,
          account_identifier: accountIdentifier || null,
        }),
        '2',
      ]
    );

    return sendSuccess(res, 200, 'Dedicated account created', {
      account: {
        provider: 'fincra',
        account_name: account.accountName,
        account_number: account.accountNumber,
        bank_name: account.bankName,
        merchant_reference: account.reference,
        expires_at: account.expiresAt,
        status: 'pending',
        expected_amount: amount,
      },
      created: true,
    });
  } catch (error) {
    console.error('Fincra account create error', error?.response?.data || error.message || error);
    return sendError(res, 500, 'FINCRA_ACCOUNT_CREATE_FAILED', 'Unable to create dedicated account', error?.response?.data || error.message);
  }
});

router.get('/fincra/account', auth, async (req, res) => {
  try {
    await ensureFincraFundingSchema();
    const userId = req.auth.user;
    const amount = Number(req.query.amount || 0);
    const existing = await fetchLatestFincraRequest(userId, amount);
    if (!existing) {
      return sendError(res, 404, 'FINCRA_ACCOUNT_NOT_FOUND', 'Dedicated account not found');
    }

    return sendSuccess(res, 200, 'Fincra account loaded', {
      account: {
        provider: 'fincra',
        account_name: existing.account_name,
        account_number: existing.account_number,
        bank_name: existing.bank_name,
        merchant_reference: existing.merchant_reference,
        expires_at: existing.expires_at,
        status: existing.status,
        expected_amount: Number(existing.amount || amount || 0),
      },
      created: false,
    });
  } catch (error) {
    return sendError(res, 500, 'FINCRA_ACCOUNT_LOOKUP_FAILED', 'Unable to load dedicated account', error.message);
  }
});

router.post('/fincra/requery', auth, async (req, res) => {
  try {
    if (!FINCRA_API_KEY || !FINCRA_BASE_URL) {
      return sendError(res, 500, 'FINCRA_NOT_CONFIGURED', 'Fincra is not configured');
    }

    await ensureFincraFundingSchema();
    const userId = req.auth.user;
    const merchantReference = (req.body.merchant_reference || '').toString().trim();
    const existing = merchantReference
      ? (await db.query('SELECT * FROM fincra_wallet_funding_requests WHERE user_id = ? AND merchant_reference = ? LIMIT 1', [userId, merchantReference]))[0]
      : await fetchLatestFincraRequest(userId);

    if (!existing) {
      return sendError(res, 404, 'FINCRA_ACCOUNT_NOT_FOUND', 'Dedicated account not found');
    }

    const response = await axios.get(getFincraApiUrl(`/collections/merchant-reference/${encodeURIComponent(existing.merchant_reference)}`), {
      headers: buildFincraHeaders(),
      timeout: 30000,
    });

    const body = response.data || {};
    return sendSuccess(res, 200, 'Fincra requery complete', { response: body.data || body });
  } catch (error) {
    console.error('Fincra requery error', error?.response?.data || error.message || error);
    return sendError(res, 500, 'FINCRA_REQUERY_FAILED', 'Unable to requery dedicated account', error?.response?.data || error.message);
  }
});

router.post('/fincra/webhook', async (req, res) => {
  try {
    if (!FINCRA_WEBHOOK_SECRET) {
      return res.status(500).send('Fincra not configured');
    }

    const signature = req.headers.signature || req.headers['x-fincra-signature'] || req.headers['x-signature'];
    const payload = req.rawBody || JSON.stringify(req.body || {});
    const digest = crypto.createHmac('sha512', FINCRA_WEBHOOK_SECRET).update(payload).digest('hex');
    if (!signature || String(signature).trim() !== digest) {
      return res.status(401).send('Invalid signature');
    }

    const eventType = String(req.body?.event || req.body?.type || '').trim().toLowerCase();
    if (eventType !== 'collection.successful' && eventType !== 'collection.completed') {
      return res.status(200).send('Webhook received');
    }

    const collection = parseFincraCollection(req.body);
    if (!collection.reference && !collection.merchantReference) {
      return res.status(200).send('Webhook received');
    }

    await ensureFincraFundingSchema();
    const queryParams = [];
    const where = [];
    if (collection.reference) {
      where.push('merchant_reference = ?');
      queryParams.push(collection.reference);
    }
    if (collection.virtualAccountId) {
      where.push('virtual_account_id = ?');
      queryParams.push(collection.virtualAccountId);
    }

    const requestRows = await db.query(
      `SELECT * FROM fincra_wallet_funding_requests WHERE ${where.join(' OR ')} LIMIT 1`,
      queryParams
    );
    const requestRow = requestRows[0];
    if (!requestRow) {
      return res.status(200).send('Webhook received');
    }

    const settledAmount = Number(collection.amountSettled || collection.destinationAmount || collection.amountReceived || requestRow.amount || 0);
    if (!settledAmount || settledAmount <= 0) {
      return res.status(200).send('Webhook received');
    }

    const credited = await creditWalletFromFincraCollection({
      userId: requestRow.user_id,
      reference: requestRow.merchant_reference,
      amount: settledAmount,
      rawPayload: req.body,
      receiptData: {
        provider: 'fincra',
        merchant_reference: requestRow.merchant_reference,
        account_number: requestRow.account_number,
        account_name: requestRow.account_name,
        bank_name: requestRow.bank_name,
        settled_amount: settledAmount,
        reference: collection.reference,
      },
    });

    if (credited) {
      await db.query(
        'UPDATE fincra_wallet_funding_requests SET status = ?, updated_at = ? WHERE merchant_reference = ?',
        ['successful', formatSqlDate(), requestRow.merchant_reference]
      );
      return res.status(200).send('Webhook received');
    }

    return res.status(200).send('Webhook received');
  } catch (error) {
    console.error('Fincra webhook error', error?.response?.data || error.message || error);
    return res.status(500).send('Webhook processing failed');
  }
});

router.post('/paystack/dedicated-account', auth, async (req, res) => {
  try {
    if (!PAYSTACK_SECRET) {
      return sendError(res, 500, 'PAYSTACK_NOT_CONFIGURED', 'Paystack not configured');
    }

    await ensureWalletFundingSchema();
    const userId = req.auth.user;
    const userRows = await db.query('SELECT * FROM user_data WHERE id = ? LIMIT 1', [userId]);
    const user = userRows[0];
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }
    if (!firstNonEmpty(user.phone_number, user.phone, user.mobile)) {
      return sendError(res, 400, 'PHONE_REQUIRED', 'Please add a phone number to your profile before creating a dedicated account.');
    }

    const existing = await fetchFundingAccountByUser(userId);
    if (existing) {
      return sendSuccess(res, 200, 'Dedicated account loaded', { account: serializeFundingAccount(existing), created: false });
    }

    const customer = await createPaystackCustomer(user);
    const dedicatedAccount = await createDedicatedAccountWithFallback(customer, user);
    const accountData = {
      customer_id: customer.id || dedicatedAccount.customer_id || null,
      customer_code: customer.customer_code || dedicatedAccount.customer?.customer_code || dedicatedAccount.customer_code || null,
      dedicated_account_id: dedicatedAccount.id || null,
      account_name: dedicatedAccount.account_name || user.name || user.email,
      account_number: dedicatedAccount.account_number,
      bank_name: dedicatedAccount.bank_name || dedicatedAccount.bank?.name || dedicatedAccount.bank?.slug || 'Paystack Bank',
      bank_slug: dedicatedAccount.bank?.slug || dedicatedAccount.bank_slug || PAYSTACK_DVA_PREFERRED_BANK,
      reference: dedicatedAccount.reference || null,
      status: dedicatedAccount.status || 'active',
    };

    await upsertFundingAccount(userId, accountData, dedicatedAccount);
    return sendSuccess(res, 200, 'Dedicated account created', { account: accountData, created: true });
  } catch (error) {
    console.error('Dedicated account create error', error?.response?.data || error.message || error);
    const code = error?.code === 'PAYSTACK_DVA_NOT_ENABLED'
      ? 'PAYSTACK_DVA_NOT_ENABLED'
      : 'DEDICATED_ACCOUNT_CREATE_FAILED';
    const message = code === 'PAYSTACK_DVA_NOT_ENABLED'
      ? 'Paystack has not enabled Dedicated Virtual Accounts for this business yet.'
      : 'Unable to create dedicated account';
    return sendError(res, 400, code, message, error?.details || error?.response?.data || error.message);
  }
});

router.get('/paystack/dedicated-account', auth, async (req, res) => {
  try {
    await ensureWalletFundingSchema();
    const userId = req.auth.user;
    const userRows = await db.query('SELECT * FROM user_data WHERE id = ? LIMIT 1', [userId]);
    const user = userRows[0];
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }
    if (!firstNonEmpty(user.phone_number, user.phone, user.mobile)) {
      return sendError(res, 400, 'PHONE_REQUIRED', 'Please add a phone number to your profile before creating a dedicated account.');
    }
    const existing = await fetchFundingAccountByUser(userId);
    if (!existing) {
      return sendError(res, 404, 'DEDICATED_ACCOUNT_NOT_FOUND', 'Dedicated account not found');
    }

    return sendSuccess(res, 200, 'Dedicated account loaded', { account: serializeFundingAccount(existing), created: false });
  } catch (error) {
    return sendError(res, 500, 'DEDICATED_ACCOUNT_LOOKUP_FAILED', 'Unable to load dedicated account', error.message);
  }
});

router.post('/paystack/dedicated-account/requery', auth, async (req, res) => {
  try {
    if (!PAYSTACK_SECRET) {
      return sendError(res, 500, 'PAYSTACK_NOT_CONFIGURED', 'Paystack not configured');
    }

    await ensureWalletFundingSchema();
    const userId = req.auth.user;
    const existing = await fetchFundingAccountByUser(userId);
    if (!existing) {
      return sendError(res, 404, 'DEDICATED_ACCOUNT_NOT_FOUND', 'Dedicated account not found');
    }

    const queryResponse = await axios.get(
      `https://api.paystack.co/dedicated_account/requery?account_number=${encodeURIComponent(existing.account_number)}&provider_slug=${encodeURIComponent(existing.bank_slug || PAYSTACK_DVA_PREFERRED_BANK)}`,
      {
        headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
        timeout: 30000
      }
    );

    const body = queryResponse.data || {};
    if (!body.status) {
      return sendError(res, 502, 'DEDICATED_ACCOUNT_REQUERY_FAILED', body.message || 'Failed to requery dedicated account', body);
    }

    return sendSuccess(res, 200, 'Transfer requery requested', { response: body.data || body });
  } catch (error) {
    console.error('Dedicated account requery error', error?.response?.data || error.message || error);
    return sendError(res, 500, 'DEDICATED_ACCOUNT_REQUERY_FAILED', 'Unable to requery dedicated account', error?.response?.data || error.message);
  }
});

function verifyPaystackWebhookSignature(req) {
  const rawBody = Buffer.isBuffer(req.rawBody) ? req.rawBody : null;
  if (!rawBody) return false;

  const legacySignature = req.headers['x-paystack-signature'];
  if (legacySignature && /^[a-f0-9]{128}$/i.test(legacySignature)) {
    const expected = crypto.createHmac('sha512', PAYSTACK_SECRET).update(rawBody).digest();
    const received = Buffer.from(legacySignature, 'hex');
    if (received.length === expected.length && crypto.timingSafeEqual(expected, received)) return true;
  }

  const currentSignature = req.headers['paystack-signature'];
  const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (!currentSignature || !webhookSecret) return false;

  let timestamp = null;
  const signatures = [];
  for (const part of String(currentSignature).split(',')) {
    const [key, ...rest] = part.trim().split('=');
    const value = rest.join('=');
    if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value);
    if (key === 'v1' && value) signatures.push(value.split(':').pop());
  }
  if (!timestamp || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) return false;

  const expected = crypto.createHmac('sha512', webhookSecret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest();
  return signatures.some((signature) => {
    if (!/^[a-f0-9]{128}$/i.test(signature)) return false;
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && crypto.timingSafeEqual(expected, received);
  });
}
router.post('/paystack/webhook', async (req, res) => {
  try {
    if (!PAYSTACK_SECRET) {
      console.error('[Paystack webhook] No Paystack secret is configured');
      return res.status(500).send('Paystack not configured');
    }

    if (!verifyPaystackWebhookSignature(req)) {
      console.error('[Paystack webhook] Signature verification failed');
      return res.status(401).send('Invalid signature');
    }
    const event = req.body || {};
    const eventType = String(event.event || '').trim();
    const data = event.data || {};

    if (eventType === 'dedicatedaccount.assign.success') {
      const identifiers = extractFundingIdentifiers(data);
      const account = await fetchWalletFundingUser({
        customerCode: identifiers.customerCode,
        accountNumber: identifiers.accountNumber || data.dedicated_account?.account_number,
      });

      if (!account) {
        console.warn('[Paystack webhook] Account assignment received but no app account matched');
        return res.status(500).send('Dedicated account mapping not found');
      }

      const dedicatedAccount = data.dedicated_account || data;
      await upsertFundingAccount(account.user_id, {
        customer_id: data.customer?.id || account.customer_id || null,
        customer_code: identifiers.customerCode || data.customer?.customer_code || account.customer_code,
        dedicated_account_id: dedicatedAccount.id || account.dedicated_account_id || null,
        account_name: firstNonEmpty(dedicatedAccount.account_name, account.account_name),
        account_number: firstNonEmpty(dedicatedAccount.account_number, account.account_number),
        bank_name: firstNonEmpty(dedicatedAccount.bank?.name, dedicatedAccount.bank_name, account.bank_name),
        bank_slug: firstNonEmpty(dedicatedAccount.bank?.slug, dedicatedAccount.bank_slug, account.bank_slug),
        reference: firstNonEmpty(dedicatedAccount.reference, account.reference),
        status: firstNonEmpty(dedicatedAccount.status, account.status, 'active'),
      }, data);

      return res.status(200).send('Webhook received');
    }

    if (eventType !== 'charge.success') {
      return res.status(200).send('Webhook received');
    }

    if (String(data.status || '').toLowerCase() !== 'success') {
      return res.status(200).send('Charge not successful');
    }

    const identifiers = extractFundingIdentifiers(data);
    const reference = String(identifiers.reference || data.id || '');
    const amount = Number(data.amount || 0) / 100;
    if (!reference || !Number.isFinite(amount) || amount <= 0) {
      console.error('[Paystack webhook] Successful charge missing a valid reference or amount');
      return res.status(400).send('Invalid charge details');
    }

    const account = await fetchWalletFundingUser({
      customerCode: identifiers.customerCode,
      accountNumber: identifiers.accountNumber,
    });

    const pendingTransaction = account ? null : await fetchFundingRecordByReference(reference);
    const metadataUserId = data.metadata?.user_id || data.metadata?.userId;
    const userId = account?.user_id || metadataUserId || pendingTransaction?.user_id;

    if (!userId) {
      if (isPaystackDedicatedTransfer(data)) {
        console.warn('[Paystack webhook] Dedicated transfer received but no wallet account matched');
        return res.status(500).send('Wallet account mapping not found');
      }
      // This Paystack charge belongs to another product and has no app wallet transaction.
      return res.status(200).send('Webhook ignored');
    }

    const transactionType = account ? 'Paystack DVA Funding' : 'Paystack Card Funding';
    const credited = await creditWalletFromFunding({
      userId,
      amount,
      reference,
      rawPayload: data,
      transactionType,
      receiptData: {
        event: eventType,
        reference,
        amount,
        funding_method: account ? 'bank_transfer' : 'card',
        account_number: account?.account_number || identifiers.accountNumber || null,
        bank_name: account?.bank_name || null,
        customer_code: account?.customer_code || identifiers.customerCode || null,
      },
    });

    if (!credited) {
      console.error('[Paystack webhook] Wallet credit failed: no wallet found for matched user');
      return res.status(500).send('Wallet not found');
    }

    console.info('[Paystack webhook] Charge processed', {
      event: eventType,
      fundingMethod: account ? 'bank_transfer' : 'card',
      accountMatched: Boolean(account),
      creditedAmount: amount,
      duplicateSafe: true,
    });
    return res.status(200).send('Webhook received');
  } catch (error) {
    console.error('[Paystack webhook] Processing failed:', error?.response?.data || error.message || error);
    return res.status(500).send('Webhook processing failed');
  }
});
// Accept multiple environment variable names for Paystack secret to be
// compatible with existing `.env.example` values and different naming
// conventions across deployments.
const PAYSTACK_SECRET = (process.env.PAYSTACK_SECRET || process.env.PAYSTACK_SECRET_KEY || process.env.PAYSTACK_SK || '').trim();

function formatSqlDate(date = new Date()) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function normalizeFundingPurpose(value) {
  return String(value || '').trim().toLowerCase();
}

function getFundingTransactionType(purpose, fallback) {
  return normalizeFundingPurpose(purpose) === 'betting' ? 'Betting Top Up' : fallback;
}

router.post('/promocode', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const promocode = (req.body.code || '').trim();
    if (!promocode) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Enter code');
    }

    const promoRows = await db.query('SELECT * FROM promocode WHERE promocode = ?', [promocode]);
    if (!promoRows.length) {
      return sendError(res, 400, 'INVALID_PROMOCODE', 'Invalid promocode');
    }

    const promo = promoRows[0];
    const usedByUser = await db.query('SELECT * FROM promocode_history WHERE code_id = ? AND user_id = ?', [promo.id, userId]);
    if (usedByUser.length) {
      return sendError(res, 409, 'PROMOCODE_ALREADY_REDEEMED', 'You have already redeemed this promocode');
    }

    const totalRedeems = await db.query('SELECT COUNT(*) AS count FROM promocode_history WHERE code_id = ?', [promo.id]);
    const redeemedCount = Number(totalRedeems[0]?.count || 0);

    if (Number(promo.for_user) <= redeemedCount) {
      return sendError(res, 410, 'PROMOCODE_EXPIRED', 'Promocode expired');
    }

    const walletRows = await db.query('SELECT * FROM user_wallet WHERE user_id = ?', [userId]);
    if (!walletRows.length) {
      return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    const wallet = walletRows[0];
    const amount = parseFloat(promo.amount || 0);
    const newBalance = parseFloat(wallet.balance || 0) + amount;
    const newTotalRecharge = parseFloat(wallet.total_recharge || 0) + amount;
    const now = formatSqlDate();

    await db.query('INSERT INTO promocode_history (user_id, promocode, code_id, amount, date, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, promocode, promo.id, amount, now, '1']);
    await db.query('UPDATE user_wallet SET balance = ?, total_recharge = ? WHERE user_id = ?', [newBalance, newTotalRecharge, userId]);
    await db.query('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, amount, now, 'Promocode Redeem', promocode, '1']);

    return sendSuccess(res, 200, 'Promocode redeemed successfully');
  } catch (error) {
    return sendError(res, 500, 'PROMOCODE_REDEEM_FAILED', 'Server error', error.message);
  }
});

router.post('/refer_redeem', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const amount = parseFloat(req.body.amount || 0);
    if (!amount || amount <= 0) {
      return sendError(res, 400, 'INVALID_AMOUNT', 'Enter a valid amount');
    }

    const settings = await getSettings();
    const minRedeem = parseFloat(settings.min_redeem || 0);
    if (amount < minRedeem) {
      return sendError(res, 400, 'MINIMUM_REDEEM_NOT_MET', `Minimum transfer amount is ₹${minRedeem}`);
    }

    const referRows = await db.query('SELECT * FROM refer_data WHERE user_id = ?', [userId]);
    if (!referRows.length) {
      return sendError(res, 404, 'REFER_DATA_NOT_FOUND', 'Refer data not found');
    }

    const referData = referRows[0];
    const referBalance = parseFloat(referData.balance || 0);
    if (referBalance < amount) {
      return sendError(res, 400, 'INSUFFICIENT_REFER_BALANCE', 'Not enough refer balance', { balance: referBalance, required: amount });
    }

    const walletRows = await db.query('SELECT * FROM user_wallet WHERE user_id = ?', [userId]);
    if (!walletRows.length) {
      return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    const wallet = walletRows[0];
    const newBalance = parseFloat(wallet.balance || 0) + amount;
    const newTotalRecharge = parseFloat(wallet.total_recharge || 0) + amount;
    const newReferBalance = referBalance - amount;
    const newTransfer = parseFloat(referData.transfer || 0) + amount;
    const now = formatSqlDate();

    await db.query('UPDATE user_wallet SET balance = ?, total_recharge = ? WHERE user_id = ?', [newBalance, newTotalRecharge, userId]);
    await db.query('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, amount, now, 'Refer Reward', 'reward', '1']);
    await db.query('INSERT INTO refer_history (user_id, type, date, status, amount) VALUES (?, ?, ?, ?, ?)', [userId, 'debit', now, '1', amount]);
    await db.query('UPDATE refer_data SET balance = ?, transfer = ? WHERE user_id = ?', [newReferBalance, newTransfer, userId]);

    return sendSuccess(res, 200, 'Transfer successful');
  } catch (error) {
    return sendError(res, 500, 'REFER_REDEEM_FAILED', 'Server error', error.message);
  }
});

router.post('/upi', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const txnId = (req.body.txn_id || '').trim();
    if (!txnId) {
      return sendError(res, 400, 'INVALID_TXN_ID', 'Invalid transaction id');
    }
    if (!/^[a-zA-Z0-9]+$/.test(txnId)) {
      return sendError(res, 400, 'INVALID_TXN_ID', 'Symbols are not allowed');
    }
    if (txnId.length > 12) {
      return sendError(res, 400, 'TXN_ID_TOO_LONG', 'Transaction id must not exceed 12 digits');
    }
    if (txnId.startsWith('0')) {
      return sendError(res, 400, 'INVALID_TXN_ID', 'Invalid transaction id');
    }

    const existing = await db.query('SELECT id FROM upi_recharge WHERE txn_id = ?', [txnId]);
    if (existing.length) {
      return sendError(res, 409, 'TXN_ID_ALREADY_USED', 'Transaction id already used');
    }

    const settings = await getSettings();
    const upiMerchantId = settings.upi_merchant_id;
    const upiToken = settings.upi_merchant_token;
    const minRecharge = parseFloat(settings.upi_min_recharge || 0);
    if (!upiMerchantId || !upiToken) {
      return sendError(res, 500, 'UPI_NOT_CONFIGURED', 'UPI merchant settings are not configured');
    }

    const walletRows = await db.query('SELECT balance, total_recharge FROM user_wallet WHERE user_id = ?', [userId]);
    if (!walletRows.length) {
      return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    const transactionResponse = await axios.get(`https://payments-tesseract.bharatpe.in/api/v1/merchant/transactions?module=PAYMENT_QR&merchantId=${encodeURIComponent(upiMerchantId)}`, {
      headers: { token: upiToken },
      timeout: 30000
    });

    const transactions = transactionResponse.data?.data?.transactions || [];
    const match = transactions.find((t) => t.bankReferenceNo === txnId);
    if (!match) {
      return sendError(res, 404, 'PAYMENT_NOT_FOUND', 'Payment not found');
    }

    const amount = parseFloat(match.amount || 0);
    if (amount < minRecharge) {
      return sendError(res, 400, 'AMOUNT_BELOW_MINIMUM', `You paid less than ${minRecharge} Rs. Contact support.`);
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('INSERT INTO upi_recharge (user_id, amount, txn_id, recharge_time, status) VALUES (?, ?, ?, ?, ?)', [userId, amount, txnId, formatSqlDate(), '1']);
      await conn.execute('UPDATE user_wallet SET balance = balance + ?, total_recharge = total_recharge + ? WHERE user_id = ?', [amount, amount, userId]);
      await conn.execute('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, amount, formatSqlDate(), 'Upi Recharge', txnId, '1']);

      const referRows = await conn.execute('SELECT * FROM refer_data WHERE user_id = ?', [userId]);
      const referData = referRows[0][0];
      if (referData?.refer_by) {
        const referrerRows = await conn.execute('SELECT * FROM refer_data WHERE own_code = ?', [referData.refer_by]);
        const referrer = referrerRows[0][0];
        if (referrer) {
          const bonus = ((parseFloat(settings.refer_percent || 0) / 100) * amount) || 0;
          if (bonus > 0) {
            await conn.execute('UPDATE refer_data SET balance = balance + ?, total_earn = total_earn + ? WHERE own_code = ?', [bonus, bonus, referData.refer_by]);
          }
        }
      }

      await conn.commit();
      conn.release();
      return sendSuccess(res, 200, 'Wallet credited', { amount });
    } catch (error) {
      await conn.rollback();
      conn.release();
      return sendError(res, 500, 'UPI_TRANSACTION_FAILED', 'Transaction failed', error.message);
    }
  } catch (error) {
    return sendError(res, 500, 'UPI_RECHARGE_FAILED', 'Server error', error.message);
  }
});

router.post('/manual', auth, upload.single('receipt'), async (req, res) => {
  try {
    const userId = req.auth.user;
    const { ref, amount } = req.body;
    if (!ref || !amount) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Required fields not passed');
    }
    if (!req.file) {
      return sendError(res, 400, 'RECEIPT_REQUIRED', 'No receipt uploaded or there was an upload error.');
    }

    const walletRows = await db.query('SELECT * FROM user_data WHERE id = ?', [userId]);
    const userData = walletRows[0];
    const email = userData?.email || 'unknown@example.com';
    const filename = req.file.filename;
    const receiptUrlBase = process.env.MANUAL_REQUESTS_URL || '';
    const previewUrl = receiptUrlBase ? `${receiptUrlBase.replace(/\/$/, '')}/${filename}` : filename;

    const now = formatSqlDate();
    const insertResult = await db.query('INSERT INTO user_transaction (user_id, amount, date, type, receipt, txn_id, status) VALUES (?, ?, ?, ?, ?, ?, ?)', [userId, amount, now, 'Manual', filename, ref, '2']);

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const threadId = process.env.TELEGRAM_THREAD_ID;
    if (botToken && chatId) {
      const message = `⚠*Pending Deposit on ${new Date().toLocaleString('en-US', { timeZone: 'Africa/Lagos', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true })} in tonyixsms.com*\n` +
        `👤 *User:* ${email}\n` +
        `💰 *Amount:* ₦${amount}\n` +
        `📦 *Ref:* ${ref}\n` +
        `[‎](${previewUrl})`;

      try {
        const response = await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          chat_id: chatId,
          message_thread_id: threadId,
          text: message,
          parse_mode: 'Markdown'
        });
        const messageId = response.data?.result?.message_id;
        if (messageId) {
          await db.query('UPDATE user_transaction SET message_id = ? WHERE user_id = ? AND txn_id = ? AND date = ?', [messageId, userId, ref, now]);
        }
      } catch (telegramError) {
        // ignore Telegram delivery failures
      }
    }

    return sendSuccess(res, 200, 'Manual request submitted');
  } catch (error) {
    return sendError(res, 500, 'MANUAL_REQUEST_FAILED', 'Server error', error.message);
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const amount = parseFloat(req.body.amount || 0);
    const paymentMethod = (req.body.payment_method || '').toString().trim();
    const purpose = normalizeFundingPurpose(req.body.purpose);
    const platform = firstNonEmpty(req.body.platform);
    const accountIdentifier = firstNonEmpty(req.body.account_identifier);

    if (paymentMethod !== 'bank_transfer' && (!amount || amount <= 0)) {
      return sendError(res, 400, 'INVALID_AMOUNT', 'Invalid amount');
    }
    if (!paymentMethod) {
      return sendError(res, 400, 'INVALID_PAYMENT_METHOD', 'Payment method is required');
    }

    const walletRows = await db.query('SELECT balance, total_recharge FROM user_wallet WHERE user_id = ?', [userId]);
    if (!walletRows.length) {
      return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    if (paymentMethod === 'bank_transfer') {
      if (!PAYSTACK_SECRET) {
        return sendError(res, 500, 'PAYSTACK_NOT_CONFIGURED', 'Paystack not configured');
      }

      await ensureWalletFundingSchema();
      const userRows = await db.query('SELECT * FROM user_data WHERE id = ? LIMIT 1', [userId]);
      const user = userRows[0];
      if (!user) {
        return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
      }

      const existing = await fetchFundingAccountByUser(userId);
      if (existing) {
        return sendSuccess(res, 200, 'Dedicated account loaded', {
          payment_method: 'bank_transfer',
          account: serializeFundingAccount(existing),
        });
      }

      const customer = await createPaystackCustomer(user);
      const dedicatedAccount = await createPaystackDedicatedAccount(customer, user);
      const accountData = {
        customer_id: customer.id || dedicatedAccount.customer_id || null,
        customer_code: customer.customer_code || dedicatedAccount.customer?.customer_code || dedicatedAccount.customer_code || null,
        dedicated_account_id: dedicatedAccount.id || null,
        account_name: dedicatedAccount.account_name || user.name || user.email,
        account_number: dedicatedAccount.account_number,
        bank_name: dedicatedAccount.bank_name || dedicatedAccount.bank?.name || dedicatedAccount.bank?.slug || 'Paystack Bank',
        bank_slug: dedicatedAccount.bank?.slug || dedicatedAccount.bank_slug || PAYSTACK_DVA_PREFERRED_BANK,
        reference: dedicatedAccount.reference || null,
        status: dedicatedAccount.status || 'active',
      };

      await upsertFundingAccount(userId, accountData, dedicatedAccount);
      return sendSuccess(res, 200, 'Dedicated account created', {
        payment_method: 'bank_transfer',
        account: accountData,
      });
    }

    if (paymentMethod === 'card') {
      if (!PAYSTACK_SECRET) {
        return sendError(res, 500, 'PAYSTACK_NOT_CONFIGURED', 'Paystack not configured');
      }

      // get user email for paystack payload
      const userRows = await db.query('SELECT email FROM user_data WHERE id = ?', [userId]);
      const email = userRows[0]?.email || '';
      const host = req.get('host');
      const protocol = req.protocol;
      const returnUrl = req.body.return_url || `${protocol}://${host}/api/recharge/paystack/done`;

      try {
        const initializeUrl = 'https://api.paystack.co/transaction/initialize';
        const payPayload = {
          email,
          amount: Math.round(amount * 100),
          callback_url: `${protocol}://${host}/api/recharge/paystack/callback?return_url=${encodeURIComponent(returnUrl)}`,
          metadata: { user_id: userId }
        };

        const initResp = await axios.post(initializeUrl, payPayload, { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } });
        const initData = initResp.data;
        if (initData.status && initData.data) {
          const authorizationUrl = initData.data.authorization_url;
          const reference = initData.data.reference;
      const now = formatSqlDate();
      // insert pending transaction (status 2 = pending)
      await db.query(
        'INSERT INTO user_transaction (user_id, amount, date, type, txn_id, receipt, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          userId,
          amount,
          now,
          getFundingTransactionType(purpose, 'Card Recharge'),
          reference,
          JSON.stringify({
            purpose: purpose || 'wallet',
            platform: platform || null,
            account_identifier: accountIdentifier || null,
          }),
          '2',
        ]
      );
      return sendSuccess(res, 200, 'Checkout ready', {
        payment_method: 'card',
        payment_url: authorizationUrl,
        authorization_url: authorizationUrl,
        reference,
          });
        }
        return sendError(res, 502, 'PAYMENT_INIT_FAILED', 'Failed to initialize payment', initData);
      } catch (err) {
        console.error('Paystack init error', err?.response?.data || err.message || err);
        return sendError(res, 500, 'PAYMENT_INIT_FAILED', 'Payment initialization failed', err?.response?.data || err.message);
      }
    }

    return sendError(
      res,
      400,
      'PAYMENT_METHOD_UNSUPPORTED',
      'Only bank transfer and card payments are supported for wallet funding.'
    );
  } catch (error) {
    console.error(error);
    return sendError(res, 500, 'RECHARGE_FAILED', 'Server error', error.message);
  }
});

router.get('/paystack/done', async (req, res) => {
  const status = (req.query.status || 'pending').toString();
  const reference = (req.query.reference || '').toString();
  const amount = (req.query.amount || '').toString();
  const message = status === 'success'
    ? 'Payment verified successfully. You can close this window and return to the app.'
    : status === 'failed'
      ? 'Payment did not complete successfully. You can close this window and try again.'
      : 'Payment processing complete.';

  const html = `<!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>Wallet Funding</title>
      <style>
        body { font-family: Arial, Helvetica, sans-serif; background:#f4f6fb; margin:0; padding:24px; color:#1f2937; }
        .card { max-width: 560px; margin: 48px auto; background:#fff; border-radius:20px; padding:28px; box-shadow:0 12px 40px rgba(15, 23, 42, 0.08); }
        h1 { margin: 0 0 12px; font-size: 24px; }
        p { margin: 8px 0; line-height: 1.6; }
        .meta { margin-top: 18px; padding-top: 18px; border-top: 1px solid #e5e7eb; color:#4b5563; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>Wallet funding</h1>
        <p>${message}</p>
        ${reference ? `<p><strong>Reference:</strong> ${reference}</p>` : ''}
        ${amount ? `<p><strong>Amount:</strong> ₦${amount}</p>` : ''}
        <div class="meta">You can close this page and return to the app.</div>
      </div>
    </body>
  </html>`;

  res.setHeader('Content-Type', 'text/html');
  return res.send(html);
});

// Simulated checkout page for card payments. This renders a minimal HTML page
// that lets the user 'pay' and then calls the `/complete` endpoint to finalize.
router.get('/checkout', async (req, res) => {
  try {
    const token = req.query.token || '';
    const amount = req.query.amount || '';
    const method = req.query.method || 'card';
    const returnUrl = req.query.return_url || '';

    // This checkout route is deprecated when Paystack is used. Return a simple
    // HTML page informing integrators to use the `payment_url` returned by the API.
    const html = `<!doctype html><html><head><meta charset="utf-8" /><title>Payment</title></head><body style="font-family:Arial,Helvetica,sans-serif;padding:24px;background:#f7f7fb"><div style="max-width:640px;margin:40px auto;background:#fff;padding:24px;border-radius:12px;"> <h2>Payment</h2><p>This endpoint is no longer used for card payments. Use the payment_url provided by the API response to open the Paystack checkout.</p></div></body></html>`;

    res.setHeader('Content-Type', 'text/html');
    return res.send(html);
  } catch (err) {
    return res.status(500).send('Server error');
  }
});

router.get('/paystack/callback', async (req, res) => {
  try {
    const reference = (req.query.reference || '').toString();
    const returnUrl = (req.query.return_url || '').toString();
    if (!reference) return res.status(400).send('Missing reference');
    if (!PAYSTACK_SECRET) return res.status(500).send('Paystack not configured');

    // verify transaction with paystack
    const verifyUrl = `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`;
    let verifyResp;
    try {
      verifyResp = await axios.get(verifyUrl, { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` }, timeout: 30000 });
    } catch (err) {
      console.error('Paystack verify error', err?.response?.data || err.message || err);
      return res.status(500).send('Verification failed');
    }

    const vdata = verifyResp.data;
    if (!vdata || !vdata.status || !vdata.data) {
      return res.status(400).send('Invalid verification response');
    }

    const status = vdata.data.status;
    const amountKobo = Number(vdata.data.amount || 0);
    const amount = amountKobo / 100;
    const metadata = vdata.data.metadata || {};

    if (status !== 'success') {
      // redirect back to app with failure
      if (returnUrl) {
        const redirect = `${returnUrl}?status=failed&reference=${encodeURIComponent(reference)}`;
        return res.redirect(302, redirect);
      }
      return res.send('Payment not successful');
    }

    // Find pending transaction by reference
    const pendingRows = await db.query('SELECT * FROM user_transaction WHERE txn_id = ? LIMIT 1', [reference]);
    let userId = pendingRows[0]?.user_id;

    if (!userId && metadata.user_id) {
      userId = metadata.user_id;
    }

    if (!userId) {
      // Can't identify user; redirect with failure
      if (returnUrl) {
        const redirect = `${returnUrl}?status=failed&reference=${encodeURIComponent(reference)}`;
        return res.redirect(302, redirect);
      }
      return res.status(400).send('User not found for transaction');
    }

    // Credit wallet if pending
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      // Only credit if transaction is pending (status '2')
      const trows = await conn.execute('SELECT * FROM user_transaction WHERE txn_id = ? FOR UPDATE', [reference]);
      const tdata = trows[0][0];
      if (tdata && (tdata.status === '1' || tdata.status === '3')) {
        // already processed
      } else if (tdata) {
        await conn.execute('UPDATE user_transaction SET status = ? WHERE txn_id = ?', ['1', reference]);
        await conn.execute('UPDATE user_wallet SET balance = balance + ?, total_recharge = total_recharge + ? WHERE user_id = ?', [amount, amount, userId]);
      } else {
        // no transaction record, create one
        await conn.execute('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, amount, formatSqlDate(), 'Card Recharge', reference, '1']);
        await conn.execute('UPDATE user_wallet SET balance = balance + ?, total_recharge = total_recharge + ? WHERE user_id = ?', [amount, amount, userId]);
      }

      await conn.commit();
      conn.release();

      if (returnUrl) {
        const redirect = `${returnUrl}?status=success&reference=${encodeURIComponent(reference)}&amount=${encodeURIComponent(amount)}`;
        return res.redirect(302, redirect);
      }

      return res.send('Payment verified and wallet credited');
    } catch (err) {
      await conn.rollback();
      conn.release();
      console.error('Error crediting wallet after verify', err);
      if (returnUrl) {
        const redirect = `${returnUrl}?status=failed&reference=${encodeURIComponent(reference)}`;
        return res.redirect(302, redirect);
      }
      return res.status(500).send('Transaction processing failed');
    }
  } catch (err) {
    console.error('paystack callback error', err);
    return res.status(500).send('Server error');
  }
});

// Complete a simulated card payment and credit the user's wallet. Uses `auth`
// middleware to validate the token passed in the request body.
router.post('/complete', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const amount = parseFloat(req.body.amount || 0);
    const paymentMethod = (req.body.payment_method || 'card').toString();

    if (!amount || amount <= 0) {
      return sendError(res, 400, 'INVALID_AMOUNT', 'Invalid amount');
    }

    const now = formatSqlDate();
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE user_wallet SET balance = balance + ?, total_recharge = total_recharge + ? WHERE user_id = ?', [amount, amount, userId]);
      await conn.execute('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, amount, now, `Card Recharge ${paymentMethod}`, `card-${Date.now()}`, '1']);
      await conn.commit();
      conn.release();
      return sendSuccess(res, 200, 'Payment completed and wallet credited');
    } catch (err) {
      await conn.rollback();
      conn.release();
      console.error('Complete payment error', err);
      return sendError(res, 500, 'COMPLETE_PAYMENT_FAILED', 'Transaction failed', err.message);
    }
  } catch (err) {
    console.error('Complete route error', err);
    return sendError(res, 500, 'COMPLETE_PAYMENT_FAILED', 'Server error', err.message);
  }
});

router.post('/paytm', auth, async (req, res) => {
  return sendError(res, 501, 'PAYTM_NOT_IMPLEMENTED', 'Paytm integration not implemented yet');
});

module.exports = router;
