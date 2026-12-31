import { appIdentity } from '@/lib/brand-identity';
import React from 'react';
import type { Metadata, Viewport } from 'next';
import { ThemeProvider, themeBootScript } from '@neptlium/ui';
import { assertProductionRuntimeConfig } from '@/lib/runtime-config';
import '@neptlium/ui/styles/nts.css';
import './global.css';
import './dashboard-v2.css';
import './investment-dashboard.css';
import './authenticated-product.css';
import './authenticated-records.css';
import './authenticated-mobile.css';

assertProductionRuntimeConfig();

export const metadata: Metadata = {
  title: 'Neptlium',
  description:
    'Personal and business financial workspaces in one governed environment.',
  icons: { icon: appIdentity === 'sovereign-flow-candidate' ? '/sovereign-flow-icon.svg' : '/icon.svg', apple: appIdentity === 'sovereign-flow-candidate' ? '/sovereign-flow-icon.svg' : '/icon.svg' },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#101214' },
  ],
};

export default function RootLayout({
  children,
}: {
  readonly children: React.ReactNode;
}): React.ReactElement {
  return (
    <html lang="en" data-neptlium-surface="wealth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="antialiased"><ThemeProvider>{children}</ThemeProvider></body>
    </html>
  );
}
