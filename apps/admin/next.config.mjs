import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

if (process.env.VERCEL_ENV === 'preview' && (
  process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '') !== 'https://ntbaoylcrwkowqqvzkno.supabase.co' ||
  !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')
)) {
  throw new Error('Vercel Preview requires the Dev Supabase browser configuration');
}

// Origins, besides the request's own host, whose server action POSTs pass the
// Next.js Origin check. Only the `next dev` server (PHASE_DEVELOPMENT_SERVER)
// lists the local port-forwarding and GitHub Codespaces proxies. `next build`
// (PHASE_PRODUCTION_BUILD, which also produces Vercel Preview and Production
// deployments) and `next start` (PHASE_PRODUCTION_SERVER) list none and rely on
// the native Origin-to-host comparison. The phase is set by the Next.js command
// itself; NODE_ENV is not used because `next build` keeps an inherited NODE_ENV.
/** @type {(phase: string) => import('next').NextConfig} */
export default function adminNextConfig(phase) {
  return {
    reactStrictMode: true,
    transpilePackages: [
      "@neptlium/lib",
      "@neptlium/ui",
      "@neptlium/types",
      "@neptlium/design-system"
    ],
    experimental: {
      serverActions: {
        allowedOrigins: phase === PHASE_DEVELOPMENT_SERVER ? ["localhost:3002", "*.app.github.dev"] : []
      }
    }
  };
}
