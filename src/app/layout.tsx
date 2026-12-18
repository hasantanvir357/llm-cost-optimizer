import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: {
    default: 'LLM Cost Optimizer',
    template: '%s · LLM Cost Optimizer',
  },
  description:
    'Deterministic LLM API cost analyzer and savings optimizer across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq.',
  applicationName: 'LLM Cost Optimizer',
  openGraph: {
    type: 'website',
    siteName: 'LLM Cost Optimizer',
    title: 'LLM Cost Optimizer',
    description:
      'Deterministic LLM API cost analyzer and savings optimizer across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LLM Cost Optimizer',
    description:
      'Deterministic LLM API cost analyzer and savings optimizer across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
