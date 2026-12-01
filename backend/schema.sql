CREATE TABLE IF NOT EXISTS user_data (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    username VARCHAR(190) NOT NULL DEFAULT '',
    email VARCHAR(254) NOT NULL,
    phone_number VARCHAR(40) NOT NULL DEFAULT '',
    password VARCHAR(255) NOT NULL,
    type VARCHAR(32) NOT NULL DEFAULT 'user',
    email_verified TINYINT(1) NOT NULL DEFAULT 0,
    register_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    image_url TEXT NULL,
    status TINYINT NOT NULL DEFAULT 1,
    UNIQUE KEY uq_user_data_email (email),
    KEY idx_user_data_status (status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_wallet (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    balance DECIMAL(18,2) NOT NULL DEFAULT 0,
    hold_balance DECIMAL(18,2) NOT NULL DEFAULT 0,
    total_recharge DECIMAL(18,2) NOT NULL DEFAULT 0,
    total_otp INT UNSIGNED NOT NULL DEFAULT 0,
    UNIQUE KEY uq_user_wallet_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_token (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    token VARCHAR(128) NOT NULL,
    create_date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    device VARCHAR(255) NOT NULL DEFAULT '',
    browser VARCHAR(255) NOT NULL DEFAULT '',
    ip VARCHAR(64) NOT NULL DEFAULT '',
    otp VARCHAR(16) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    UNIQUE KEY uq_login_token_token (token),
    UNIQUE KEY uq_login_token_user (user_id),
    KEY idx_login_token_otp (user_id, otp)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS settings (
    id INT NOT NULL PRIMARY KEY,
    captcha_secret_key VARCHAR(255) NULL,
    min_redeem DECIMAL(18,2) NOT NULL DEFAULT 0,
    refer_percent DECIMAL(8,4) NOT NULL DEFAULT 0,
    upi_merchant_id VARCHAR(255) NULL,
    upi_merchant_token VARCHAR(255) NULL,
    upi_min_recharge DECIMAL(18,2) NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refer_data (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    balance DECIMAL(18,2) NOT NULL DEFAULT 0,
    own_code VARCHAR(64) NOT NULL,
    refer_by VARCHAR(64) NOT NULL DEFAULT '',
    transfer DECIMAL(18,2) NOT NULL DEFAULT 0,
    total_earn DECIMAL(18,2) NOT NULL DEFAULT 0,
    UNIQUE KEY uq_refer_data_user (user_id),
    UNIQUE KEY uq_refer_data_code (own_code)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_api (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    api_key VARCHAR(128) NOT NULL,
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_api_user (user_id),
    UNIQUE KEY uq_user_api_key (api_key)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_resets (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL,
    token VARCHAR(128) NOT NULL,
    expires_at DATETIME NOT NULL,
    UNIQUE KEY uq_password_resets_token (token),
    KEY idx_password_resets_email (email)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_transaction (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    type VARCHAR(64) NOT NULL,
    txn_id VARCHAR(191) NOT NULL,
    receipt TEXT NULL,
    status VARCHAR(32) NOT NULL DEFAULT '2',
    message_id VARCHAR(128) NULL,
    KEY idx_user_transaction_txn (txn_id),
    KEY idx_user_transaction_user (user_id, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bill_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    request_id VARCHAR(191) NULL,
    order_id VARCHAR(191) NULL,
    phone VARCHAR(64) NULL,
    service VARCHAR(128) NULL,
    product_name VARCHAR(191) NULL,
    variation_id VARCHAR(128) NULL,
    amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    amount_charged DECIMAL(18,2) NOT NULL DEFAULT 0,
    discount DECIMAL(18,2) NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'Processing',
    api_status VARCHAR(64) NULL,
    reference VARCHAR(191) NULL,
    token TEXT NULL,
    units VARCHAR(64) NULL,
    customer_name VARCHAR(191) NULL,
    customer_address TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_bill_history_user (user_id, id),
    KEY idx_bill_history_reference (reference)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS active_number (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    number_id VARCHAR(191) NOT NULL,
    number VARCHAR(64) NOT NULL DEFAULT '',
    server_id BIGINT NOT NULL DEFAULT 0,
    service_id VARCHAR(128) NOT NULL DEFAULT '',
    order_id VARCHAR(191) NOT NULL,
    buy_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(16) NOT NULL DEFAULT '2',
    sms_text TEXT NULL,
    service_price DECIMAL(18,2) NOT NULL DEFAULT 0,
    service_name VARCHAR(191) NOT NULL DEFAULT '',
    active_status VARCHAR(16) NOT NULL DEFAULT '2',
    country VARCHAR(128) NULL,
    KEY idx_active_number_user (user_id, active_status, id),
    KEY idx_active_number_order (order_id),
    KEY idx_active_number_external (number_id, user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS api_detail (
    id BIGINT NOT NULL PRIMARY KEY,
    api_name VARCHAR(128) NOT NULL DEFAULT '',
    api_url VARCHAR(512) NOT NULL DEFAULT '',
    api_key TEXT NULL,
    api_rate DECIMAL(12,4) NOT NULL DEFAULT 1,
    api_percentage_increase DECIMAL(8,4) NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS otp_server (
    id BIGINT NOT NULL PRIMARY KEY,
    api_id BIGINT NOT NULL DEFAULT 0,
    server_name VARCHAR(128) NOT NULL DEFAULT '',
    server_code VARCHAR(128) NOT NULL DEFAULT '',
    status TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    server_id BIGINT NOT NULL DEFAULT 0,
    service_id VARCHAR(128) NOT NULL,
    pool_id VARCHAR(128) NOT NULL DEFAULT '',
    service_name VARCHAR(191) NOT NULL DEFAULT '',
    service_price DECIMAL(18,2) NOT NULL DEFAULT 0,
    KEY idx_service_server (server_id, service_id),
    KEY idx_service_pool (service_id, server_id, pool_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platforms_data (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    platform_id VARCHAR(128) NOT NULL,
    platform_name VARCHAR(191) NOT NULL DEFAULT '',
    UNIQUE KEY uq_platforms_data_platform (platform_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promocode (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    promocode VARCHAR(128) NOT NULL,
    amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    for_user INT UNSIGNED NOT NULL DEFAULT 0,
    UNIQUE KEY uq_promocode_code (promocode)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promocode_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    promocode VARCHAR(128) NOT NULL,
    code_id BIGINT UNSIGNED NOT NULL,
    amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(32) NOT NULL DEFAULT '1',
    KEY idx_promocode_history_user_code (user_id, code_id),
    KEY idx_promocode_history_code (code_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS refer_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    type VARCHAR(32) NOT NULL,
    date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(32) NOT NULL DEFAULT '1',
    amount DECIMAL(18,2) NOT NULL DEFAULT 0,
    KEY idx_refer_history_user (user_id, id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS upi_recharge (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    amount DECIMAL(18,2) NOT NULL,
    txn_id VARCHAR(191) NOT NULL,
    recharge_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(32) NOT NULL DEFAULT '1',
    UNIQUE KEY uq_upi_recharge_txn (txn_id),
    KEY idx_upi_recharge_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bank_accounts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    bank_code VARCHAR(64) NOT NULL,
    account_number VARCHAR(64) NOT NULL,
    account_name VARCHAR(191) NOT NULL,
    bank_name VARCHAR(128) NOT NULL,
    reserved_account_id VARCHAR(128) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_bank_accounts_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
