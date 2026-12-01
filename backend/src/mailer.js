const nodemailer = require('nodemailer');
require('dotenv').config();

const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: smtpPort,
  secure: process.env.SMTP_SECURE === 'true' || smtpPort === 465,
  connectionTimeout: 20000,
  greetingTimeout: 20000,
  socketTimeout: 30000,
  auth: {
    user: process.env.SMTP_USER,
    pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
  },
});

async function sendMail(to, subject, html) {
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;
  try {
    const info = await transporter.sendMail({ from, to, subject, html });
    console.info('Mail accepted by SMTP server:', {
      messageId: info.messageId,
      acceptedCount: info.accepted?.length || 0,
      rejectedCount: info.rejected?.length || 0,
      response: info.response,
    });
    return info.accepted?.length > 0 && info.rejected?.length === 0;
  } catch (error) {
    console.error('Mail send error:', error.message || error);
    return false;
  }
}

module.exports = { sendMail };
