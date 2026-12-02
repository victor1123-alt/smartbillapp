const nodemailer = require('nodemailer');
const axios = require('axios');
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
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const from = process.env.MAIL_FROM || (resendApiKey ? '' : process.env.SMTP_USER);
  try {
    if (resendApiKey) {
      if (!from) {
        console.error('Mail send error: MAIL_FROM must be set when RESEND_API_KEY is configured');
        return false;
      }

      const response = await axios.post('https://api.resend.com/emails', {
        from,
        to: [to],
        subject,
        html,
      }, {
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      });

      console.info('Mail accepted by Resend:', { id: response.data?.id });
      return Boolean(response.data?.id);
    }

    const info = await transporter.sendMail({ from, to, subject, html });
    console.info('Mail accepted by SMTP server:', {
      messageId: info.messageId,
      acceptedCount: info.accepted?.length || 0,
      rejectedCount: info.rejected?.length || 0,
      response: info.response,
    });
    return info.accepted?.length > 0 && info.rejected?.length === 0;
  } catch (error) {
    console.error('Mail send error:', error.response?.data?.message || error.message || error);
    return false;
  }
}

module.exports = { sendMail };
