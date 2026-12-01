const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '../.env');
const exampleEnvPath = path.resolve(__dirname, '../.env.example');

if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else if (fs.existsSync(exampleEnvPath)) {
  console.warn('Warning: .env file not found; loading .env.example defaults for local development.');
  dotenv.config({ path: exampleEnvPath, override: true });
} else {
  dotenv.config();
}

const subsRouter = require('./routes/subs');
const serviceRouter = require('./routes/service');
const authRouter = require('./routes/auth');
const rechargeRouter = require('./routes/recharge');
const paymentsRouter = require('./routes/payments');
const db = require('./db');

const app = express();
const configuredCorsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedCorsOrigins = new Set([
  'http://localhost:8081',
  'http://127.0.0.1:8081',
  'http://localhost:19006',
  'http://127.0.0.1:19006',
  'http://10.51.201.237:8081',
  ...configuredCorsOrigins,
]);

app.use(cors({
  origin(origin, callback) {
    // Native app requests do not include an Origin header.
    if (!origin || allowedCorsOrigins.has(origin)) return callback(null, true);
    return callback(new Error(`Origin ${origin} is not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({
  verify(req, res, buffer) {
    req.rawBody = Buffer.from(buffer);
  },
}));
app.use(express.urlencoded({ extended: true }));

app.use('/api/subs', subsRouter);
app.use('/api/service', serviceRouter);
app.use('/api/auth', authRouter);
app.use('/api/recharge', rechargeRouter);
app.use('/api/payments', paymentsRouter);

const PORT = process.env.PORT || 3001;
db.initializeSchema()
  .then(() => {
    app.listen(PORT, () => console.log(`Server listening on ${PORT}`));
  })
  .catch((error) => {
    console.error('Database schema initialization failed:', error.message);
    process.exit(1);
  });
