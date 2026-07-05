import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'ModelArena — 多模型工作台',
  description: '同屏对比主流大模型，快速找到最优解',
  icons: {
    icon: [
      { url: '/icons/icon-32.svg', type: 'image/svg+xml' },
    ],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Noto+Sans+SC:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body style={{ height: '100vh' }}>{children}</body>
    </html>
  )
}
