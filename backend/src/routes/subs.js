const express = require('express');
const router = express.Router();
const axios = require('axios');
const { getVTUToken } = require('../utils/vtu');
const { sendError, sendSuccess } = require('../utils/http');
const db = require('../db');
const auth = require('../middleware/auth');

const AIRTIME_PURCHASE_TIMEOUT_MS = Number(process.env.AIRTIME_PURCHASE_TIMEOUT_MS || 30000);

function mapVtuStatus(apiStatus) {
  const normalized = String(apiStatus || '').toLowerCase();
  if (normalized === 'completed-api') return 'Completed';
  if (normalized === 'processing-api') return 'Processing';
  if (normalized === 'refunded') return 'Refunded';
  if (normalized === 'failed') return 'Failed';
  return 'Processing';
}

async function getWalletSnapshot(conn, user_id) {
  const [rows] = await conn.execute('SELECT balance, hold_balance FROM user_wallet WHERE user_id = ?', [user_id]);
  const wallet = rows?.[0] || null;
  return wallet
    ? {
        balance: Number(wallet.balance || 0),
        hold_balance: Number(wallet.hold_balance || 0),
      }
    : null;
}

router.get('/get_balance', async (req, res) => {
  try{
    const token = await getVTUToken();
    if(!token) return sendError(res, 502, 'VTU_TOKEN_UNAVAILABLE', 'Unable to obtain VTU token');

    const url = 'https://vtu.ng/wp-json/api/v2/balance';
    const response = await axios.get(url, { headers: { Authorization: `Bearer ${token}` } });

    return sendSuccess(res, 200, 'Balance fetched successfully', response.data);
  }catch(err){
    return sendError(res, 500, 'VTU_BALANCE_FETCH_FAILED', 'Connection failed while fetching balance');
  }
});

router.get('/get_tv_variations', async (req, res) => {
  try{
    const rows = await db.query("SELECT api_percentage_increase FROM api_detail WHERE id = ?", [30]);
    const percentage = parseFloat(rows[0]?.api_percentage_increase ?? 15);

    const url = 'https://vtu.ng/wp-json/api/v2/variations/tv';
    const response = await axios.get(url, { timeout: 30000 });
    const data = response.data;

    if(!data || data.code !== 'success') return sendError(res, 502, 'TV_PLANS_FETCH_FAILED', data?.message || 'Unable to fetch TV plans');

    const plans = [];
    for(const plan of data.data){
      if(plan.availability !== 'Available') continue;
      const price = parseFloat(plan.price);
      const profit = Math.ceil((price * percentage) / 100);
      const sell_price = price + profit;
      plans.push({ variation_id: plan.variation_id, service_name: plan.service_name, service_id: plan.service_id, bouquet: plan.package_bouquet, sell_price });
    }

    return res.json({ status: 'success', plans });
  }catch(err){
    return sendError(res, 500, 'TV_PLANS_SERVER_ERROR', 'Server error while fetching TV plans');
  }
});

router.get('/get_data_variations', async (req, res) => {
  try{
    const rows = await db.query("SELECT api_percentage_increase FROM api_detail WHERE id = ?", [30]);
    const percent = parseFloat(rows[0]?.api_percentage_increase ?? 0);

    const url = 'https://vtu.ng/wp-json/api/v2/variations/data';
    const response = await axios.get(url, { timeout: 20000 });
    const data = response.data;

    if(!data || data.code !== 'success') return sendError(res, 502, 'DATA_PLANS_FETCH_FAILED', 'Invalid data-plan API response');

    const plans = [];
    for(const plan of data.data){
      if(plan.availability !== 'Available') continue;
      const reseller = parseFloat(plan.reseller_price || 0);
      let profit = (reseller * percent) / 100;
      if(profit < 50) profit = 50;
      let sell_price = reseller + profit;
      sell_price = Math.round(sell_price);
      plans.push({ variation_id: plan.variation_id, service_name: plan.service_name, service_id: plan.service_id, data_plan: plan.data_plan, sell_price, profit: Math.round(sell_price - reseller) });
    }

    return res.json({ status: 'success', plans });
  }catch(err){
    return sendError(res, 500, 'DATA_PLANS_SERVER_ERROR', 'Server error while fetching data plans');
  }
});

