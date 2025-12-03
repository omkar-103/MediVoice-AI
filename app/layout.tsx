import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'MediVoice AI - Emergency Medical Triage Assistant',
  description:
    'AI-powered voice assistant for instant medical triage. Get immediate guidance on symptom urgency through natural conversation.',
  keywords: [
    'medical triage',
    'AI assistant',
    'voice AI',
    'healthcare',
    'emergency care',
  ],
  authors: [{ name: 'MediVoice AI Team' }],
  openGraph: {
    title: 'MediVoice AI - Your 24/7 Emergency Medical Triage Assistant',
    description:
      'AI-powered voice assistant providing instant medical triage through natural conversation.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}