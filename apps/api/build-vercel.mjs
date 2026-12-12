import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
rmSync(join(root, 'dist'), { recursive: true, force: true });
rmSync(join(root, 'tsconfig.build.tsbuildinfo'), { force: true });
execFileSync('pnpm', ['exec', 'tsc', '-p', 'tsconfig.build.json'], { cwd: root, stdio: 'inherit' });

const requiredRuntimeModules = [
  'serverless.js',
  'app.js',
  'circle.js',
  'providers.js',
  'repositories.js',
  'supabase-repository.js',
  'admin-http.js',
  'admin-routes.js',
  'admin-repository.js',
  'financial-repository.js',
  'financial-routes.js',
  'financial-operations.js',
  'alchemy-observation.js',
  'alchemy-recovery-serverless.js',
  'stripe-thin-ingress.js',
  'membership-catalog.js',
  'funding-domain.js',
  'allocation-domain.js',
  'allocation-repository.js',
  'allocation-routes.js',
  'asset-registry.js',
  'stripe-webhook.js',
  'stripe-serverless.js',
  'stripe-subscription.js',
  'webhook-completion.js',
  'security.js',
  'reconciliation.js',
];
if (requiredRuntimeModules.some((module) => !existsSync(join(root, 'dist', module)))) {
  throw new Error('Neptlium API production build did not emit required runtime modules');
}
console.log('Neptlium API runtime bundle emitted successfully.');