router.post('/verify_electricity_customer', auth, async (req, res) => {
  try {
    const { customer_id, service_id, variation_id } = req.body;

    if (!customer_id || !service_id || !variation_id) {
      return sendError(res, 400, 'INVALID_REQUEST', 'Invalid request', {
        customer_id: !!customer_id,
        service_id: !!service_id,
        variation_id: !!variation_id,
      });
    }

    const token = await getVTUToken();
    if (!token) {
      return sendError(res, 502, 'VTU_TOKEN_UNAVAILABLE', 'Unable to obtain VTU token');
    }

    const url = 'https://vtu.ng/wp-json/api/v2/verify-customer';
    const payload = { customer_id, service_id, variation_id };
    const apiResp = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    const data = apiResp.data;
    if (!data || data.code !== 'success') {
      return sendError(res, 502, 'VTU_ELECTRICITY_VERIFY_FAILED', data?.message || 'Unable to verify meter', data?.data ?? null);
    }

    const customer = data.data || {};

    return sendSuccess(res, 200, data.message || 'Customer verified', {
      customer_name: customer.customer_name || '',
      customer_address: customer.customer_address || '',
      customer_id,
      service_id,
      variation_id,
    });
  } catch (err) {
    return sendError(res, 500, 'VTU_ELECTRICITY_VERIFY_FAILED', 'Server error while verifying meter', err?.message);
  }
});

