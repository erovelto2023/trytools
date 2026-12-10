"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function SidebarLinks() {
  const pathname = usePathname();

  interface SidebarLinkItem {
    href: string;
    icon: string;
    label: string;
    description?: string;
  }

  interface SidebarSection {
    title: string;
    links: SidebarLinkItem[];
  }

  const sections: SidebarSection[] = [
    {
      title: 'Phase 1: Planning & Legal',
      links: [
        { href: '/', icon: '📊', label: 'Dashboard' },
        { href: '/planner/timelines', icon: '🕒', label: 'Timelines' },
        { href: '/planner/budget', icon: '💰', label: 'Budget Tracker' },
        { href: '/planner/vendors', icon: '🤝', label: 'Vendors' },
        { href: '/planner/legal', icon: '⚖️', label: 'Legal Hub' },
      ]
    },
    {
      title: 'Phase 2: Design & Media',
      links: [
        { href: '/planner/moodboard', icon: '🎨', label: 'Vision Board' },
        { href: '/planner/music', icon: '🎵', label: 'Music & Playlists' },
        { href: '/planner/photo-video', icon: '📸', label: 'Photo & Video' },
      ]
    },
    {
      title: 'Phase 3: Events & Catering',
      links: [
        { href: '/planner/food-beverage', icon: '🍽️', label: 'Food & Beverage' },
        { href: '/planner/bridal-shower', icon: '👰', label: 'Bridal Shower' },
        { href: '/planner/bachelor-party', icon: '🍾', label: 'Bachelor & Bachelorette' },
        { href: '/planner/rehearsal-dinner', icon: '🍽️', label: 'Rehearsal Dinner' },
        { href: '/planner/invitations', icon: '✉️', label: 'Invitation Builder' },
      ]
    },
    {
      title: 'Phase 4: Day-Of Logistics',
      links: [
        { href: '/planner/guests', icon: '👥', label: 'Guests' },
        { href: '/planner/floorplans', icon: '📐', label: 'Floor Plans' },
        { href: '/planner/transportation', icon: '🚚', label: 'Transportation' },
      ]
    },
    {
      title: 'Phase 5: Return & Registry',
      links: [
        { href: '/planner/honeymoon', icon: '✈️', label: 'Honeymoon Planner' },
        { href: '/planner/registry', icon: '🎁', label: 'Registry & Gifts' },
      ]
    },
    {
      title: 'Business & Settings',
      links: [
        { href: '/planner/business', icon: '📊', label: 'Invoices', description: 'Billing & Payments' },
        { href: '/planner/leads', icon: '👥', label: 'Leads' },
        { href: '/planner/proposals', icon: '📜', label: 'Proposal Builder' },
        { href: '/planner/settings/company', icon: '⚙️', label: 'Company Settings' },
        { href: '/planner/support', icon: '💬', label: 'Support', description: 'Help & Contact' },
      ]
    }
  ];

  return (
    <nav className="sidebar-nav">
      {sections.map(section => (
        <div key={section.title} style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--text-secondary)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {section.title}
          </div>
          {section.links.map(link => {
            const isActive = link.href === '/' 
              ? pathname === '/' 
              : pathname.startsWith(link.href);
              
            return (
              <Link 
                key={link.href} 
                href={link.href} 
                className={`sidebar-link ${isActive ? 'active' : ''}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.5rem 0.75rem',
                  borderRadius: 'var(--radius-md)',
                  textDecoration: 'none',
                  color: isActive ? 'white' : 'var(--text-primary)',
                  background: isActive ? 'var(--accent-primary)' : 'transparent',
                  transition: 'all 0.2s ease',
                  marginBottom: '0.25rem'
                }}
              >
                <span style={{ fontSize: '1.2rem' }}>{link.icon}</span>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: isActive ? 'bold' : 'normal' }}>{link.label}</div>
                  {link.description && <div style={{ fontSize: '0.7rem', color: isActive ? 'rgba(255,255,255,0.8)' : 'var(--text-secondary)' }}>{link.description}</div>}
                </div>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
