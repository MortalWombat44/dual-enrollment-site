import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { RouteFocus, SkipLink } from '@/components/A11y';
import './globals.css';

export const metadata: Metadata = {
  title: 'Shasta College Dual Enrollment',
  description: 'Dual enrollment steps for Shasta College partner high schools',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SkipLink />
        <main id="main">{children}</main>
        <Suspense fallback={null}><RouteFocus /></Suspense>
      </body>
    </html>
  );
}