router.post('/electricity_purchase', auth, async (req, res) => {
  const user_id = req.auth.user;
  const { customer_id, service_id, variation_id, amount } = req.body;

  const parsedAmount = Number(amount);
  if (!customer_id || !service_id || !variation_id || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return sendError(res, 400, 'INVALID_REQUEST', 'Invalid request', {
      customer_id: !!customer_id,
      service_id: !!service_id,
      variation_id: !!variation_id,
      amount: amount !== undefined && amount !== null,
    });
  }

  const fee = Math.ceil(parsedAmount * 0.1);
  const total = parsedAmount + fee;

  const token = await getVTUToken();
  if (!token) {
    return sendError(res, 502, 'VTU_TOKEN_UNAVAILABLE', 'Unable to obtain VTU token');
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [walletRows] = await conn.execute(
      'SELECT balance, hold_balance FROM user_wallet WHERE user_id = ? FOR UPDATE',
      [user_id]
    );

    const wallet = walletRows?.[0] || null;
    if (!wallet) {
      await conn.rollback();
      conn.release();
      return sendError(res, 400, 'WALLET_NOT_FOUND', 'Wallet not found');
    }

    const currentBalance = Number(wallet.balance || 0);
    if (currentBalance < total) {
      await conn.rollback();
      conn.release();
      return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Insufficient balance', {
        balance: currentBalance,
        required: total,
      });
    }

    const request_id = `req_${Math.floor(Date.now() / 1000)}${Math.floor(Math.random() * 900 + 100)}`;
    const url = 'https://vtu.ng/wp-json/api/v2/electricity';
    const payload = {
      request_id,
      customer_id,
      service_id,
      variation_id,
      amount: parsedAmount,
    };

    const apiResp = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    const data = apiResp.data;
    if (!data || data.code !== 'success') {
      await conn.rollback();
      conn.release();
      return sendError(res, 502, 'VTU_ELECTRICITY_PURCHASE_FAILED', data?.message || 'Electricity purchase failed', data?.data ?? null);
    }

    const order = data.data || {};
    const order_id = order.order_id || null;
    const api_status = String(order.status || '').toLowerCase();
    const status = mapVtuStatus(api_status);
    const amountCharged = Number.isFinite(Number(order.amount_charged)) ? Number(order.amount_charged) : total;
    const discount = Number.isFinite(Number(order.discount)) ? Number(order.discount) : 0;
    const tokenValue = order.token ?? null;
    const units = order.units ?? null;
    const customerName = order.customer_name ?? null;
    const customerAddress = order.customer_address ?? null;

    await conn.execute(
      'UPDATE user_wallet SET balance = balance - ?, hold_balance = hold_balance + ? WHERE user_id = ?',
      [total, total, user_id]
    );

    await conn.execute(
      `INSERT INTO bill_history
        (user_id, request_id, order_id, phone, service, amount, amount_charged, discount, status, reference, token, units, customer_name, customer_address, api_status)
       VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user_id,
        request_id,
        order_id,
        customer_id,
        service_id,
        total,
        amountCharged,
        discount,
        status,
        request_id,
        tokenValue,
        units,
        customerName,
        customerAddress,
        api_status,
      ]
    );

    if (status === 'Completed') {
      await conn.execute('UPDATE user_wallet SET hold_balance = hold_balance - ? WHERE user_id = ?', [total, user_id]);
    } else if (status === 'Failed' || status === 'Refunded') {
      await conn.execute(
        'UPDATE user_wallet SET balance = balance + ?, hold_balance = hold_balance - ? WHERE user_id = ?',
        [total, total, user_id]
      );
    }

    const walletSnapshot = await getWalletSnapshot(conn, user_id);
    await conn.commit();
    conn.release();

    return sendSuccess(res, 200, data.message || 'Electricity purchase successful', {
      balance: walletSnapshot ? walletSnapshot.balance : null,
      hold_balance: walletSnapshot ? walletSnapshot.hold_balance : null,
      status,
      request_id,
      order_id,
      amount: total,
      amount_charged: amountCharged,
      discount,
      token: tokenValue,
      units,
      customer_name: customerName,
      customer_address: customerAddress,
      api_status,
    });
  } catch (err) {
    try {
      await conn.rollback();
      conn.release();
    } catch (rollbackErr) {}
    return sendError(res, 500, 'ELECTRICITY_PURCHASE_FAILED', 'Transaction failed', err?.message);
  }
});

router.post('/data_purchase', auth, async (req, res) => {
  const user_id = req.auth.user;
  const { phone, service, variation, amount } = req.body;
  if(!phone || !service || !variation || !amount) return sendError(res, 400, 'INVALID_REQUEST', 'Invalid request', { phone: !!phone, service: !!service, variation: !!variation, amount: !!amount });

  const token = await getVTUToken();
  if(!token) return sendError(res, 502, 'VTU_TOKEN_UNAVAILABLE', 'Unable to obtain VTU token');

  const conn = await db.getConnection();
  try{
    await conn.beginTransaction();
    const [walletRows] = await conn.execute("SELECT balance, hold_balance FROM user_wallet WHERE user_id=? FOR UPDATE", [user_id]);
    const wallet = walletRows[0];
    if(!wallet) { await conn.rollback(); conn.release(); return sendError(res, 400, 'WALLET_NOT_FOUND', 'Wallet not found'); }
    if(parseFloat(wallet.balance) < parseFloat(amount)) { await conn.rollback(); conn.release(); return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Insufficient balance', { balance: Number(wallet.balance || 0), required: Number(amount) }); }

    const request_id = 'req_' + Math.floor(Date.now()/1000) + Math.floor(Math.random()*900+100);
    const url = 'https://vtu.ng/wp-json/api/v2/data';
    const payload = { request_id, phone, service_id: service, variation_id: variation };
    const apiResp = await axios.post(url, payload, { headers: { Authorization: `Bearer ${token}`, 'Content-Type':'application/json' } });
    const data = apiResp.data;
    if(!data || data.code !== 'success') { await conn.rollback(); conn.release(); return sendError(res, 502, 'VTU_DATA_PURCHASE_FAILED', data?.message || 'Transaction failed'); }

    const order = data.data;
    const order_id = order.order_id;
    const product_name = order.data_plan || '';
    const charged = parseFloat(order.amount_charged || 0);
    const discount = parseFloat(order.discount || 0);
    const api_status = String(order.status || '').toLowerCase();

    let status = 'Processing';
    if(api_status === 'processing-api') status = 'Processing';
    else if(api_status === 'completed-api') status = 'Completed';
    else if(api_status === 'failed') status = 'Failed';
    else if(api_status === 'refunded') status = 'Refunded';

    // update balances
    await conn.execute("UPDATE user_wallet SET balance = balance - ?, hold_balance = hold_balance + ? WHERE user_id = ?", [amount, amount, user_id]);

    await conn.execute(`INSERT INTO bill_history (user_id,request_id,order_id,phone,service,product_name,variation_id,amount,amount_charged,discount,status,api_status,reference,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,NOW())`, [user_id, request_id, order_id, phone, service, product_name, variation, amount, charged, discount, status, api_status, request_id]);

    if(status === 'Completed'){
      await conn.execute("UPDATE user_wallet SET hold_balance = hold_balance - ? WHERE user_id = ?", [amount, user_id]);
    }

    if(status === 'Failed' || status === 'Refunded'){
      await conn.execute("UPDATE user_wallet SET balance = balance + ?, hold_balance = hold_balance - ? WHERE user_id = ?", [amount, amount, user_id]);
    }

    const walletSnapshotRows = await conn.execute("SELECT balance, hold_balance FROM user_wallet WHERE user_id = ?", [user_id]);
    const walletSnapshot = walletSnapshotRows[0]?.[0] || null;

    await conn.commit();
    conn.release();
    return sendSuccess(res, 200, data.message || 'Transaction successful', {
      balance: walletSnapshot ? Number(walletSnapshot.balance || 0) : null,
      hold_balance: walletSnapshot ? Number(walletSnapshot.hold_balance || 0) : null,
      status,
      request_id,
      order_id,
      amount_charged: charged,
      discount,
      api_status,
    });
  }catch(err){
    try{ await conn.rollback(); conn.release(); }catch(e){}
    return sendError(res, 500, 'DATA_PURCHASE_FAILED', 'Transaction failed', err?.message);
  }
});

router.post('/buy_airtime', auth, async (req, res) => {
  const user_id = req.auth.user;
  const { phone, amount, service } = req.body;
  const parsedAmount = Number(amount);
  if(!phone || !service || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return sendError(res, 400, 'INVALID_REQUEST', 'Invalid request', { phone: !!phone, amount: !!amount, service: !!service });
  }

  const token = await getVTUToken();
  if(!token) return sendError(res, 502, 'VTU_TOKEN_UNAVAILABLE', 'Unable to obtain VTU token');

    const conn = await db.getConnection();
    try{
      await conn.beginTransaction();
      const [walletRows] = await conn.execute('SELECT balance, hold_balance FROM user_wallet WHERE user_id = ? FOR UPDATE', [user_id]);
      const wallet = walletRows?.[0] || null;
      if(!wallet) {
        await conn.rollback();
        conn.release();
        return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');
      }

      const currentBalance = Number(wallet.balance || 0);
      if(currentBalance < parsedAmount) {
        await conn.rollback();
        conn.release();
        return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Insufficient balance', {
          balance: currentBalance,
          required: parsedAmount,
        });
      }

      const request_id = 'req_' + Math.floor(Date.now()/1000) + Math.floor(Math.random()*900+100);

      await conn.execute(
        'UPDATE user_wallet SET balance = balance - ?, hold_balance = hold_balance + ? WHERE user_id = ?',
        [parsedAmount, parsedAmount, user_id]
      );

      await conn.execute(
        'INSERT INTO bill_history (user_id,request_id,order_id,phone,service,amount,amount_charged,discount,status,reference) VALUES (?,?,?,?,?,?,?,?,?,?)',
        [user_id, request_id, null, phone, service, parsedAmount, 0, 0, 'Processing', request_id]
      );
      await conn.commit();
      conn.release();

      const url = 'https://vtu.ng/wp-json/api/v2/airtime';
      const payload = { request_id, phone, service_id: service, amount: parsedAmount };

      let data;
      try {
        const apiResp = await axios.post(url, payload, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          timeout: AIRTIME_PURCHASE_TIMEOUT_MS,
        });
        data = apiResp.data;
      } catch (err) {
        const refundConn = await db.getConnection();
        try {
          await refundConn.beginTransaction();
          await refundConn.execute(
            'UPDATE user_wallet SET balance = balance + ?, hold_balance = GREATEST(hold_balance - ?, 0) WHERE user_id = ?',
            [parsedAmount, parsedAmount, user_id]
          );
          await refundConn.execute(
            "UPDATE bill_history SET status = ? WHERE reference = ?",
            ['Refunded', request_id]
          );
          const walletSnapshot = await getWalletSnapshot(refundConn, user_id);
          await refundConn.commit();
          refundConn.release();
          return sendSuccess(res, 200, 'Airtime request timed out and funds were refunded', {
            balance: walletSnapshot ? Number(walletSnapshot.balance || 0) : null,
            hold_balance: walletSnapshot ? Number(walletSnapshot.hold_balance || 0) : null,
            status: 'Refunded',
            refunded: parsedAmount,
            timeout: true,
            request_id,
          });
        } catch (refundErr) {
          try { await refundConn.rollback(); refundConn.release(); } catch (e) {}
          return sendError(res, 500, 'AIRTIME_PURCHASE_FAILED', 'Transaction failed', refundErr?.message || err?.message);
        }
      }

      if(!data || data.code !== 'success') {
        const refundConn = await db.getConnection();
        try {
          await refundConn.beginTransaction();
          await refundConn.execute(
            'UPDATE user_wallet SET balance = balance + ?, hold_balance = GREATEST(hold_balance - ?, 0) WHERE user_id = ?',
            [parsedAmount, parsedAmount, user_id]
          );
          await refundConn.execute(
            'UPDATE bill_history SET status = ? WHERE reference = ?',
            ['Refunded', request_id]
          );
          const walletSnapshot = await getWalletSnapshot(refundConn, user_id);
          await refundConn.commit();
          refundConn.release();
          return sendSuccess(res, 200, data?.message || 'Transaction failed and funds were refunded', {
            balance: walletSnapshot ? Number(walletSnapshot.balance || 0) : null,
            hold_balance: walletSnapshot ? Number(walletSnapshot.hold_balance || 0) : null,
            status: 'Refunded',
            refunded: parsedAmount,
            request_id,
          });
        } catch (refundErr) {
          try { await refundConn.rollback(); refundConn.release(); } catch (e) {}
          return sendError(res, 500, 'AIRTIME_PURCHASE_FAILED', 'Transaction failed', refundErr?.message || data?.message || 'Transaction failed - Contact admin');
        }
      }

      const order = data.data || {};
      const order_id = order.order_id || null;
      const charged = Number(order.amount_charged || 0);
      const discount = Number(order.discount || 0);
      const api_status = String(order.status || '').toLowerCase();

      let status = 'Processing';
      if(api_status === 'processing-api') status = 'Processing';
      else if(api_status === 'completed-api') status = 'Completed';
      else if(api_status === 'failed') status = 'Failed';
      else if(api_status === 'refunded') status = 'Refunded';

      const finalizeConn = await db.getConnection();
      try {
        await finalizeConn.beginTransaction();
        await finalizeConn.execute(
          'UPDATE bill_history SET order_id = ?, amount_charged = ?, discount = ?, status = ? WHERE reference = ?',
          [order_id, charged, discount, status, request_id]
        );

        if(status === 'Completed'){
          await finalizeConn.execute('UPDATE user_wallet SET hold_balance = GREATEST(hold_balance - ?, 0) WHERE user_id = ?', [parsedAmount, user_id]);
        } else if(status === 'Failed' || status === 'Refunded') {
          await finalizeConn.execute(
            'UPDATE user_wallet SET balance = balance + ?, hold_balance = GREATEST(hold_balance - ?, 0) WHERE user_id = ?',
            [parsedAmount, parsedAmount, user_id]
          );
          status = 'Refunded';
        }

        const walletSnapshot = await getWalletSnapshot(finalizeConn, user_id);
        await finalizeConn.commit();
        finalizeConn.release();

        return sendSuccess(res, 200, status === 'Completed' ? 'Successful' : 'Transaction failed and funds were refunded', {
          balance: walletSnapshot ? Number(walletSnapshot.balance || 0) : null,
          hold_balance: walletSnapshot ? Number(walletSnapshot.hold_balance || 0) : null,
          status,
          order_id,
          amount_charged: charged,
          discount,
          refunded: status === 'Refunded' ? parsedAmount : 0,
          request_id,
        });
      } catch(finalizeErr) {
        try{ await finalizeConn.rollback(); finalizeConn.release(); }catch(e){}
        return sendError(res, 500, 'AIRTIME_PURCHASE_FAILED', 'Transaction failed', finalizeErr?.message);
      }
  }catch(err){
    return sendError(res, 500, 'AIRTIME_PURCHASE_FAILED', 'Transaction failed', err?.message);
  }
});

module.exports = router;
