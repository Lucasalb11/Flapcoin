export const config = {
  // Telegram Bot Configuration
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    webhookUrl: process.env.TELEGRAM_WEBHOOK_URL || '',
    webhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
  },

  // Stellar Network Configuration
  stellar: {
    network: process.env.STELLAR_NETWORK || 'testnet',
    horizonUrl: process.env.STELLAR_HORIZON_URL || 'https://horizon-testnet.stellar.org',
    networkPassphrase: process.env.STELLAR_NETWORK_PASSPHRASE || 'Test SDF Network ; September 2015',
    friendbotUrl: process.env.STELLAR_FRIENDBOT_URL || 'https://friendbot.stellar.org',
  },

  // Web App Configuration
  webApp: {
    url: process.env.WEB_APP_URL || 'https://flapcoin.app',
    port: parseInt(process.env.PORT || '3000'),
  },

  // Database Configuration
  database: {
    url: process.env.DATABASE_URL || 'mongodb://localhost:27017/flapcoin',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },

  // Redis Configuration
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || '',
    db: parseInt(process.env.REDIS_DB || '0'),
  },

  // Game Configuration
  game: {
    minBet: parseFloat(process.env.MIN_BET || '0.1'),
    maxBet: parseFloat(process.env.MAX_BET || '10.0'),
    houseEdge: parseFloat(process.env.HOUSE_EDGE || '0.025'),
    dailyBonusBase: parseFloat(process.env.DAILY_BONUS_BASE || '0.05'),
    referralBonus: parseFloat(process.env.REFERRAL_BONUS || '0.005'),
    viralShareBonus: parseFloat(process.env.VIRAL_SHARE_BONUS || '0.01'),
  },

  // Security Configuration
  security: {
    jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
    encryptionKey: process.env.ENCRYPTION_KEY || 'your-encryption-key',
    rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW || '900000'), // 15 minutes
    rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  },

  // Logging Configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'combined',
    file: process.env.LOG_FILE || 'logs/app.log',
  },

  // Environment
  env: process.env.NODE_ENV || 'development',
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',

  // API Configuration
  api: {
    version: process.env.API_VERSION || 'v1',
    baseUrl: process.env.API_BASE_URL || 'https://api.flapcoin.app',
    timeout: parseInt(process.env.API_TIMEOUT || '30000'),
  },

  // Monitoring Configuration
  monitoring: {
    enabled: process.env.MONITORING_ENABLED === 'true',
    sentryDsn: process.env.SENTRY_DSN || '',
    newRelicLicenseKey: process.env.NEW_RELIC_LICENSE_KEY || '',
  },

  // Cache Configuration
  cache: {
    ttl: parseInt(process.env.CACHE_TTL || '3600'), // 1 hour
    maxSize: parseInt(process.env.CACHE_MAX_SIZE || '1000'),
  },

  // File Upload Configuration
  upload: {
    maxSize: parseInt(process.env.UPLOAD_MAX_SIZE || '10485760'), // 10MB
    allowedTypes: (process.env.UPLOAD_ALLOWED_TYPES || 'image/jpeg,image/png,image/gif').split(','),
    uploadPath: process.env.UPLOAD_PATH || 'uploads',
  },

  // Email Configuration
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER || '',
      pass: process.env.EMAIL_PASS || '',
    },
  },

  // Notification Configuration
  notifications: {
    enabled: process.env.NOTIFICATIONS_ENABLED === 'true',
    channels: (process.env.NOTIFICATION_CHANNELS || 'telegram,email').split(','),
  },

  // Feature Flags
  features: {
    dailyBonuses: process.env.FEATURE_DAILY_BONUSES !== 'false',
    referrals: process.env.FEATURE_REFERRALS !== 'false',
    viralShares: process.env.FEATURE_VIRAL_SHARES !== 'false',
    leaderboards: process.env.FEATURE_LEADERBOARDS !== 'false',
    withdrawals: process.env.FEATURE_WITHDRAWALS !== 'false',
  },

  // Contract Configuration
  contracts: {
    flapcoinAddress: process.env.FLAPCOIN_CONTRACT_ADDRESS || '',
    networkId: process.env.CONTRACT_NETWORK_ID || 'testnet',
  },
};
