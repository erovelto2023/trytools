"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";

export default function SidebarLinks() {
  const pathname = usePathname();

  interface SidebarLinkItem {
    href: string;
    icon: IconName;
    label: string;
    description?: string;
  }

  interface SidebarSection {
    title: string;
    links: SidebarLinkItem[];
  }

  const sections: SidebarSection[] = [
    {
      title: 'Free Wedding Tools',
      links: [
        { href: '/wedding', icon: 'invitation', label: 'Wedding Hub', description: 'Cards, signs, budget tools' },
      ]
    },
    {
      title: 'Phase 1: Planning & Legal',
      links: [
        { href: '/planner', icon: 'dashboard', label: 'Dashboard' },
        { href: '/planner/timelines', icon: 'timeline', label: 'Timelines' },
        { href: '/planner/budget', icon: 'wallet', label: 'Budget Tracker' },
        { href: '/planner/vendors', icon: 'vendors', label: 'Vendors' },
        { href: '/planner/legal', icon: 'legal', label: 'Legal Hub' },
      ]
    },
    {
      title: 'Phase 2: Design & Media',
      links: [
        { href: '/planner/moodboard', icon: 'palette', label: 'Vision Board' },
        { href: '/planner/music', icon: 'music', label: 'Music & Playlists' },
        { href: '/planner/photo-video', icon: 'camera', label: 'Photo & Video' },
      ]
    },
    {
      title: 'Phase 3: Events & Catering',
      links: [
        { href: '/planner/food-beverage', icon: 'utensils', label: 'Food & Beverage' },
        { href: '/planner/bridal-shower', icon: 'sparkles', label: 'Bridal Shower' },
        { href: '/planner/bachelor-party', icon: 'glass', label: 'Bachelor & Bachelorette' },
        { href: '/planner/rehearsal-dinner', icon: 'utensils', label: 'Rehearsal Dinner' },
        { href: '/planner/invitations', icon: 'invitation', label: 'Invitation Builder' },
      ]
    },
    {
      title: 'Phase 4: Day-Of Logistics',
      links: [
        { href: '/planner/guests', icon: 'guests', label: 'Guests' },
        { href: '/planner/floorplans', icon: 'floorplan', label: 'Floor Plans' },
        { href: '/planner/transportation', icon: 'van', label: 'Transportation' },
        { href: '/planner/run-sheet', icon: 'runsheet', label: 'Day-Of Run Sheet' },
      ]
    },
    {
      title: 'Phase 5: Return & Registry',
      links: [
        { href: '/planner/honeymoon', icon: 'plane', label: 'Honeymoon Planner' },
        { href: '/planner/registry', icon: 'gift', label: 'Registry & Gifts' },
      ]
    },
    {
      title: 'Business & Settings',
      links: [
        { href: '/planner/business', icon: 'receipt', label: 'Invoices', description: 'Billing & Payments' },
        { href: '/planner/leads', icon: 'leads', label: 'Leads' },
        { href: '/planner/proposals', icon: 'proposal', label: 'Proposal Builder' },
        { href: '/planner/settings/company', icon: 'settings', label: 'Company Settings' },
        { href: '/planner/support', icon: 'support', label: 'Support', description: 'Help & Contact' },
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
                <span className="sidebar-icon" aria-hidden="true">
                  <Icon name={link.icon} size={17} />
                </span>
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
