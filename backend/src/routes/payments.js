const express = require('express');
const axios = require('axios');
const db = require('../db');
const auth = require('../middleware/auth');
const { sendError, sendSuccess } = require('../utils/http');

const router = express.Router();

// Accept multiple environment variable names for Paystack secret
const PAYSTACK_SECRET = (process.env.PAYSTACK_SECRET || process.env.PAYSTACK_SECRET_KEY || process.env.PAYSTACK_SK || '').trim();

function formatSqlDate(date = new Date()) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function sendTelegram(message) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  const threadId = process.env.TELEGRAM_THREAD_ID;
  if (!botToken || !chatId) {
    return null;
  }

  try {
    const payload = { chat_id: chatId, text: message, parse_mode: 'Markdown' };
    if (threadId) payload.message_thread_id = threadId;
    const response = await axios.post(`https://api.telegram.org/bot${botToken}/sendMessage`, payload);
    return response.data;
  } catch (error) {
    return null;
  }
}

router.post('/paystack/initiate', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const email = (req.body.email || '').trim();
    let amount = Number(req.body.amount || 0);
    const reference = (req.body.reference || `paystack_${Date.now()}`).trim();

    if (!email || !amount) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Required fields not passed');
    }

    const secretKey = PAYSTACK_SECRET;
    if (!secretKey) {
      return sendError(res, 500, 'PAYSTACK_NOT_CONFIGURED', 'Paystack secret key is not configured');
    }

    if (amount < 1000) {
      amount = Math.round(amount * 100);
    }

    const callbackUrl = process.env.PAYSTACK_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/payments/paystack/callback`;
    const response = await axios.post('https://api.paystack.co/transaction/initialize', {
      email,
      amount,
      callback_url: callbackUrl,
      reference
    }, {
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json'
      }
    });

    const data = response.data;
    if (!data.status) {
      return sendError(res, 502, 'PAYSTACK_INIT_FAILED', data.message || 'Paystack initialization failed', data);
    }

    const now = formatSqlDate();
    await db.query('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, Number(req.body.amount), now, 'Paystack', data.data.reference, '2']);
    return sendSuccess(res, 200, 'Payment initialized', { redirect: data.data.authorization_url, reference: data.data.reference });
  } catch (error) {
    return sendError(res, 500, 'PAYSTACK_INIT_FAILED', 'Server error', error.message);
  }
});

router.get('/paystack/callback', async (req, res) => {
  try {
    const reference = (req.query.reference || '').trim();
    if (!reference) {
      return sendError(res, 400, 'INVALID_REFERENCE', 'No reference supplied');
    }

    const secretKey = PAYSTACK_SECRET;
    if (!secretKey) {
      return sendError(res, 500, 'PAYSTACK_NOT_CONFIGURED', 'Paystack secret key is not configured');
    }

    const response = await axios.get(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secretKey}` }
    });

    const data = response.data;
    if (!data.status || data.data.status !== 'success') {
      return sendError(res, 400, 'PAYMENT_NOT_SUCCESSFUL', data.message || 'Payment not successful', data);
    }

    const transactionRows = await db.query('SELECT * FROM user_transaction WHERE txn_id = ?', [reference]);
    if (!transactionRows.length) {
      return sendError(res, 404, 'TRANSACTION_NOT_FOUND', 'Transaction not found');
    }

    const transaction = transactionRows[0];
    if (transaction.status === '1') {
      return sendSuccess(res, 200, 'Transaction already processed');
    }

    const amountCharged = Number(data.data.amount) / 100;
    const walletRows = await db.query('SELECT * FROM user_wallet WHERE user_id = ?', [transaction.user_id]);
    if (!walletRows.length) {
      return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    const wallet = walletRows[0];
    await db.query('UPDATE user_wallet SET balance = ?, total_recharge = ? WHERE user_id = ?', [Number(wallet.balance) + amountCharged, Number(wallet.total_recharge) + amountCharged, transaction.user_id]);
    await db.query('UPDATE user_transaction SET amount = ?, date = ?, status = ? WHERE txn_id = ?', [amountCharged, formatSqlDate(), '1', reference]);

    return sendSuccess(res, 200, 'Payment verified and wallet credited');
  } catch (error) {
    return sendError(res, 500, 'PAYSTACK_VERIFY_FAILED', 'Server error', error.message);
  }
});

router.post('/flutterwave/initialize', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const email = (req.body.email || '').trim();
    const amount = Number(req.body.amount || 0);
    const ref = (req.body.ref || `flutterwave_${Date.now()}`).trim();

    if (!email || !amount) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Required fields not passed');
    }

    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!secretKey) {
      return sendError(res, 500, 'FLUTTERWAVE_NOT_CONFIGURED', 'Flutterwave secret key is not configured');
    }

    const callbackUrl = process.env.FLUTTERWAVE_CALLBACK_URL || `${req.protocol}://${req.get('host')}/api/payments/flutterwave/callback`;
    const payload = {
      tx_ref: ref,
      amount,
      currency: 'NGN',
      redirect_url: callbackUrl,
      customer: { email },
      customizations: { title: 'Wallet Funding', description: 'Wallet Funding via Flutterwave' }
    };

    const response = await axios.post('https://api.flutterwave.com/v3/payments', payload, {
      headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' }
    });

    const data = response.data;
    if (data.status !== 'success') {
      return sendError(res, 502, 'FLUTTERWAVE_INIT_FAILED', data.message || 'Flutterwave initialization failed', data);
    }

    await db.query('INSERT INTO user_transaction (user_id, amount, date, type, txn_id, status) VALUES (?, ?, ?, ?, ?, ?)', [userId, amount, formatSqlDate(), 'Flutterwave', ref, '2']);
    return sendSuccess(res, 200, 'Payment initialized', { redirect: data.data.link, reference: ref });
  } catch (error) {
    return sendError(res, 500, 'FLUTTERWAVE_INIT_FAILED', 'Server error', error.message);
  }
});

