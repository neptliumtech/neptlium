import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { AlchemyInboxConsumer } from './alchemy-inbox-consumer.js';
import { loadConfig } from './config.js';

const digest = (value: string) => createHash('sha256').update(value).digest();

export async function executeAlchemyRecovery(
  method: string,
  authorization: string | undefined,
  env: NodeJS.ProcessEnv = process.env,
  recover = (config: ConstructorParameters<typeof AlchemyInboxConsumer>[0]) =>
    new AlchemyInboxConsumer(config).recover(1),
) {
  if (method !== 'GET') return { status: 405, body: { status: 'method_not_allowed' } };
  const secret = env.CRON_SECRET;
  if (
    !secret ||
    secret.length < 32 ||
    !authorization ||
    !timingSafeEqual(digest(authorization), digest('Bearer ' + secret))
  )
    return { status: 401, body: { status: 'unauthorized' } };
  if (env.ENABLE_ALCHEMY_OBSERVATION_RECOVERY !== 'true')
    return { status: 200, body: { status: 'disabled' } };
  try {
    const config = loadConfig(env);
    // No Preview, testnet or execution flags can switch this live-only evidence worker on.
    if (
      env.VERCEL_ENV !== 'production' ||
      config.NODE_ENV !== 'production' ||
      config.ALCHEMY_ENVIRONMENT !== 'production' ||
      !config.ALCHEMY_RPC_URL ||
      !config.ALCHEMY_WEBHOOK_ID ||
      !config.ALCHEMY_WEBHOOK_SIGNING_KEY ||
      !config.SUPABASE_URL ||
      !config.SUPABASE_SERVICE_ROLE_KEY
    )
      return { status: 503, body: { status: 'configuration_unavailable' } };
    const result = await recover({
      rpcUrl: config.ALCHEMY_RPC_URL,
      webhookId: config.ALCHEMY_WEBHOOK_ID,
      supabaseUrl: config.SUPABASE_URL,
      serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY,
    });
    return {
      status: result.failed ? 503 : 200,
      body: { status: result.failed ? 'recovery_failed' : 'completed', ...result },
    };
  } catch {
    return { status: 503, body: { status: 'recovery_unavailable' } };
  }
}

export async function alchemyRecoveryServerlessHandler(req: IncomingMessage, res: ServerResponse) {
  const result = await executeAlchemyRecovery(req.method ?? '', req.headers.authorization);
  res.writeHead(result.status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(JSON.stringify(result.body));
}
