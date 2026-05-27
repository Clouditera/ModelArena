import React from 'react'

const s = (size = 16) => ({ width: size, height: size, flexShrink: 0 as const })

export function IconSend({ size = 16 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 8L2 2l3 6-3 6 12-6z" />
    </svg>
  )
}

export function IconStop({ size = 16 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="currentColor">
      <rect x="4" y="4" width="8" height="8" rx="1.5" />
    </svg>
  )
}

export function IconRefresh({ size = 16 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.5 2.5A7 7 0 1 0 14 8" />
      <path d="M14 2.5V6h-3.5" />
    </svg>
  )
}

export function IconCopy({ size = 14 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="6" width="8" height="8" rx="2" />
      <path d="M10 6V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h2" />
    </svg>
  )
}

export function IconChevron({ size = 14 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6l4 4 4-4" />
    </svg>
  )
}

export function IconSettings({ size = 16 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.05 3.05l1.06 1.06M11.89 11.89l1.06 1.06M11.89 4.11l1.06-1.06M3.05 12.95l1.06-1.06" />
    </svg>
  )
}

export function IconPlus({ size = 16 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M8 3v10M3 8h10" />
    </svg>
  )
}

export function IconExpand({ size = 16 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4H4v2M4 4l3 3M10 12h2v-2M12 12l-3-3" />
    </svg>
  )
}

export function IconGlobe({ size = 14 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 1.5C8 1.5 5.5 4 5.5 8s2.5 6.5 2.5 6.5M8 1.5C8 1.5 10.5 4 10.5 8S8 14.5 8 14.5" />
      <path d="M1.5 8h13M2.5 5h11M2.5 11h11" />
    </svg>
  )
}

export function IconKey({ size = 14 }: { size?: number }) {
  return (
    <svg {...s(size)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="5.5" cy="5.5" r="3" />
      <circle cx="5.5" cy="5.5" r="1.2" fill="currentColor" stroke="none" />
      <path d="M8 8l5 5" />
      <path d="M10.5 10.5v2M12.5 12.5v1.5" />
    </svg>
  )
}

export function IconLayout({ cols, size = 14 }: { cols: number; size?: number }) {
  const gap = 1.5
  const w = (14 - gap * (cols - 1)) / cols
  return (
    <svg {...s(size)} viewBox="0 0 14 14" fill="currentColor">
      {Array.from({ length: cols }).map((_, i) => (
        <rect key={i} x={i * (w + gap)} y={0} width={w} height={14} rx={1} />
      ))}
    </svg>
  )
}
