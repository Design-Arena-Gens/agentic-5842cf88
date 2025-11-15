export const metadata = {
  title: 'Jarvis Assistant',
  description: 'Voice assistant for your phone via web',
  manifest: '/manifest.json',
  themeColor: '#0f172a'
};

import './globals.css';

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
