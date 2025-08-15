import './globals.css'
import type { Metadata } from 'next'
import { Inter, Lora } from 'next/font/google'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const lora = Lora({ subsets: ['latin'], variable: '--font-lora' })

export const metadata: Metadata = {
  title: 'SeniorSite IQ — APFM',
  description: 'Conversational access to APFM demand intelligence (demo with mock Postgres).'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${lora.variable}`}>
      <body className="font-[var(--font-inter)]">{children}</body>
    </html>
  )
}
