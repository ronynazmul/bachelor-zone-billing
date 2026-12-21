import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Hind_Siliguri } from 'next/font/google';
import './globals.css';
import { AppPreferencesProvider } from '@/components/providers/AppPreferencesProvider';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const hindSiliguri = Hind_Siliguri({
  variable: '--font-bengali',
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'Bachelor Zone Billing | Smart Mess Management & Billing System',
  description:
    'Smart Mess Management & Billing System (বাংলা + English) for Bachelor Students, DIU Students, and Shared Mess Residents in Bangladesh (BDT / ৳).',
  icons: {
    icon: '/branding/logo-main.svg',
    apple: '/branding/logo-main.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#020617',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${geistSans.variable} ${geistMono.variable} ${hindSiliguri.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col text-slate-100 selection:bg-sky-500/30">
        <AppPreferencesProvider>{children}</AppPreferencesProvider>
      </body>
    </html>
  );
}
