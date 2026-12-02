TNXVerify Backend

Quick start:

1. Install dependencies:

```bash
cd backend
npm install
```

2. Run server:

```bash
npm start
```

API example:

- GET /api/subs/get_balance

Environment variables:
- `VTU_USERNAME`, `VTU_PASSWORD`, `PORT`

Mobile app connection:

- Set `apiBaseUrl` in `TNXVerifyApp/.well-known/tnxverify-config.json` to the backend host reachable from the device (do not use `localhost` on a physical phone).
- For Expo web running at a different origin, set `CORS_ORIGINS` to a comma-separated list of exact origins including scheme and port, for example `http://192.168.1.20:8081`.
- Native iOS/Android requests have no browser Origin header and are allowed by the API CORS middleware.
Database startup:

- On startup the backend creates any missing application tables with `CREATE TABLE IF NOT EXISTS`.
- Existing tables and their data are left in place; this startup step does not alter or repair columns in tables that already exist.
- The configured MySQL database must already exist and the database user must have permission to create tables.
- The complete CREATE TABLE IF NOT EXISTS definitions are also in schema.sql for manual setup or review.

Paystack wallet funding:

- Card checkout and dedicated bank transfer accounts are available to authenticated app users.
- Configure `PAYSTACK_SECRET_KEY` (or `PAYSTACK_SECRET`) in `backend/.env` and enable Dedicated Virtual Accounts for the Paystack business account.
- Set the Paystack webhook URL to `https://YOUR_API_HOST/api/recharge/paystack/webhook` so bank transfer deposits are credited to the correct wallet.
- A phone number is collected at signup and can be updated in the app profile; Paystack requires it when assigning a dedicated account.
- If your Paystack account sends the newer `Paystack-Signature` header, set `PAYSTACK_WEBHOOK_SECRET` in `backend/.env`; the legacy `X-Paystack-Signature` is verified with the Paystack API secret key.

Verification email delivery:

- On Railway Free, Trial, and Hobby plans, outbound SMTP is disabled. Use a transactional email provider's HTTPS API, such as Resend, by setting `RESEND_API_KEY` and `MAIL_FROM` in the Railway service variables. The backend uses Resend when `RESEND_API_KEY` is present; otherwise it uses SMTP.
- For real users, `MAIL_FROM` must use a sender domain verified with the email provider. Keep provider API keys in Railway variables and never put them in the app.
- If using SMTP on a plan that supports it, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `MAIL_FROM`.
