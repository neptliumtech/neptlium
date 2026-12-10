if (process.env.VERCEL_ENV === 'preview' && (
  process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, '') !== 'https://ntbaoylcrwkowqqvzkno.supabase.co' ||
  !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')
)) {
  throw new Error('Vercel Preview requires the Dev Supabase browser configuration');
}

// Server actions accept same-origin requests only. Development proxies (local
// port forwarding and GitHub Codespaces) are trusted in `next dev` alone; a
// production build never lists another origin, including the customer app.
const developmentServerActionOrigins =
  process.env.NODE_ENV === "development" ? ["localhost:3002", "*.app.github.dev"] : [];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    "@neptlium/lib",
    "@neptlium/ui",
    "@neptlium/types",
    "@neptlium/design-system"
  ],
  experimental: {
    serverActions: {
      allowedOrigins: developmentServerActionOrigins
    }
  }
};

export default nextConfig;
