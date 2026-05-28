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
    <svg {...s(size)} viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M7.00004 7.12602V1.50002C6.99991 1.43428 7.01275 1.36915 7.03782 1.30837C7.06289 1.2476 7.09969 1.19236 7.14614 1.14582C7.19258 1.09929 7.24774 1.06237 7.30847 1.03718C7.3692 1.01199 7.4343 0.999023 7.50005 0.999023L10.5 1.00002C10.6327 1.00002 10.7598 1.0527 10.8536 1.14647C10.9474 1.24024 11 1.36742 11 1.50002C11 1.63263 10.9474 1.75981 10.8536 1.85358C10.7598 1.94735 10.6327 2.00002 10.5 2.00002H8.00004V4.00002H10.5C10.6327 4.00002 10.7598 4.0527 10.8536 4.14647C10.9474 4.24024 11 4.36742 11 4.50002C11 4.63263 10.9474 4.75981 10.8536 4.85358C10.7598 4.94735 10.6327 5.00002 10.5 5.00002H8.00004V7.00002C9.0172 7.00103 9.99578 7.38949 10.7367 8.08639C11.4776 8.78329 11.9252 9.73628 11.9884 10.7515C12.0516 11.7667 11.7257 12.7678 11.0769 13.5512C10.4282 14.3346 9.50533 14.8415 8.49615 14.9686C7.48697 15.0958 6.46725 14.8337 5.64445 14.2357C4.82165 13.6377 4.25756 12.7487 4.06696 11.7496C3.87636 10.7504 4.07355 9.7162 4.61843 8.85729C5.1633 7.99838 6.01493 7.37931 7.00004 7.12602ZM8.00004 14C8.39401 14 8.78412 13.9224 9.1481 13.7717C9.51207 13.6209 9.84279 13.3999 10.1214 13.1213C10.3999 12.8428 10.6209 12.5121 10.7717 12.1481C10.9224 11.7841 11 11.394 11 11C11 10.6061 10.9224 10.216 10.7717 9.85197C10.6209 9.488 10.3999 9.15728 10.1214 8.8787C9.84279 8.60013 9.51207 8.37915 9.1481 8.22839C8.78412 8.07762 8.39401 8.00002 8.00004 8.00002C7.2044 8.00002 6.44133 8.31609 5.87872 8.8787C5.31612 9.44131 5.00004 10.2044 5.00004 11C5.00004 11.7957 5.31612 12.5587 5.87872 13.1213C6.44133 13.684 7.2044 14 8.00004 14Z" />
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
