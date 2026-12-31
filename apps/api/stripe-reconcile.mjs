import { pathToFileURL } from 'node:url';
import { inspectStripeSubscription } from './dist/stripe-subscription-reconciliation.js';

// After building apps/api, run node stripe-reconcile.mjs --test or --live inside
// an authorized operator environment. Supply STRIPE_RECONCILIATION_ROW_ID and
// STRIPE_RECONCILIATION_KEY (restricted subscription read access) via environment.
// Exit 0 = status match, 2 = review required, 1 = no reliable comparison.
export async function runStripeReconciliation(args, env, request = fetch) {
  try {
    const mode = args[0];
    if (args.length !== 1 || (mode !== '--test' && mode !== '--live')) throw new Error();
    const environment = mode.slice(2);
    const stripeKey = env.STRIPE_RECONCILIATION_KEY;
    if (
      env.STRIPE_WEBHOOK_ENVIRONMENT !== environment ||
      !stripeKey?.startsWith('rk_' + environment + '_') ||
      (env.VERCEL_ENV && env.VERCEL_ENV !== (environment === 'live' ? 'production' : 'development'))
    )
      throw new Error();
    const result = await inspectStripeSubscription(
      {
        environment,
        stripeKey,
        supabaseUrl: env.SUPABASE_URL,
        serviceKey: env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY,
        request,
      },
      env.STRIPE_RECONCILIATION_ROW_ID,
    );
    return {
      exitCode: result.comparison === 'matched' ? 0 : 2,
      output: {
        environment,
        comparison: result.comparison,
        recordedStatus: result.recordedStatus,
        providerStatus: result.providerStatus,
        canonicalMutation: false,
      },
    };
  } catch {
    return { exitCode: 1, output: { comparison: 'unavailable', canonicalMutation: false } };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runStripeReconciliation(process.argv.slice(2), process.env);
  process.stdout.write(JSON.stringify(result.output) + '\n');
  process.exitCode = result.exitCode;
}
