const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');
const axios = require('axios');
const { sendError, sendSuccess } = require('../utils/http');

router.get('/getService', auth, async (req, res) => {
  const server = req.query.server;
  if(!server) return sendError(res, 400, 'INVALID_SERVER', 'Invalid server');

  try{
    const rows = await db.query('SELECT * FROM service WHERE server_id = ?', [server]);
    const final = rows.map(row => ({ id: row.service_id, service_name: row.service_name, service_price: row.service_price, server_id: row.server_id }));
    return sendSuccess(res, 200, 'Service list loaded', { service: final });
  }catch(err){
    return sendError(res, 500, 'SERVICE_FETCH_FAILED', 'Server error', err.message);
  }
});

function generateRandomString(length=20){
  const chars = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let s='';
  for(let i=0;i<length;i++) s+=chars[Math.floor(Math.random()*chars.length)];
  return s;
}

function generateFakeNumber(country) {
  const digits = () => Math.floor(100000 + Math.random() * 900000);
  switch ((country || '').toLowerCase()) {
    case 'us':
    case 'usa':
    case 'united states':
      return `+1${digits()}`;
    case 'uk':
    case 'gb':
    case 'united kingdom':
      return `+44${digits()}`;
    case 'ca':
    case 'canada':
      return `+1${digits()}`;
    case 'au':
    case 'australia':
      return `+61${digits()}`;
    default:
      return `+${Math.floor(1 + Math.random() * 99)}${digits()}`;
  }
}

router.get('/active_numbers', auth, async (req, res) => {
  try {
    const user_id = req.auth.user;
    const [rows] = await db.pool.execute('SELECT * FROM active_number WHERE user_id = ? AND active_status = 2 ORDER BY buy_time DESC', [user_id]);
    const numbers = rows.map((row) => ({
      id: row.number_id ? String(row.number_id) : row.order_id || String(row.id),
      number: row.number,
      country: row.country || row.service_name || 'unknown',
      status: row.status === '2' ? 'active' : row.status === '1' ? 'received' : row.status === '3' ? 'cancelled' : 'pending',
      expiry: row.buy_time ? new Date(row.buy_time).toLocaleString() : '',
      price: parseFloat(row.service_price) || 0,
    }));
    return sendSuccess(res, 200, 'Active numbers loaded', { numbers });
  } catch (err) {
    console.error(err);
    return sendError(res, 500, 'ACTIVE_NUMBERS_FAILED', 'Failed to load active numbers', err.message);
  }
});

router.post('/buy_number', auth, async (req, res) => {
  const { country, service } = req.body;
  if (!country || !service) return sendError(res, 400, 'INVALID_REQUEST', 'Country and service are required');

  try {
    const user_id = req.auth.user;
    const [walletRows] = await db.pool.execute('SELECT balance FROM user_wallet WHERE user_id=?', [user_id]);
    const balance = parseFloat(walletRows[0]?.balance || 0);
    const servicePrice = 20.0;
    if (balance < servicePrice) return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Insufficient balance', { balance, required: servicePrice });

    const number = generateFakeNumber(country);
    const numberId = crypto.randomBytes(6).toString('hex');
    const order_id = crypto.randomBytes(4).toString('hex').toUpperCase();
    const now = new Date();

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE user_wallet SET balance = balance - ? WHERE user_id = ?', [servicePrice, user_id]);
      await conn.execute('INSERT INTO active_number (user_id, number_id, number, server_id, service_id, order_id, buy_time, status, sms_text, service_price, service_name, active_status, country) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [user_id, numberId, number, 0, service, order_id, now, '2', '', servicePrice, service, '2', country]);
      await conn.commit();
      conn.release();
      return sendSuccess(res, 200, 'Number purchased successfully', { id: numberId, number, country, status: 'active', expiry: now.toISOString(), price: servicePrice });
    } catch (err) {
      await conn.rollback();
      conn.release();
      console.error(err);
      return sendError(res, 500, 'BUY_NUMBER_FAILED', 'Purchase failed', err.message);
    }
  } catch (err) {
    console.error(err);
    return sendError(res, 500, 'SERVER_ERROR', 'Server error', err.message);
  }
});

