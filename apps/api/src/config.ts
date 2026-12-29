import { parseProductHealthTargets } from './product-health.js';

export type Environment = 'development' | 'test' | 'preview' | 'production';
export type ProviderRuntimeEnvironment = 'testnet' | 'production';
export type ApiAuthMode = 'SUPABASE';

function providerEnvironment(value: string | undefined, name: string): ProviderRuntimeEnvironment | undefined {
  if (!value) return undefined;
  if (value !== 'testnet' && value !== 'production')
    throw new Error(`Invalid API configuration: ${name}`);
  return value;
}

const DEV_SUPABASE_ORIGIN = 'https://ntbaoylcrwkowqqvzkno.supabase.co';

function assertPreviewIsolation(env: NodeJS.ProcessEnv, publicKey?: string, serverKey?: string) {
  if (env.SUPABASE_URL !== DEV_SUPABASE_ORIGIN && env.SUPABASE_URL !== DEV_SUPABASE_ORIGIN + '/')
    throw new Error('Vercel Preview requires the Dev Supabase URL');
  if (!publicKey || !serverKey)
    throw new Error('Vercel Preview requires Dev Supabase credentials');

  const origins = env.API_ALLOWED_ORIGINS?.split(',').map((origin) => origin.trim()) ?? [];
  if (!origins.length || origins.some((origin) => !/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)))
    throw new Error('Vercel Preview requires explicit Vercel application origins');

  const executionFlags = [
    env.ENABLE_MAINNET, env.ENABLE_WALLET_PROVISIONING, env.ENABLE_CRYPTO_DEPOSITS,
    env.ENABLE_CRYPTO_WITHDRAWALS, env.CIRCLE_LIVE_EXECUTION_ENABLED,
  ];
  if (executionFlags.includes('true') || env.CIRCLE_ENVIRONMENT === 'production' ||
      env.ALCHEMY_ENVIRONMENT === 'production' || env.CIRCLE_WEBHOOK_ENVIRONMENT === 'production' ||
      env.STRIPE_WEBHOOK_ENVIRONMENT === 'live')
    throw new Error('Vercel Preview cannot enable live financial providers or execution');
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const publicKey = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  const serverKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if ((env.SUPABASE_PUBLISHABLE_KEY && !env.SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) ||
      publicKey?.startsWith('sb_secret_'))
    throw new Error('Invalid API configuration: Supabase public credential');
  if ((env.SUPABASE_SECRET_KEY && !env.SUPABASE_SECRET_KEY.startsWith('sb_secret_')) ||
      serverKey?.startsWith('sb_publishable_'))
    throw new Error('Invalid API configuration: Supabase server credential');
  if (env.VERCEL_ENV === 'preview') assertPreviewIsolation(env, publicKey, serverKey);
  const environment = env.VERCEL_ENV === 'preview' ? 'preview' : (env.NODE_ENV ?? 'development');
  if (!['development', 'test', 'preview', 'production'].includes(environment))
    throw new Error('Invalid API configuration: NODE_ENV');
  const port = Number(env.API_PORT ?? 3003);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('Invalid API configuration: API_PORT');

  const mainnetPermitted = env.ENABLE_MAINNET === 'true';
  const CIRCLE_ENVIRONMENT = providerEnvironment(env.CIRCLE_ENVIRONMENT, 'CIRCLE_ENVIRONMENT');
  const ALCHEMY_ENVIRONMENT = providerEnvironment(env.ALCHEMY_ENVIRONMENT, 'ALCHEMY_ENVIRONMENT');
  if ((CIRCLE_ENVIRONMENT === 'production' || ALCHEMY_ENVIRONMENT === 'production') && !mainnetPermitted)
    throw new Error('Production provider environments require ENABLE_MAINNET=true for mainnet');

  const circleCredentialsPresent = Boolean(env.CIRCLE_API_KEY || env.CIRCLE_ENTITY_SECRET);
  if (circleCredentialsPresent && (!env.CIRCLE_API_KEY || !env.CIRCLE_ENTITY_SECRET || !CIRCLE_ENVIRONMENT))
    throw new Error('Circle requires both credentials (CIRCLE_API_KEY and CIRCLE_ENTITY_SECRET) plus CIRCLE_ENVIRONMENT');
  if (env.CIRCLE_WALLET_SET_ID && !circleCredentialsPresent)
    throw new Error('Circle wallet set configuration requires Circle credentials');

  const validUrl = (value: string | undefined, name: string) => {
    if (value) {
      try { new URL(value); } catch { throw new Error(`Invalid API configuration: ${name}`); }
    }
    return value;
  };
  const SUPABASE_URL = env.VERCEL_ENV === 'preview'
    ? DEV_SUPABASE_ORIGIN
    : validUrl(env.SUPABASE_URL, 'SUPABASE_URL');
  const AUTH_MODE: ApiAuthMode = 'SUPABASE';
  const ALCHEMY_RPC_URL = validUrl(env.ALCHEMY_RPC_URL, 'ALCHEMY_RPC_URL');
  if ((env.ALCHEMY_API_KEY || ALCHEMY_RPC_URL) && (!env.ALCHEMY_API_KEY || !ALCHEMY_RPC_URL || !ALCHEMY_ENVIRONMENT))
    throw new Error('Alchemy requires ALCHEMY_API_KEY, ALCHEMY_RPC_URL, and ALCHEMY_ENVIRONMENT');
  if (ALCHEMY_ENVIRONMENT === 'production' && ALCHEMY_RPC_URL && !/\/base-mainnet\.g\.alchemy\.com\//.test(ALCHEMY_RPC_URL))
    throw new Error('Alchemy production runtime requires the Base mainnet RPC endpoint');
  if (ALCHEMY_ENVIRONMENT === 'testnet' && ALCHEMY_RPC_URL && !/\/base-sepolia\.g\.alchemy\.com\//.test(ALCHEMY_RPC_URL))
    throw new Error('Alchemy testnet runtime requires the Base Sepolia RPC endpoint');

  const webhookToleranceSeconds = Number(env.WEBHOOK_TOLERANCE_SECONDS ?? 300);
  if (!Number.isInteger(webhookToleranceSeconds) || webhookToleranceSeconds < 1 || webhookToleranceSeconds > 3600)
    throw new Error('Invalid API configuration: WEBHOOK_TOLERANCE_SECONDS');

  const circleLiveCapabilityVerified = env.CIRCLE_LIVE_CAPABILITY_VERIFIED === 'true';
  const circleLiveExecutionEnabled = env.CIRCLE_LIVE_EXECUTION_ENABLED === 'true';
  if (circleLiveCapabilityVerified && CIRCLE_ENVIRONMENT !== 'production')
    throw new Error('Circle live capability verification requires CIRCLE_ENVIRONMENT=production');
  if (circleLiveExecutionEnabled && (!circleLiveCapabilityVerified || CIRCLE_ENVIRONMENT !== 'production'))
    throw new Error('Circle live execution requires verified production capability');

  const alchemyProductionCapabilityVerified = env.ALCHEMY_PRODUCTION_CAPABILITY_VERIFIED === 'true';
  if (alchemyProductionCapabilityVerified && ALCHEMY_ENVIRONMENT !== 'production')
    throw new Error('Alchemy production capability verification requires ALCHEMY_ENVIRONMENT=production');

  const walletProvisioningEnabled = env.ENABLE_WALLET_PROVISIONING === 'true';
  const cryptoDepositsEnabled = env.ENABLE_CRYPTO_DEPOSITS === 'true';
  const cryptoWithdrawalsEnabled = env.ENABLE_CRYPTO_WITHDRAWALS === 'true';
  const anyEconomicCapabilityEnabled = walletProvisioningEnabled || cryptoDepositsEnabled || cryptoWithdrawalsEnabled;

  if (anyEconomicCapabilityEnabled && !mainnetPermitted)
    throw new Error('Production economic capabilities require ENABLE_MAINNET=true');
  if (walletProvisioningEnabled && (!circleLiveCapabilityVerified || !circleLiveExecutionEnabled))
    throw new Error('Wallet provisioning requires verified Circle production execution');
  if (cryptoDepositsEnabled && (!circleLiveCapabilityVerified || !alchemyProductionCapabilityVerified))
    throw new Error('Crypto deposits require verified Circle and Alchemy production capabilities');
  if (cryptoWithdrawalsEnabled && (!circleLiveCapabilityVerified || !circleLiveExecutionEnabled || !alchemyProductionCapabilityVerified))
    throw new Error('Crypto withdrawals require verified Circle execution and Alchemy production capability');

  return {
    NODE_ENV: environment as Environment,
    VERCEL_ENV: env.VERCEL_ENV,
    VERCEL_TARGET_ENV: env.VERCEL_TARGET_ENV,
    API_HOST: env.API_HOST ?? '0.0.0.0', API_PORT: port, API_LOG_LEVEL: env.API_LOG_LEVEL ?? 'info', API_BUILD_ID: env.API_BUILD_ID ?? env.VERCEL_GIT_COMMIT_SHA ?? 'local',
    ENABLE_MAINNET: mainnetPermitted,
    SUPABASE_URL, SUPABASE_ANON_KEY: publicKey, SUPABASE_SERVICE_ROLE_KEY: serverKey,
    AUTH_MODE,
    ALCHEMY_RPC_URL, ALCHEMY_API_KEY: env.ALCHEMY_API_KEY, ALCHEMY_ENVIRONMENT,
    ALCHEMY_WEBHOOK_ID: env.ALCHEMY_WEBHOOK_ID,
    CIRCLE_WEBHOOK_ENVIRONMENT: providerEnvironment(env.CIRCLE_WEBHOOK_ENVIRONMENT, 'CIRCLE_WEBHOOK_ENVIRONMENT'),
    CIRCLE_WEBHOOK_API_KEY: env.CIRCLE_WEBHOOK_API_KEY,
    CIRCLE_WEBHOOK_SUBSCRIPTION_ID: env.CIRCLE_WEBHOOK_SUBSCRIPTION_ID,
    STRIPE_WEBHOOK_ENVIRONMENT: env.STRIPE_WEBHOOK_ENVIRONMENT === 'live' || env.STRIPE_WEBHOOK_ENVIRONMENT === 'test' ? env.STRIPE_WEBHOOK_ENVIRONMENT : undefined,
    ALCHEMY_WEBHOOK_SIGNING_KEY: env.ALCHEMY_WEBHOOK_SIGNING_KEY,
    ALCHEMY_PRODUCTION_CAPABILITY_VERIFIED: alchemyProductionCapabilityVerified,
    CIRCLE_API_KEY: env.CIRCLE_API_KEY, CIRCLE_ENTITY_SECRET: env.CIRCLE_ENTITY_SECRET, CIRCLE_ENVIRONMENT,
    CIRCLE_WALLET_SET_ID: env.CIRCLE_WALLET_SET_ID,
    STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET: env.STRIPE_WEBHOOK_SECRET,
    STRIPE_THIN_WEBHOOK_SECRET: env.STRIPE_THIN_WEBHOOK_SECRET,
    STRIPE_ONRAMP_WEBHOOK_SECRET: env.STRIPE_ONRAMP_WEBHOOK_SECRET,
    ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK: env.ENABLE_STRIPE_ONRAMP_SANDBOX_WEBHOOK === 'true',
    CIRCLE_LIVE_CAPABILITY_VERIFIED: circleLiveCapabilityVerified,
    CIRCLE_LIVE_EXECUTION_ENABLED: circleLiveExecutionEnabled,
    ENABLE_WALLET_PROVISIONING: walletProvisioningEnabled,
    ENABLE_CRYPTO_DEPOSITS: cryptoDepositsEnabled,
    ENABLE_CRYPTO_WITHDRAWALS: cryptoWithdrawalsEnabled,
    WEBHOOK_TOLERANCE_SECONDS: webhookToleranceSeconds,
    STRIPE_ONRAMP_SECRET_KEY: env.STRIPE_ONRAMP_SECRET_KEY,
    STRIPE_ONRAMP_STANDARD_PREVIEW: env.VERCEL_ENV === 'preview' && env.VERCEL_TARGET_ENV === 'preview',
    ENABLE_STRIPE_ONRAMP_SANDBOX_SESSIONS: env.ENABLE_STRIPE_ONRAMP_SANDBOX_SESSIONS === 'true',
    // Server-side product reachability targets for the admin overview; unset means not_configured.
    PRODUCT_HEALTH_TARGETS: parseProductHealthTargets(env.NEPTLIUM_PRODUCT_HEALTH_TARGETS),
    allowedOrigins: (
      env.API_ALLOWED_ORIGINS ??
      (environment === 'production'
        ? 'https://app.neptlium.com,https://admin.neptlium.com'
        : 'http://localhost:3000,http://localhost:3002')
    ).split(',').map((v) => v.trim()).filter(Boolean),
    databaseConfigured: Boolean(SUPABASE_URL && serverKey),
    supabaseAuthConfigured: Boolean(SUPABASE_URL && publicKey),
    alchemyConfigured: Boolean(env.ALCHEMY_API_KEY && ALCHEMY_RPC_URL && ALCHEMY_ENVIRONMENT),
    circleConfigured: Boolean(circleCredentialsPresent && CIRCLE_ENVIRONMENT),
    stripeConfigured: Boolean(env.STRIPE_WEBHOOK_SECRET),
  };
}
export type Config = ReturnType<typeof loadConfig>;
