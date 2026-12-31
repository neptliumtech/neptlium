import type { IncomingMessage, ServerResponse } from 'node:http';
import { type InjectionResponse } from './app.js';
import { buildThesisApp } from './thesis-app.js';
import { loadConfig } from './config.js';
import { SupabaseRepository } from './supabase-repository.js';
import { SupabaseRateLimiter } from './security.js';
import { executeAdminHttp } from './admin-http.js';

type CanonicalApplication = {
  inject(input: {
    method: string;
    url: string;
    headers: Record<string, string>;
    payload?: string | Buffer;
    clientAddress: string;
  }): Promise<InjectionResponse>;
};

export function createServerlessHandler(application: Promise<CanonicalApplication>) {
  return async function handler(req: IncomingMessage, res: ServerResponse) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      const buffer = Buffer.from(chunk);
      size += buffer.length;
      if (size > 1_048_576) {
        res.writeHead(413, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: { code: 'payload_too_large', message: 'Request body exceeds 1 MiB' } }));
        return;
      }
      chunks.push(buffer);
    }

    const url = req.url ?? '/';
    const headers = Object.fromEntries(
      Object.entries(req.headers).flatMap(([key, value]) => typeof value === 'string' ? [[key, value]] : []),
    );
    const raw = Buffer.concat(chunks);
    const payload = raw.length ? raw.toString('utf8') : undefined;
    const clientAddress = req.socket?.remoteAddress ?? 'serverless';

    if (new URL(url, 'http://localhost').pathname.startsWith('/v1/admin')) {
      const response = await executeAdminHttp(loadConfig(), {
        method: req.method ?? 'GET',
        url,
        headers,
        ...(payload ? { payload } : {}),
        clientAddress,
      });
      res.writeHead(response.statusCode, response.headers);
      res.end(response.body);
      return;
    }

    const app = await application;
    const response = await app.inject({
      method: req.method ?? 'GET',
      url,
      headers,
      ...(new URL(url, 'http://localhost').pathname === '/v1/webhooks/alchemy'
        ? { payload: raw } : payload ? { payload } : {}),
      clientAddress,
    });
    res.writeHead(response.statusCode, response.headers);
    res.end(response.body);
  };
}

async function buildProductionApplication() {
  const config = loadConfig();
  if (!config.SUPABASE_URL || !config.SUPABASE_ANON_KEY || !config.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error('Production serverless runtime requires durable Supabase credentials');
  return buildThesisApp({
    config,
    repository: new SupabaseRepository(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY),
    rateLimiter: new SupabaseRateLimiter(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY),
  });
}

let productionHandler: ReturnType<typeof createServerlessHandler> | undefined;
export async function serverlessHandler(req: IncomingMessage, res: ServerResponse) {
  try {
    productionHandler ??= createServerlessHandler(buildProductionApplication());
    return await productionHandler(req, res);
  } catch (error) {
    productionHandler = undefined;
    const message = error instanceof Error ? error.message : '';
    const category = message.startsWith('Vercel Preview requires') ? 'preview_configuration'
      : message.startsWith('Invalid API configuration:') ? 'invalid_configuration'
      : message === 'Production serverless runtime requires durable Supabase credentials' ? 'missing_storage_configuration'
      : 'runtime_failure';
    const knownConfigurationErrors = new Map([
      ['Vercel Preview requires the Dev Supabase URL', 'preview_database_url'],
      ['Vercel Preview requires Dev Supabase credentials', 'preview_database_credentials'],
      ['Vercel Preview requires explicit Vercel application origins', 'preview_origins'],
      ['Vercel Preview cannot enable live financial providers or execution', 'preview_live_execution'],
      ['Invalid API configuration: Supabase public credential', 'public_credential_format'],
      ['Invalid API configuration: Supabase server credential', 'server_credential_format'],
      ['Production serverless runtime requires durable Supabase credentials', 'missing_storage_configuration'],
    ]);
    const diagnostic = knownConfigurationErrors.get(message) ?? category;
    console.error('Neptlium API request failed', { category, diagnostic });
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: { code: 'service_unavailable', message: 'API temporarily unavailable' } }));
  }
}
