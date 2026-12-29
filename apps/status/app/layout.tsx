import '@neptlium/ui/styles/nts.css';
import type { Metadata } from 'next';
import './global.css';

export const metadata: Metadata = {
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" } },
  title: 'Neptlium Status',
  description: 'Public Neptlium service health and incident information.',
};

export default function RootLayout({ children }: { readonly children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
