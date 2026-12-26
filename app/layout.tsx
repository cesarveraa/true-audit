import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import AuthProvider from '@/components/auth/AuthProvider';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', axes: ['wdth'] });

export const metadata: Metadata = {
  title: 'True Audit: modelador de auditorías de sistemas',
  description:
    'Dibuja evidencias, hallazgos y criterios en un diagrama y obtén la matriz de hallazgos y el informe de auditoría.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={`${archivo.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
