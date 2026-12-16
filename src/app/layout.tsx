import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'LLM Cost Optimizer',
    template: '%s · LLM Cost Optimizer',
  },
  description:
    'Deterministic LLM API cost analyzer and savings optimizer across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq.',
  applicationName: 'LLM Cost Optimizer',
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
