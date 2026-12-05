import type { Metadata } from 'next';
import { Vazirmatn, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

const vazirmatn = Vazirmatn({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-vazirmatn',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'نوت‌بوک زنده | پادکست تعاملی فارسی',
  description:
    'دستیار پژوهشی و استودیوی پادکست دونفره زنده به زبان فارسی با قابلیت ورود لحظه‌ای به گفتگو و هدایت بحث توسط Gemini 4 Live',
  openGraph: {
    title: 'نوت‌بوک زنده | پادکست تعاملی فارسی',
    description:
      'دستیار پژوهشی و استودیوی پادکست دونفره زنده به زبان فارسی با قابلیت ورود لحظه‌ای به گفتگو و هدایت بحث توسط Gemini 4 Live',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'نوت‌بوک زنده | پادکست تعاملی فارسی',
    description:
      'دستیار پژوهشی و استودیوی پادکست دونفره زنده به زبان فارسی با قابلیت ورود لحظه‌ای به گفتگو و هدایت بحث توسط Gemini 4 Live',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`dark ${vazirmatn.variable} ${ibmPlexMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#131314] text-[#E3E3E3] font-sans antialiased selection:bg-[#4C8DF6]/30 selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
