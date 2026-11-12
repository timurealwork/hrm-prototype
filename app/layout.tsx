import type { ReactNode } from 'react';
import { Inter, Roboto_Flex } from 'next/font/google';
import { FigmaCapture } from '@/components/figma-capture';
import './global.css';
import './hrm-theme.css';

const inter = Inter({ subsets: ['latin'] });
const roboto = Roboto_Flex({ subsets: ['latin', 'cyrillic'], display: 'swap', variable: '--font-lab' });

export const metadata = { title: 'HRM', icons: { icon: '/brand/hrm-logo.png' } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru" className={inter.className + ' dark'} suppressHydrationWarning data-figma-capture-selector="body" data-figma-capture-delay="250">
      <body className={`${roboto.variable} alabuga-lab flex min-h-screen flex-col`}>
        {children}
        {process.env.NODE_ENV === 'development' && <FigmaCapture />}
      </body>
    </html>
  );
}
