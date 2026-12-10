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
        { href: '/planner', icon: '📊', label: 'Dashboard' },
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
      {sections.map((section) => (
        <div key={section.title}>
          <div className="sidebar-section-title">{section.title}</div>
          {section.links.map((link) => {
            const isActive = link.href === '/planner'
              ? pathname === '/planner'
              : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`sidebar-link ${isActive ? 'active' : ''}`}
              >
                <span className="sidebar-icon" aria-hidden="true">{link.icon}</span>
                <span className="sidebar-link-text">
                  <span className="sidebar-link-label">{link.label}</span>
                  {link.description && (
                    <span className="sidebar-link-description">{link.description}</span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
