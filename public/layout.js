export const metadata = {
  title: 'Atelier — Daily Instrument',
  description: 'A personal life dashboard: calendar, tasks, notes, habits, and focus time.',
  manifest: '/manifest.json',
  applicationName: 'Atelier',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Atelier',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  themeColor: '#0c0a09',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