router.get('/flutterwave/callback', async (req, res) => {
  try {
    const transactionId = (req.query.transaction_id || '').trim();
    const txRef = (req.query.tx_ref || '').trim();
    if (!transactionId || !txRef) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Missing transaction details');
    }

    const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
    if (!secretKey) {
      return sendError(res, 500, 'FLUTTERWAVE_NOT_CONFIGURED', 'Flutterwave secret key is not configured');
    }

    const response = await axios.get(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`, {
      headers: { Authorization: `Bearer ${secretKey}` }
    });

    const data = response.data;
    if (data.status !== 'success' || data.data.status !== 'successful') {
      return sendError(res, 400, 'PAYMENT_NOT_SUCCESSFUL', 'Payment was not successful', data);
    }

    if (data.data.currency !== 'NGN') {
      return sendError(res, 400, 'INVALID_CURRENCY', 'Invalid currency received', data.data?.currency);
    }

    const txnRows = await db.query('SELECT * FROM user_transaction WHERE txn_id = ?', [txRef]);
    if (!txnRows.length) {
      return sendError(res, 404, 'TRANSACTION_NOT_FOUND', 'Transaction not found');
    }

    const transaction = txnRows[0];
    if (transaction.status === '1') {
      return sendSuccess(res, 200, 'Transaction already processed');
    }

    const amountCharged = Math.round(Number(data.data.amount));
    const walletRows = await db.query('SELECT * FROM user_wallet WHERE user_id = ?', [transaction.user_id]);
    if (!walletRows.length) {
      return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    const wallet = walletRows[0];
    await db.query('UPDATE user_wallet SET balance = ?, total_recharge = ? WHERE user_id = ?', [Number(wallet.balance) + amountCharged, Number(wallet.total_recharge) + amountCharged, transaction.user_id]);
    await db.query('UPDATE user_transaction SET amount = ?, date = ?, status = ? WHERE txn_id = ?', [amountCharged, formatSqlDate(), '1', txRef]);

    const msg = `✅ *Successful Flutterwave Payment*\n👤 *User:* ${data.data.customer?.email || 'unknown'}\n💰 *Amount:* ₦${amountCharged}\n🏦 *Method:* Flutterwave\n🆔 *Ref:* ${transactionId}`;
    await sendTelegram(msg);

    return sendSuccess(res, 200, 'Payment verified and wallet credited');
  } catch (error) {
    return sendError(res, 500, 'FLUTTERWAVE_VERIFY_FAILED', 'Server error', error.message);
  }
});

router.post('/paymentpoint/generate_bank_account', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const userRows = await db.query('SELECT * FROM user_data WHERE id = ?', [userId]);
    const user = userRows[0];
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found');
    }
    if (!user.phone_number) {
      return sendError(res, 400, 'PHONE_REQUIRED', 'Please enter a phone number in your profile to generate a bank account.');
    }

    const apiKey = process.env.PAYMENTPOINT_API_KEY;
    const secret = process.env.PAYMENTPOINT_SECRET_KEY;
    const businessId = process.env.PAYMENTPOINT_BUSINESS_ID;
    const bankCode = process.env.PAYMENTPOINT_BANK_CODE || '20946';

    if (!apiKey || !secret || !businessId) {
      return sendError(res, 500, 'PAYMENTPOINT_NOT_CONFIGURED', 'PaymentPoint credentials are not configured');
    }

    const payload = {
      email: user.email,
      name: user.name,
      phoneNumber: user.phone_number,
      bankCode: [bankCode],
      businessId
    };

    const response = await axios.post('https://api.paymentpoint.co/api/v1/createVirtualAccount', payload, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secret}`,
        'api-key': apiKey
      }
    });

    const body = response.data;
    if (body.status === 'fail') {
      return sendError(res, 502, 'BANK_ACCOUNT_CREATE_FAILED', 'Unable to create your bank account', body);
    }

    const account = body.bankAccounts?.[0];
    if (!account) {
      return sendError(res, 502, 'BANK_ACCOUNT_CREATE_FAILED', 'No bank account data returned', body);
    }

    await db.query('INSERT INTO bank_accounts (user_id, bank_code, account_number, account_name, bank_name, reserved_account_id) VALUES (?, ?, ?, ?, ?, ?)', [userId, account.bankCode, account.accountNumber, account.accountName, account.bankName, account.Reserved_Account_Id]);

    return sendSuccess(res, 200, 'Bank account generated', { data: account });
  } catch (error) {
    return sendError(res, 500, 'BANK_ACCOUNT_CREATE_FAILED', 'Server error', error.message);
  }
});

module.exports = router;
