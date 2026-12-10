import type { ReactNode } from 'react';

export type IconName =
  | 'dashboard'
  | 'timeline'
  | 'wallet'
  | 'vendors'
  | 'legal'
  | 'palette'
  | 'music'
  | 'camera'
  | 'utensils'
  | 'sparkles'
  | 'glass'
  | 'invitation'
  | 'guests'
  | 'floorplan'
  | 'van'
  | 'plane'
  | 'gift'
  | 'receipt'
  | 'leads'
  | 'proposal'
  | 'settings'
  | 'support'
  | 'runsheet';

const icons: Record<IconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </>
  ),
  timeline: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
      <path d="M16 14.5h2" />
    </>
  ),
  vendors: (
    <>
      <path d="M4 10v9h16v-9" />
      <path d="M3 10l2-5h14l2 5a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0z" />
      <path d="M9.5 19v-4h5v4" />
    </>
  ),
  legal: (
    <>
      <path d="M12 4v16" />
      <path d="M6 6h12" />
      <path d="M6 6l-3 7h6z" />
      <path d="M18 6l-3 7h6z" />
      <path d="M9 20h6" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3a9 9 0 100 18h1.4a1.9 1.9 0 001.6-3 1.9 1.9 0 011.6-3h1.3A3.2 3.2 0 0021 11.6 9 9 0 0012 3z" />
      <circle cx="8" cy="10" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="7.8" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="10" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V6l10-2v12" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="16.5" cy="16" r="2.5" />
    </>
  ),
  camera: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2.5" />
      <circle cx="12" cy="13.5" r="3.5" />
      <path d="M8 7l1.5-2h5L16 7" />
    </>
  ),
  utensils: (
    <>
      <path d="M6 3v7a2 2 0 104 0V3" />
      <path d="M8 10v11" />
      <path d="M17 3c-1.8 2-2.6 4.4-2.6 6.6 0 1.5 1 2.4 2.6 2.4V21" />
    </>
  ),
  sparkles: (
    <>
      <path d="M12 3l1.8 4.9L19 9.6l-5.2 1.8L12 16.3l-1.8-4.9L5 9.6l5.2-1.7z" />
      <path d="M18 15l.8 2.1 2.2.9-2.2.8L18 21l-.8-2.2-2.2-.8 2.2-.9z" />
    </>
  ),
  glass: (
    <>
      <path d="M8 3h8l-1 7a3 3 0 01-6 0z" />
      <path d="M12 13v7" />
      <path d="M9 20.5h6" />
    </>
  ),
  invitation: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3.6 6.8L12 13l8.4-6.2" />
    </>
  ),
  guests: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 20a5.5 5.5 0 0111 0" />
      <path d="M16 5.4a3 3 0 010 5.7" />
      <path d="M17.5 20a5.5 5.5 0 00-1.7-4" />
    </>
  ),
  floorplan: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9.5h18" />
      <path d="M9.5 21V9.5" />
    </>
  ),
  van: (
    <>
      <path d="M3 16.5V8a1 1 0 011-1h9v9.5" />
      <path d="M13 8h3.3l3.2 3.8v4.7" />
      <circle cx="7" cy="18" r="2" />
      <circle cx="17.5" cy="18" r="2" />
    </>
  ),
  plane: (
    <>
      <path d="M10.4 13.6L3.2 11.4l1.8-1.8 5.3.7 4.2-4.2a2 2 0 112.8 2.8l-4.2 4.2.7 5.3-1.8 1.8-2.2-7.2-3.4 3.4V21l-2-2v-3.2z" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1.2" />
      <path d="M5 12v8.5h14V12" />
      <path d="M12 8v12.5" />
      <path d="M12 8C12 5.2 10.3 3.5 8.4 3.5A2.4 2.4 0 006 6c0 1.4 1.2 2 2.4 2H12z" />
      <path d="M12 8c0-2.8 1.7-4.5 3.6-4.5A2.4 2.4 0 0118 6c0 1.4-1.2 2-2.4 2H12z" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6" />
      <path d="M9 12h6" />
    </>
  ),
  leads: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  proposal: (
    <>
      <path d="M14 3H7a1 1 0 00-1 1v16a1 1 0 001 1h10a1 1 0 001-1V7z" />
      <path d="M14 3v4h4" />
      <path d="M9 14l2 2 4-4" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
      <circle cx="9" cy="7" r="2" />
      <circle cx="15" cy="12" r="2" />
      <circle cx="7.5" cy="17" r="2" />
    </>
  ),
  support: (
    <>
      <path d="M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v9a1.5 1.5 0 01-1.5 1.5H9l-5 4z" />
      <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="12" cy="10" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  runsheet: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4" />
      <path d="M16 3v4" />
      <path d="M3 10h18" />
      <path d="M9 15l2 2 4-4" />
    </>
  )
};

export function Icon({
  name,
  size = 20,
  className
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {icons[name]}
    </svg>
  );
}