router.post('/cancel_number', auth, async (req, res) => {
  const { number_id } = req.body;
  if (!number_id) return sendError(res, 400, 'INVALID_REQUEST', 'Number ID is required');

  try {
    const user_id = req.auth.user;
    const [rows] = await db.pool.execute('SELECT * FROM active_number WHERE number_id=? AND user_id=? AND active_status=2', [number_id, user_id]);
    if (!rows.length) return sendError(res, 404, 'NUMBER_NOT_FOUND', 'Active number not found');

    const active = rows[0];
    if (active.status === '1') return sendError(res, 400, 'NUMBER_ALREADY_COMPLETED', 'Cannot cancel completed number');

    const refundAmount = parseFloat(active.service_price || 0);
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.execute('UPDATE active_number SET status=?, active_status=? WHERE id=?', ['3', '1', active.id]);
      if (refundAmount > 0) {
        await conn.execute('UPDATE user_wallet SET balance = balance + ? WHERE user_id = ?', [refundAmount, user_id]);
      }
      await conn.commit();
      conn.release();
      return sendSuccess(res, 200, 'Number cancelled successfully', { refunded: refundAmount });
    } catch (err) {
      await conn.rollback();
      conn.release();
      console.error(err);
      return sendError(res, 500, 'CANCEL_NUMBER_FAILED', 'Cancellation failed', err.message);
    }
  } catch (err) {
    console.error(err);
    return sendError(res, 500, 'SERVER_ERROR', 'Server error', err.message);
  }
});

router.get('/transactions', auth, async (req, res) => {
  try {
    const user_id = req.auth.user;
    const [walletRows] = await db.pool.execute('SELECT * FROM user_transaction WHERE user_id = ? ORDER BY id DESC', [user_id]);
    const [billRows] = await db.pool.execute('SELECT * FROM bill_history WHERE user_id = ? ORDER BY id DESC', [user_id]);

    const normalizeDate = (value) => {
      if (!value) return new Date(0);
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
    };

    const mapWalletTransaction = (row) => {
      const status = row.status === '1' || row.status === 1 ? 'success' : row.status === '2' || row.status === 2 ? 'pending' : row.status === '3' || row.status === 3 ? 'failed' : 'failed';
      const amount = Number(row.amount || 0);
      return {
        id: `wallet-${row.id}`,
        source: 'wallet',
        type: String(row.type || 'transaction').toLowerCase(),
        amount,
        description: row.receipt ? `${row.type} ${row.receipt}` : row.txn_id ? `${row.type} ${row.txn_id}` : row.type,
        date: row.date,
        status,
        reference: row.txn_id || row.receipt || null,
        receipt: {
          source: 'wallet',
          reference: row.txn_id || row.receipt || `wallet-${row.id}`,
          receipt: row.receipt || null,
          message_id: row.message_id || null,
        },
      };
    };

    const mapServiceTransaction = (row) => {
      const rawStatus = String(row.status || '').toLowerCase();
      const status = rawStatus === 'completed' ? 'success' : rawStatus === 'processing' ? 'pending' : rawStatus === 'refunded' ? 'refunded' : 'failed';
      const isElectricity = Boolean(row.token || row.units || row.customer_name || row.customer_address);
      const isData = Boolean(row.product_name || row.variation_id);
      const transactionType = rawStatus === 'refunded' ? 'refund' : isElectricity ? 'electricity' : isData ? 'data' : 'airtime';
      const serviceName = isElectricity ? 'Electricity' : isData ? 'Data' : 'Airtime';
      const isRefunded = status === 'refunded';
      const debitAmount = Number(row.amount || row.amount_charged || 0);
      const amount = isRefunded ? Math.abs(Number(row.amount || row.amount_charged || 0)) : -Math.abs(debitAmount);
      const reference = row.reference || row.request_id || row.order_id || `bill-${row.id}`;
      const descriptionParts = [
        serviceName,
        row.phone ? `to ${row.phone}` : row.customer_name ? `for ${row.customer_name}` : null,
        row.product_name ? `(${row.product_name})` : null,
      ].filter(Boolean);

      return {
        id: `bill-${row.id}`,
        source: 'service',
        type: transactionType,
        amount,
        description: descriptionParts.join(' '),
        date: row.created_at || row.date || row.buy_time || new Date().toISOString(),
        status,
        reference,
        receipt: {
          source: 'service',
          reference,
          request_id: row.request_id || null,
          order_id: row.order_id || null,
          phone: row.phone || null,
          service: row.service || null,
          product_name: row.product_name || null,
          variation_id: row.variation_id || null,
          amount: Number(row.amount || 0),
          amount_charged: Number(row.amount_charged || 0),
          discount: Number(row.discount || 0),
          status,
          api_status: row.api_status || null,
          token: row.token || null,
          units: row.units || null,
          customer_name: row.customer_name || null,
          customer_address: row.customer_address || null,
        },
      };
    };

    const transactions = [...walletRows.map(mapWalletTransaction), ...billRows.map(mapServiceTransaction)]
      .sort((a, b) => normalizeDate(b.date).getTime() - normalizeDate(a.date).getTime());

    return sendSuccess(res, 200, 'Transactions loaded', { transactions });
  } catch (err) {
    console.error(err);
    return sendError(res, 500, 'TRANSACTIONS_FAILED', 'Failed to load transactions', err.message);
  }
});

