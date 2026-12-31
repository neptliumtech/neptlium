import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { AlchemyInboxConsumer } from './alchemy-inbox-consumer.js';

/** One authorized batch only. Never invoked by a webhook, scheduler or build. */
export async function recoverAlchemyBatch(
  env: NodeJS.ProcessEnv,
  limit = 10,
  request: typeof fetch = fetch,
) {
  const config = loadConfig(env);
  if (
    config.NODE_ENV !== 'production' ||
    (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') ||
    config.ALCHEMY_ENVIRONMENT !== 'production' ||
    !config.ALCHEMY_RPC_URL ||
    !config.ALCHEMY_WEBHOOK_ID ||
    !/^wh_[A-Za-z0-9_-]{1,128}$/.test(config.ALCHEMY_WEBHOOK_ID) ||
    !config.SUPABASE_URL ||
    !config.SUPABASE_SERVICE_ROLE_KEY?.trim()
  ) {
    throw new Error('Invalid live Alchemy recovery configuration');
  }
  return new AlchemyInboxConsumer(
    {
      rail: 'LIVE',
      rpcUrl: config.ALCHEMY_RPC_URL,
      webhookId: config.ALCHEMY_WEBHOOK_ID,
      supabaseUrl: config.SUPABASE_URL,
      serviceRoleKey: config.SUPABASE_SERVICE_ROLE_KEY,
    },
    request,
  ).recover(limit);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 3 || !/^(?:[1-9]\d?|100)$/.test(process.argv[2] ?? ''))
      throw new Error('Batch size required');
    const summary = await recoverAlchemyBatch(process.env, Number(process.argv[2]));
    process.stdout.write(JSON.stringify(summary) + '\n');
    if (summary.failed || summary.deferred) process.exitCode = 1;
  } catch {
    process.stderr.write(
      'Alchemy recovery incomplete. Check configuration and fenced inbox state.\n',
    );
    process.exitCode = 1;
  }
}
