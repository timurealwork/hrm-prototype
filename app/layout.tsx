import type { ReactNode } from 'react';
import { Inter, Roboto_Flex } from 'next/font/google';
import './global.css';
import './hrm-theme.css';

const inter = Inter({ subsets: ['latin'] });
const roboto = Roboto_Flex({ subsets: ['latin', 'cyrillic'], display: 'swap', variable: '--font-lab' });

export const metadata = { title: 'HRM', icons: { icon: '/brand/hrm-logo.png' } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className={inter.className + ' dark'} suppressHydrationWarning>
      <body className={`${roboto.variable} alabuga-lab flex min-h-screen flex-col`}>{children}</body>
    </html>
  );
}
