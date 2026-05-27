import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

export const IconPlus = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" {...p}>
    <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
  </svg>
)
export const IconCollapse = (p: P) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" {...p}>
    <path d="M10 4L6 8l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M3 3.5v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
  </svg>
)
export const IconExpand = (p: P) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" {...p}>
    <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M13 3.5v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
  </svg>
)
export const IconChevron = (p: P) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" {...p}>
    <path d="M3 4.5L6 7.5l3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)
export const IconSend = (p: P) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" {...p}>
    <path d="M8 13V3M4 7l4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)
export const IconStop = (p: P) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" {...p}>
    <rect x="3" y="3" width="6" height="6" rx="1" fill="currentColor"/>
  </svg>
)
export const IconRefresh = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" {...p}>
    <path d="M13 7.5A5 5 0 103.6 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
    <path d="M13 3.5V7h-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)
export const IconCopy = (p: P) => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" {...p}>
    <rect x="5" y="5" width="8" height="9" rx="1.6" stroke="currentColor" strokeWidth="1.4"/>
    <path d="M3 11V3.5C3 3 3.4 2.5 4 2.5h7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
  </svg>
)
export const IconMore = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="4" cy="8" r="1" fill="currentColor"/>
    <circle cx="8" cy="8" r="1" fill="currentColor"/>
    <circle cx="12" cy="8" r="1" fill="currentColor"/>
  </svg>
)
export const IconSearch = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="7" cy="7" r="4" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
)
export const IconSettings = (p: P) => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.4"/>
    <path d="M8 1v1.5M8 13.5V15M1 8h1.5M13.5 8H15M3.1 3.1l1 1M11.9 11.9l1 1M11.9 3.1l-1 1M3.1 11.9l1-1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
  </svg>
)
export const IconGlobe = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4"/>
    <path d="M8 1.5C8 1.5 5.5 4 5.5 8s2.5 6.5 2.5 6.5M8 1.5C8 1.5 10.5 4 10.5 8S8 14.5 8 14.5" stroke="currentColor" strokeWidth="1.4"/>
    <path d="M1.5 8h13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
    <path d="M2.5 5h11M2.5 11h11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
  </svg>
)
export const IconKey = (p: P) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" {...p}>
    <circle cx="5.5" cy="5.5" r="3" stroke="currentColor" strokeWidth="1.4"/>
    <circle cx="5.5" cy="5.5" r="1.2" fill="currentColor"/>
    <path d="M8 8l5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
    <path d="M10.5 10.5v2M12.5 12.5v1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
  </svg>
)

export const IconLayout1 = (p: P) => (
  <svg width="18" height="14" viewBox="0 0 18 14" fill="none" {...p}>
    <rect x="1" y="1" width="16" height="12" rx="2" stroke="currentColor" strokeWidth="1.4"/>
  </svg>
)
export const IconLayout2 = (p: P) => (
  <svg width="18" height="14" viewBox="0 0 18 14" fill="none" {...p}>
    <rect x="1"  y="1" width="7" height="12" rx="2" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="10" y="1" width="7" height="12" rx="2" stroke="currentColor" strokeWidth="1.4"/>
  </svg>
)
export const IconLayout4 = (p: P) => (
  <svg width="18" height="14" viewBox="0 0 18 14" fill="none" {...p}>
    <rect x="1"  y="1" width="7" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="10" y="1" width="7" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="1"  y="7.5" width="7" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="10" y="7.5" width="7" height="5.5" rx="1.5" stroke="currentColor" strokeWidth="1.4"/>
  </svg>
)
export const IconLayout6 = (p: P) => (
  <svg width="20" height="14" viewBox="0 0 20 14" fill="none" {...p}>
    <rect x="1"   y="1" width="5" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="7.5" y="1" width="5" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="14"  y="1" width="5" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="1"   y="7.5" width="5" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="7.5" y="7.5" width="5" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.4"/>
    <rect x="14"  y="7.5" width="5" height="5.5" rx="1.2" stroke="currentColor" strokeWidth="1.4"/>
  </svg>
)
