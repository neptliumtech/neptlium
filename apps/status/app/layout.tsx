import type { Metadata } from 'next';
import './global.css';

export const metadata: Metadata = {
  icons: { icon: { url: process.env.NEXT_PUBLIC_NEPTLIUM_IDENTITY === "sovereign-flow-candidate" ? "/sovereign-flow-icon.svg" : "/icon.svg", type: "image/svg+xml" } },
  title: 'Neptlium Status',
  description: 'Public Neptlium service health and incident information.',
};

export default function RootLayout({ children }: { readonly children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