router.get('/tools', auth, async (req, res) => {
  return res.json({ success: true, tools: [] });
});

router.get('/buynumber', auth, async (req, res) => {
  const server = req.query.server;
  const service = req.query.service;
  const user_id = req.auth.user;

  if(!server) return sendError(res, 400, 'INVALID_SERVER', 'Invalid server');
  if(!service) return sendError(res, 400, 'INVALID_SERVICE', 'Invalid service');

  try{
    // find service
    let serviceQuery;
    if(service.includes(',')){
      const parts = service.split(',').map(s=>s.trim());
      serviceQuery = await db.query("SELECT * FROM service WHERE service_id=? AND server_id=? AND pool_id=?", [parts[0], server, parts[1]]);
    } else {
      serviceQuery = await db.query("SELECT * FROM service WHERE service_id=? AND server_id=?", [service, server]);
    }

    if(!serviceQuery || serviceQuery.length !== 1) return sendError(res, 404, 'SERVICE_NOT_FOUND', 'Service not found');

    const service_data = serviceQuery[0];
    const [walletRows] = await db.pool.execute("SELECT * FROM user_wallet WHERE user_id=?", [user_id]);
    const user_data = (walletRows && walletRows[0]) ? walletRows[0] : null;
    if(!user_data) return sendError(res, 404, 'WALLET_NOT_FOUND', 'Wallet not found');

    const user_balance = parseFloat(user_data.balance || 0);
    const service_price = parseFloat(service_data.service_price || 0);

    if(user_balance < service_price) return sendError(res, 400, 'INSUFFICIENT_BALANCE', 'Insufficient balance', { balance: user_balance, required: service_price });

    const server_id = service_data.server_id;
    const pool_id = service_data.pool_id;
    const [serverRows] = await db.pool.execute("SELECT * FROM otp_server WHERE id=?", [server_id]);
    const server_data = serverRows[0];
    const api_id = server_data.api_id;
    const [apiRows] = await db.pool.execute('SELECT * FROM api_detail WHERE id=?', [api_id]);
    const api_data = apiRows[0];
    const api_key = api_data.api_key;
    const api_url = api_data.api_url;
    const api_name = api_data.api_name;
    const server_code = server_data.server_code;

    let url = '';
    switch(api_name){
      case 'sms-man':
        url = `${api_url}/control/get-number?token=${api_key}&application_id=${service}&country_id=${server_code}`;
        break;
      case 'Daisysms':
        url = `${api_url}/stubs/handler_api.php?api_key=${api_key}&action=getNumber&service=${service}`;
        break;
      case 'sms-pool':
        url = `${api_url}/purchase/sms`;
        break;
      default:
        url = `${api_url}/stubs/handler_api.php?api_key=${api_key}&action=getNumber&service=${service}&country=${server_code}`;
    }

    // call external API
    let apiResp;
    if(api_name === 'sms-pool'){
      const postData = pool_id === '' ? { key: api_key, country: server_code, service } : { key: api_key, country: server_code, service: service.split(',')[0], pool: pool_id, pricing_option: 0 };
      apiResp = await axios.post(url, new URLSearchParams(postData).toString(), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    } else if(api_name === 'sms-man'){
      apiResp = await axios.get(url);
    } else {
      // default POST
      apiResp = await axios.post(url);
    }

    const result = apiResp.data;

    // simplistic handling: assume success and deduct balance
    const current_time = new Date();
    const cut_balance = user_balance - service_price;
    const random_order = generateRandomString();

    const conn = await db.getConnection();
    try{
      await conn.beginTransaction();
      await conn.execute("UPDATE user_wallet SET balance=?, total_otp = total_otp + 1 WHERE user_id=?", [cut_balance, user_id]);
      await conn.execute("INSERT INTO active_number (user_id, number_id, number, server_id, service_id, order_id, buy_time, status, sms_text, service_price, service_name, active_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [user_id, result.request_id || result.order_id || random_order, result.number || '', server, service, random_order, current_time, '2', '', service_price, service_data.service_name, '2']);
      await conn.commit();
      conn.release();
      return sendSuccess(res, 200, 'Number purchased', { order_id: random_order, number: result.number || '', raw: `ACCESS_NUMBER:${random_order}:${result.number || ''}` });
    }catch(err){
      try{ await conn.rollback(); conn.release(); }catch(e){}
      return sendError(res, 500, 'SQL_ERROR', 'Database transaction failed', err.message);
    }

  }catch(err){
    return sendError(res, 500, 'SERVER_ERROR', 'Server error', err.message);
  }
});

router.get('/getServiceInt', auth, async (req, res) => {
  const server = req.query.server;
  if(!server) return sendError(res, 400, 'INVALID_SERVER', 'Invalid server');

  try{
    const rows = await db.query('SELECT * FROM service WHERE server_id = ?', [server]);
    const final = rows.map(row => ({ id: row.service_id, service_name: row.service_name, pool_id: row.pool_id || '', service_price: row.service_price, server_id: row.server_id }));
    return sendSuccess(res, 200, 'Service list loaded', { service: final });
  }catch(err){
    return sendError(res, 500, 'SERVICE_FETCH_FAILED', 'Server error', err.message);
  }
});

router.get('/getServiceIntPrice', auth, async (req, res) => {
  const server = req.query.server;
  const service = req.query.service;
  if(!server) return sendError(res, 400, 'INVALID_SERVER', 'Invalid server');
  if(!service) return sendError(res, 400, 'INVALID_SERVICE', 'Invalid service');

  try{
    const [serverRows] = await db.pool.execute('SELECT * FROM otp_server WHERE id=?', [server]);
    const serverData = serverRows[0];
    const [apiRows] = await db.pool.execute('SELECT * FROM api_detail WHERE id=?', [serverData.api_id]);
    const apiData = apiRows[0];
    const api_key = apiData.api_key;
    const api_url = apiData.api_url;
    const api_name = apiData.api_name;
    const api_rate = parseFloat(apiData.api_rate || 1);
    const api_percentage_increase = parseFloat(apiData.api_percentage_increase || 0);
    const server_code = serverData.server_code;

    // find service data
    let serviceDataRows;
    if(service.includes(',')){
      const parts = service.split(',').map(s=>s.trim());
      [serviceDataRows] = await db.pool.execute("SELECT * FROM service WHERE service_id=? AND server_id=? AND pool_id=?", [parts[0], server, parts[1]]);
    } else {
      [serviceDataRows] = await db.pool.execute("SELECT * FROM service WHERE service_id=? AND server_id=?", [service, server]);
    }
    const serviceData = serviceDataRows[0];
    const service_pool = serviceData.pool_id || '';

    let url = '';
    switch(api_name){
      case 'sms-pool':
        url = `${api_url}/request/price?key=${api_key}&service=${serviceData.service_id}&country=${server_code}&pool=${service_pool}`;
        break;
      default:
        url = `${api_url}/stubs/handler_api.php?api_key=${api_key}&action=getNumber&service=${service}&country=${server_code}`;
    }

    const resp = await axios.get(url, { timeout: 20000 });
    const response = resp.data;

    let service_price_calc = 0;
    if(response && response.success === 0){
      return sendError(res, 404, 'PRICE_NOT_FOUND', 'No price was found for this pool.', response);
    }

    if(response && response.high_price) service_price_calc = parseFloat(response.high_price);
    else if(response && response.price) service_price_calc = parseFloat(response.price);
    else service_price_calc = 0;

    const service_price_in_dollars_with_interest = ((api_percentage_increase/100) * service_price_calc) + service_price_calc;
    const service_price_in_naira = api_rate * service_price_in_dollars_with_interest;

    // update database
    if(service_pool !== ''){
      await db.pool.execute("UPDATE service SET service_price=? WHERE service_id=? AND pool_id=? AND id=?", [service_price_in_naira, serviceData.service_id, service_pool, serviceData.id]);
    } else {
      await db.pool.execute("UPDATE service SET service_price=? WHERE service_id=? AND id=?", [service_price_in_naira, serviceData.service_id, serviceData.id]);
    }

    const service_string = service_pool !== '' ? `${serviceData.service_name} (Pool - ${serviceData.pool_id})` : serviceData.service_name;
    return sendSuccess(res, 200, 'Price calculated', {
      service: service_string,
      price: Number(service_price_in_naira).toFixed(2),
      success_rate: response?.success_rate || null
    });
  }catch(err){
    return sendError(res, 500, 'PRICE_LOOKUP_FAILED', 'Error fetching price', err.message);
  }
});

router.get('/getNumberCount', auth, async (req, res) => {
  const server = req.query.server;
  const service = req.query.service;
  if(!server) return sendError(res, 400, 'INVALID_SERVER', 'Invalid server');
  if(!service) return sendError(res, 400, 'INVALID_SERVICE', 'Invalid service');

  try{
    const [serverRows] = await db.pool.execute('SELECT * FROM otp_server WHERE id=?', [server]);
    const serverData = serverRows[0];
    const [apiRows] = await db.pool.execute('SELECT * FROM api_detail WHERE id=?', [serverData.api_id]);
    const apiData = apiRows[0];
    const api_key = apiData.api_key;
    const api_url = apiData.api_url;
    const api_name = apiData.api_name;
    const server_code = serverData.server_code;

    const [platformRows] = await db.pool.execute('SELECT * FROM platforms_data WHERE platform_id=?', [service]);
    const platform_data = platformRows[0];

    let url = '';
    switch(api_name){
      case 'sms-man':
        url = `${api_url}/control/limits?token=${api_key}&application_id=${service}&country_id=${server_code}`;
        break;
      default:
        url = `${api_url}/stubs/handler_api.php?api_key=${api_key}&action=getNumber&service=${service}&country=${server_code}`;
    }

    const resp = await axios.get(url, { timeout: 20000 });
    const response = resp.data;

    if(api_name === 'sms-man'){
      if(response.error_msg) return sendError(res, 502, 'PROVIDER_ERROR', 'Provider error', response.error_msg);
      const platformInfo = response[platform_data.platform_id];
      return sendSuccess(res, 200, 'Number count loaded', {
        platform: platform_data.platform_name,
        server: serverData.server_name,
        numbers_left: platformInfo?.numbers ?? null
      });
    }

    return sendError(res, 502, 'UNSUPPORTED_PROVIDER_RESPONSE', 'Unsupported provider response', response);
  }catch(err){
    return sendError(res, 500, 'COUNT_LOOKUP_FAILED', 'Error fetching counts', err.message);
  }
});

router.get('/getNumbers_history', auth, async (req, res) => {
  const user_id = req.auth.user;
  try{
    const [rows] = await db.pool.execute("SELECT * FROM active_number WHERE user_id = ? AND status = '1' ORDER BY id DESC", [user_id]);
    const final = [];
    let i = 1;
    for(const row of rows){
      const ts = new Date(row.buy_time);
      const formattedDate = ts.toLocaleString('en-US', { month:'short', day:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:true });
      final.push({ id: i, service_name: row.service_name, number: row.number, amount: row.service_price, date: formattedDate, sms_text: row.sms_text });
      i++;
    }
    return sendSuccess(res, 200, 'Number history loaded', { data: final });
  }catch(err){
    return sendError(res, 500, 'HISTORY_FAILED', 'Server error', err.message);
  }
});

router.get('/getMessage', auth, async (req, res) => {
  const order_id = req.query.order_id;
  if(!order_id) return sendError(res, 400, 'INVALID_ORDER_ID', 'Invalid order id');
  const user_id = req.auth.user;

  try{
    const [activeRows] = await db.pool.execute("SELECT * FROM active_number WHERE order_id=? AND active_status='2'", [order_id]);
    if(!activeRows || activeRows.length !== 1) return sendError(res, 404, 'ORDER_NOT_FOUND', 'Invalid order id or cancelled');
    const active_data = activeRows[0];

    const [serverRows] = await db.pool.execute('SELECT * FROM otp_server WHERE id=?', [active_data.server_id]);
    const server_data = serverRows[0];
    const [apiRows] = await db.pool.execute('SELECT * FROM api_detail WHERE id=?', [server_data.api_id]);
    const api_data = apiRows[0];
    const [userRows] = await db.pool.execute('SELECT * FROM user_wallet WHERE user_id=?', [user_id]);
    const user_data = userRows[0];

    const number_id = active_data.number_id;
    const api_url = api_data.api_url;
    const api_name = api_data.api_name;
    const api_key = api_data.api_key;

    let url = '';
    if(api_name === 'sms-man') url = `${api_url}/control/get-sms?token=${api_key}&request_id=${number_id}`;
    else if(api_name === 'sms-pool') url = `${api_url}/sms/check`;
    else url = `${api_url}/stubs/handler_api.php?api_key=${api_key}&action=getStatus&id=${number_id}`;

    let response;
    if(api_name === 'sms-pool'){
      const resp = await axios.post(url, new URLSearchParams({ key: api_key, orderid: number_id }).toString(), { headers: { 'Content-Type':'application/x-www-form-urlencoded' } });
      response = resp.data;
    } else if(api_name === 'sms-man'){
      const resp = await axios.get(url);
      response = resp.data;
    } else {
      const resp = await axios.post(url);
      response = resp.data;
    }

    // handle sms-man
    if(api_name === 'sms-man'){
      if(response.sms_code){
        const sms = response.sms_code;
        if(active_data.sms_text !== sms){
          await db.pool.execute("UPDATE active_number SET sms_text=?, status='1' WHERE id=?", [sms, active_data.id]);
          // set remote used status if needed
        }
        return sendSuccess(res, 200, 'Code received', { sms });
      } else {
        if(active_data.sms_text) return sendSuccess(res, 200, 'Code received', { sms: active_data.sms_text });
        return sendSuccess(res, 202, 'Waiting for SMS', { sms: null, pending: true });
      }
    }

    // handle sms-pool
    if(api_name === 'sms-pool'){
      if(response.status && response.status != 0){
        const sms = response.sms;
        if(active_data.sms_text !== sms) await db.pool.execute("UPDATE active_number SET sms_text=?, status='1' WHERE id=?", [sms, active_data.id]);
        return sendSuccess(res, 200, 'Code received', { sms });
      } else {
        if(active_data.sms_text) return sendSuccess(res, 200, 'Code received', { sms: active_data.sms_text });
        return sendSuccess(res, 202, 'Waiting for SMS', { sms: null, pending: true });
      }
    }

    // default provider response handling
    if(typeof response === 'string'){
      if(response === 'STATUS_WAIT_CODE'){
        if(active_data.sms_text) return sendSuccess(res, 200, 'Code received', { sms: active_data.sms_text });
        return sendSuccess(res, 202, 'Waiting for SMS', { sms: null, pending: true });
      }
      if(response === 'STATUS_CANCEL'){
        if(active_data.sms_text){
          await db.pool.execute("UPDATE active_number SET active_status='1', status='1' WHERE id=?", [active_data.id]);
          return sendSuccess(res, 200, 'Code received', { sms: active_data.sms_text });
        } else {
          if(active_data.status == 2){
            // refund
            const add_balance = parseFloat(user_data.balance || 0) + parseFloat(active_data.service_price || 0);
            await db.pool.execute("UPDATE active_number SET active_status='1', status='3' WHERE id=?", [active_data.id]);
            await db.pool.execute("UPDATE user_wallet SET balance=?, total_otp = total_otp - 1 WHERE user_id=?", [add_balance, user_id]);
            return sendError(res, 409, 'NUMBER_CANCELLED', 'Number cancelled and refunded', { refunded: parseFloat(active_data.service_price || 0) });
          } else {
            return sendError(res, 409, 'NUMBER_CANCEL_FAILED', 'Unable to cancel number');
          }
        }
      }
      if(response.startsWith('STATUS_OK')){
        const sms = response.split('STATUS_OK:')[1] || '';
        if(active_data.sms_text !== sms) await db.pool.execute("UPDATE active_number SET sms_text=?, status='1' WHERE id=?", [sms, active_data.id]);
        return sendSuccess(res, 200, 'Code received', { sms });
      }
    }

    return sendError(res, 502, 'PROVIDER_RESPONSE_UNHANDLED', 'Please refresh page', response);
  }catch(err){
    return sendError(res, 500, 'MESSAGE_LOOKUP_FAILED', 'Server error', err.message);
  }
});

module.exports = router;
