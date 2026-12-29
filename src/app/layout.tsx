import type { Metadata } from 'next';
import {
  Instrument_Serif,
  JetBrains_Mono,
  Space_Grotesk,
} from 'next/font/google';
import './globals.css';

const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-serif',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Horizonte de Sucesos — Estudio Relativista de Kerr',
  description:
    'Experiencia interactiva 3D en tiempo real sobre relatividad general, raymarching geodésico de Kerr, disco de acreción Doppler, ergosfera y dilatación temporal gravitacional.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`dark ${instrumentSerif.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#03040A] font-sans text-[#F4F6FB] antialiased selection:bg-[#7CC4FF]/30 selection:text-white overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
