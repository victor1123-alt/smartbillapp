const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const axios = require('axios');
const db = require('../db');
const { sendMail } = require('../mailer');
const auth = require('../middleware/auth');

function md5(value) {
  return crypto.createHash('md5').update(value).digest('hex');
}

function generateRandomString(length = 32) {
  const characters = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += characters[Math.floor(Math.random() * characters.length)];
  }
  return result;
}

function generateOTP(length = 6) {
  let otp = '';
  for (let i = 0; i < length; i += 1) {
    otp += Math.floor(Math.random() * 10);
  }
  return otp;
}

function validateEmail(email) {
  return typeof email === 'string' && /.+@.+\..+/.test(email);
}

async function getSetting(key) {
  const [rows] = await db.pool.execute('SELECT * FROM settings WHERE id = 1');
  return rows[0]?.[key];
}

router.post('/login', async (req, res) => {
  const { email, password, remember } = req.body;
  if (!email) return res.status(400).json({ status: '2', msg: 'Enter Email' });
  if (!password) return res.status(400).json({ status: '2', msg: 'Enter Password' });

  try {
    const pwdHash = md5(password);
    const [rows] = await db.pool.execute('SELECT * FROM user_data WHERE email=? AND password=?', [email, pwdHash]);
    console.log('Login attempt for email:', email, 'Result count:', rows.length);
    if (rows.length === 0) return res.status(400).json({ status: '2', msg: 'Invalid Email And Password' });

    const user = rows[0];
    console.log(user)
    if (user.status != 1) return res.status(400).json({ status: '2', msg: 'Account Blocked' });

    const token = generateRandomString(30);
    const utcDate = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const deviceString = req.headers['user-agent'] || 'Unknown Device';
    const browserData = req.headers['user-agent'] || 'Unknown Browser';
    const userIp = req.ip || req.connection.remoteAddress || '';
    const otp = generateOTP();

    const [existing] = await db.pool.execute('SELECT * FROM login_token WHERE user_id=?', [user.id]);
    const previousLoginToken = existing[0] || null;
    if (!previousLoginToken) {
      await db.pool.execute('INSERT INTO login_token(user_id, token, create_date, device, browser, ip, otp, status) VALUES (?,?,?,?,?,?,?,?)', [user.id, token, utcDate, deviceString, browserData, userIp, otp, 1]);
    } else {
      await db.pool.execute('UPDATE login_token SET token=?, otp=?, status=?, create_date=?, device=?, browser=?, ip=? WHERE user_id=?', [token, otp, 1, utcDate, deviceString, browserData, userIp, user.id]);
    }

    if (user.email_verified === 0) {
      const msg = `<!DOCTYPE html><html><body><h2>Email Verification</h2><p>Your verification code is <strong>${otp}</strong></p></body></html>`;
      const sent = await sendMail(user.email, 'Verify Your Email', msg);
      if (!sent) {
        if (previousLoginToken) {
          await db.pool.execute(
            'UPDATE login_token SET token=?, otp=?, status=?, create_date=?, device=?, browser=?, ip=? WHERE id=?',
            [previousLoginToken.token, previousLoginToken.otp, previousLoginToken.status, previousLoginToken.create_date, previousLoginToken.device, previousLoginToken.browser, previousLoginToken.ip, previousLoginToken.id]
          );
        } else {
          await db.pool.execute('DELETE FROM login_token WHERE user_id=? AND token=?', [user.id, token]);
        }
        return res.status(502).json({ success: false, message: 'Your account is not verified, and the email service could not send a code. Please try again after email delivery is configured.' });
      }
    }

    const [walletRows] = await db.pool.execute('SELECT balance FROM user_wallet WHERE user_id=?', [user.id]);
    const balance = walletRows[0]?.balance || 0;
    const userPayload = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone_number: user.phone_number || '',
      balance,
    };

    return res.json({ success: true, token, user: userPayload, message: 'Login Successfully' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/register', async (req, res) => {
  const { email, password, name, refer_id } = req.body;
  console.info('Registration request received');

  const phone_number = String(req.body.phone_number || '').trim();
  if (!email) return res.status(400).json({ success: false, message: 'Enter Email' });
  if (!password) return res.status(400).json({ success: false, message: 'Enter Password' });
  if (!name) return res.status(400).json({ success: false, message: 'Enter Name' });
  if (!phone_number) return res.status(400).json({ success: false, message: 'Enter Phone Number' });
  if (password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long' });
  if (!validateEmail(email)) return res.status(400).json({ success: false, message: 'Enter Valid Email Address' });

  try {
    const [existing] = await db.pool.execute('SELECT * FROM user_data WHERE email=?', [email]);
    if (existing.length > 0) return res.status(400).json({ success: false, message: 'Email Already Registered' });

    const username = `${email.split('@')[0]}${Math.floor(Math.random() * 9000) + 1000}`;
    const pwdHash = md5(password);
    const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const [userInsert] = await db.pool.execute('INSERT INTO user_data(name, username, email, phone_number, password, type, email_verified, register_date, image_url, status) VALUES (?,?,?,?,?,?,?,?,?,?)', [name, username, email, phone_number, pwdHash, 'user', 0, createdAt, '', 1]);
    const userId = userInsert.insertId;
    await db.pool.execute('INSERT INTO user_wallet(user_id, balance, total_recharge, total_otp) VALUES (?,?,?,?)', [userId, 0, 0, 0]);

    if (refer_id) {
      const [refRows] = await db.pool.execute('SELECT * FROM refer_data WHERE own_code=?', [refer_id]);
      const ownCode = generateRandomString(25);
      if (refRows.length === 1) {
        await db.pool.execute('INSERT INTO refer_data (user_id, balance, own_code, refer_by, transfer, total_earn) VALUES (?,?,?,?,?,?)', [userId, 0, ownCode, refer_id, 0, 0]);
      } else {
        await db.pool.execute('INSERT INTO refer_data (user_id, balance, own_code, refer_by, transfer, total_earn) VALUES (?,?,?,?,?,?)', [userId, 0, ownCode, '', 0, 0]);
      }
    }

    const token = generateRandomString(30);
    const otp = generateOTP();
    const utcDate = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const deviceString = req.headers['user-agent'] || 'Unknown Device';
    const browserData = req.headers['user-agent'] || 'Unknown Browser';
    const userIp = req.ip || req.connection.remoteAddress || '';

    await db.pool.execute('INSERT INTO login_token(user_id, token, create_date, device, browser, ip, otp, status) VALUES (?,?,?,?,?,?,?,?)', [userId, token, utcDate, deviceString, browserData, userIp, otp, 3]);

    const msg = `<!DOCTYPE html><html><body><h2>Email Verification</h2><p>Your verification code is <strong>${otp}</strong></p></body></html>`;
    const emailSent = await sendMail(email, 'Verify Your Email', msg);
    if (!emailSent) {
      return res.status(502).json({
        success: false,
        message: 'Your account was created, but the verification email was not accepted by the mail server. Please use the resend code option.',
      });
    }

    return res.json({ success: true, message: 'Registration successful. Check your inbox and spam folder for the verification code.' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/register-new', async (req, res) => {
  const { email, password, name, phone_number, refer_id } = req.body;
  const captchaResponse = req.body['g-recaptcha-response'];
  if (!email) return res.status(400).json({ status: '2', msg: 'Enter Email' });
  if (!password) return res.status(400).json({ status: '2', msg: 'Enter Password' });
  if (!name) return res.status(400).json({ status: '2', msg: 'Enter Name' });
  if (!phone_number) return res.status(400).json({ status: '2', msg: 'Enter Phone Number' });
  if (password.length < 6) return res.status(400).json({ status: '2', msg: 'Password must be at least 6 characters long' });
  if (!validateEmail(email)) return res.status(400).json({ status: '2', msg: 'Enter Valid Email Address' });

  try {
    const secretKey = await getSetting('captcha_secret_key');
    const verifyUrl = 'https://www.google.com/recaptcha/api/siteverify';
    const response = await axios.post(verifyUrl, new URLSearchParams({ secret: secretKey, response: captchaResponse }).toString(), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    const responseData = response.data;
    if (responseData.success !== true) return res.status(400).json({ status: '2', msg: 'Captcha Expired Refresh Page' });

    const [existing] = await db.pool.execute('SELECT * FROM user_data WHERE email=?', [email]);
    if (existing.length > 0) return res.status(400).json({ status: '2', msg: 'Email Already Registered' });

    const pwdHash = md5(password);
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const [userInsert] = await db.pool.execute('INSERT INTO user_data(name, username, email, phone_number, password, type, email_verified, register_date, image_url, status) VALUES (?,?,?,?,?,?,?,?,?,?)', [name, '', email, phone_number, pwdHash, 'user', '1', now, '', 1]);
    const userId = userInsert.insertId;
    await db.pool.execute('INSERT INTO user_wallet(user_id, balance, total_recharge, total_otp) VALUES (?,?,?,?)', [userId, 0, 0, 0]);

    if (refer_id) {
      const [refRows] = await db.pool.execute('SELECT * FROM refer_data WHERE own_code=?', [refer_id]);
      const ownCode = generateRandomString(25);
      if (refRows.length === 1) {
        await db.pool.execute('INSERT INTO refer_data (user_id, balance, own_code, refer_by, transfer, total_earn) VALUES (?,?,?,?,?,?)', [userId, 0, ownCode, refer_id, 0, 0]);
      } else {
        await db.pool.execute('INSERT INTO refer_data (user_id, balance, own_code, refer_by, transfer, total_earn) VALUES (?,?,?,?,?,?)', [userId, 0, ownCode, '', 0, 0]);
      }
    }

    const loginToken = generateRandomString(30);
    const otp = generateOTP();
    await db.pool.execute('INSERT INTO login_token(user_id, token, create_date, device, browser, ip, otp, status) VALUES (?,?,?,?,?,?,?,?)', [userId, loginToken, now, req.headers['user-agent'] || '', req.headers['user-agent'] || '', req.ip || '', otp, 1]);

    return res.json({ status: '1', msg: 'Register Successful', token: loginToken });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/forgot_password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ status: '2', msg: 'Enter Email' });

  try {
    const [rows] = await db.pool.execute('SELECT * FROM user_data WHERE email=?', [email]);
    if (rows.length === 0) return res.status(400).json({ status: '2', msg: 'This email is not registered' });
    const user = rows[0];
    const token = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    await db.pool.execute('INSERT INTO password_resets (email, token, expires_at) VALUES (?, ?, ?)', [email, token, expiresAt]);
    const websiteUrl = process.env.WEBSITE_URL || 'https://tnxverify.com';
    const msg = `<!DOCTYPE html><html><body><h2>Password Reset</h2><p>Hello ${user.name},</p><p>Reset your password using the link below:</p><p><a href="${websiteUrl}/reset-password?token=${token}">Reset Password</a></p></body></html>`;
    const sent = await sendMail(user.email, 'Forgot Password Reset', msg);
    if (!sent) return res.status(500).json({ status: '2', msg: 'Unable to process information' });
    return res.json({ status: '1', msg: 'success' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/reset_password', async (req, res) => {
  const { email, password } = req.body;
  if (!email) return res.status(400).json({ status: '2', msg: 'Enter Email' });
  if (!password) return res.status(400).json({ status: '2', msg: 'Enter Password' });

  try {
    const pwdHash = md5(password);
    await db.pool.execute('UPDATE user_data SET password=? WHERE email=?', [pwdHash, email]);
    return res.json({ status: '1', msg: 'Password Update Successful' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/session', auth, async (req, res) => {
  const user_id = req.auth.user;
  try {
    const [rows] = await db.pool.execute('SELECT balance FROM user_wallet WHERE user_id=?', [user_id]);
    const balance = rows[0]?.balance || 0;
    return res.json({ status: '200', balance });
  } catch (error) {
    return res.status(500).json({ status: '500', msg: 'Server error' });
  }
});

router.post('/verify_email_code', auth, async (req, res) => {
  const { email_code } = req.body;
  const token = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : req.body.token;
  if (!email_code) return res.status(400).json({ status: '2', msg: 'Email Code Missing' });
  if (!token) return res.status(400).json({ status: '2', msg: 'Token Missing' });

  try {
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE token=?', [token]);
    if (rows.length === 0) return res.status(400).json({ status: '2', msg: 'Token Expired Please Logout And Login Again' });
    const loginToken = rows[0];
    if (loginToken.otp !== email_code) return res.status(400).json({ status: '2', msg: 'Invalid Code' });
    await db.pool.execute('UPDATE user_data SET email_verified=1 WHERE id=?', [loginToken.user_id]);
    await db.pool.execute('UPDATE login_token SET otp=NULL WHERE token=?', [token]);
    return res.json({ status: '1', msg: 'Verification Success' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/verification', async (req, res) => {
  const { token, otp } = req.body;
  if (!token) return res.status(400).json({ status: '2', msg: 'Token Missing' });
  if (!otp) return res.status(400).json({ status: '2', msg: 'Enter Otp' });

  try {
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE token=?', [token]);
    if (rows.length === 0) return res.status(400).json({ status: '3', msg: 'Token Expired Please Logout And Login Again' });
    const loginToken = rows[0];
    if (loginToken.status !== 3) return res.json({ status: '1', msg: 'Otp Already Verify' });
    if (loginToken.otp === otp) {
      await db.pool.execute('UPDATE login_token SET status=1 WHERE token=?', [token]);
      return res.json({ status: '1', msg: 'Verification Success' });
    }
    return res.status(400).json({ status: '2', msg: 'Invalid Otp' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/update_phone_number', async (req, res) => {
  const { phone_number, token } = req.body;
  if (!phone_number || !token) return res.status(400).json({ status: '2', msg: 'Missing Required Parameters' });

  try {
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE token=?', [token]);
    if (rows.length === 0) return res.status(401).json({ status: '3', msg: 'Token Expired Please Logout And Login Again' });
    const loginToken = rows[0];
    await db.pool.execute('UPDATE user_data SET phone_number=? WHERE id=?', [phone_number, loginToken.user_id]);
    return res.json({ status: '1', msg: 'Phone Number Updated Successfully' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/generateApi', async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ status: '3', msg: 'token missing' });

  try {
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE token=?', [token]);
    if (rows.length === 0) return res.status(400).json({ status: '300', msg: 'Token Expired Please Logout And Login Again' });
    const loginToken = rows[0];
    const api_key = generateRandomString(32);
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const [userApiRows] = await db.pool.execute('SELECT * FROM user_api WHERE user_id=?', [loginToken.user_id]);
    if (userApiRows.length === 0) {
      await db.pool.execute('INSERT INTO user_api (user_id, api_key, create_time) VALUES (?,?,?)', [loginToken.user_id, api_key, now]);
    } else {
      await db.pool.execute('UPDATE user_api SET api_key=? WHERE user_id=?', [api_key, loginToken.user_id]);
    }
    return res.json({ status: '200', msg: 'Key Generated', api_key });
  } catch (error) {
    return res.status(500).json({ status: '300', msg: 'Server error' });
  }
});

router.post('/change_password', async (req, res) => {
  const { old_password, new_password, token } = req.body;
  if (!new_password) return res.status(400).json({ status: '2', msg: 'Enter New Password' });
  if (new_password.length < 6) return res.status(400).json({ status: '2', msg: 'New password must be at least 6 characters long' });
  if (!token) return res.status(400).json({ status: '3', msg: 'token missing' });

  try {
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE token=?', [token]);
    if (rows.length === 0) return res.status(400).json({ status: '3', msg: 'Token Expired Please Logout And Login Again' });
    const loginToken = rows[0];
    if (old_password) {
      const [userRows] = await db.pool.execute('SELECT * FROM user_data WHERE id=?', [loginToken.user_id]);
      const user = userRows[0];
      if (user.password !== md5(old_password)) return res.status(400).json({ status: '2', msg: 'Old Password Not Match' });
    }
    await db.pool.execute('UPDATE user_data SET password=? WHERE id=?', [md5(new_password), loginToken.user_id]);
    return res.json({ status: '1', msg: 'Password Update Successful' });
  } catch (error) {
    return res.status(500).json({ status: '2', msg: 'Server error' });
  }
});

router.post('/verify_otp', async (req, res) => {
  const { email, otp } = req.body;
  if (!email) return res.status(400).json({ success: false, message: 'Enter Email' });
  if (!otp) return res.status(400).json({ success: false, message: 'Enter OTP' });

  try {
    const [users] = await db.pool.execute('SELECT * FROM user_data WHERE email=?', [email]);
    if (users.length === 0) return res.status(400).json({ success: false, message: 'User not found' });
    const user = users[0];
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE user_id=? AND otp=?', [user.id, otp]);
    if (rows.length === 0) return res.status(400).json({ success: false, message: 'Invalid OTP' });
    const loginToken = rows[0];

    await db.pool.execute('UPDATE login_token SET status=1, otp=NULL WHERE id=?', [loginToken.id]);
    await db.pool.execute('UPDATE user_data SET email_verified=1 WHERE id=?', [user.id]);

    const [walletRows] = await db.pool.execute('SELECT balance FROM user_wallet WHERE user_id=?', [user.id]);
    const balance = walletRows[0]?.balance || 0;
    const userPayload = { id: user.id, name: user.name, email: user.email, phone_number: user.phone_number || '', balance };

    return res.json({ success: true, token: loginToken.token, user: userPayload, message: 'OTP Verified' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/me', auth, async (req, res) => {
  try {
    const userId = req.auth.user;
    const [users] = await db.pool.execute('SELECT id, name, email, phone_number FROM user_data WHERE id=?', [userId]);
    if (!users.length) return res.status(404).json({ success: false, message: 'User not found' });
    const user = users[0];
    const [walletRows] = await db.pool.execute('SELECT balance FROM user_wallet WHERE user_id=?', [userId]);
    const balance = walletRows[0]?.balance || 0;
    return res.json({ success: true, user: { id: user.id, name: user.name, email: user.email, phone_number: user.phone_number, balance } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/resend_otp', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ success: false, message: 'Enter Email' });

  try {
    const [users] = await db.pool.execute('SELECT * FROM user_data WHERE email=?', [email]);
    if (users.length === 0) return res.status(400).json({ success: false, message: 'User not found' });
    const user = users[0];
    const [rows] = await db.pool.execute('SELECT * FROM login_token WHERE user_id=?', [user.id]);
    if (rows.length === 0) return res.status(400).json({ success: false, message: 'OTP session not found' });
    const loginToken = rows[0];
    const otp = generateOTP();
    await db.pool.execute('UPDATE login_token SET otp=?, status=3 WHERE id=?', [otp, loginToken.id]);
    const msg = `<!DOCTYPE html><html><body><h2>Email Verification</h2><p>Your verification code is <strong>${otp}</strong></p></body></html>`;
    const emailSent = await sendMail(user.email, 'Verify Your Email', msg);
    if (!emailSent) {
      await db.pool.execute('UPDATE login_token SET otp=?, status=? WHERE id=?', [loginToken.otp, loginToken.status, loginToken.id]);
      return res.status(502).json({
        success: false,
        message: 'The verification email could not be sent. Please try again later.',
      });
    }
    return res.json({ success: true, message: 'OTP resent successfully' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/update_profile', auth, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone_number = String(req.body.phone_number || '').trim();
  if (!name) return res.status(400).json({ success: false, message: 'Name is required' });
  if (!phone_number) return res.status(400).json({ success: false, message: 'Phone number is required' });

  try {
    const userId = req.auth.user;
    await db.pool.execute('UPDATE user_data SET name=?, phone_number=? WHERE id=?', [name, phone_number, userId]);
    const [users] = await db.pool.execute('SELECT id, name, email, phone_number FROM user_data WHERE id=?', [userId]);
    const user = users[0];
    const [walletRows] = await db.pool.execute('SELECT balance FROM user_wallet WHERE user_id=?', [userId]);
    const balance = walletRows[0]?.balance || 0;
    return res.json({ success: true, user: { id: user.id, name: user.name, email: user.email, phone_number: user.phone_number, balance }, message: 'Profile updated successfully' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});
router.post('/logout', auth, async (req, res) => {
  try {
    const token = req.headers['authorization']?.startsWith('Bearer ') ? req.headers['authorization'].slice(7) : null;
    if (token) await db.pool.execute('UPDATE login_token SET status=0 WHERE token=?', [token]);
    return res.json({ success: true, message: 'Logged out' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
