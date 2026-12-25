"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The planner runs full screen inside this app, so the site header and footer
 * step aside on /planner routes.
 */
export default function SiteChrome({
  header,
  footer,
  banner,
  children,
}: {
  header: ReactNode;
  footer: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();

  if (pathname?.startsWith("/planner")) {
    return (
      <>
        {children}
        {banner}
      </>
    );
  }

  if (
    pathname?.startsWith("/share") ||
    pathname?.startsWith("/rsvp") ||
    pathname?.startsWith("/blockwise") ||
    pathname?.startsWith("/clipwright")
  ) {
    return <>{children}</>;
  }

  return (
    <>
      {header}
      <main className="flex-1">{children}</main>
      {banner}
      {footer}
    </>
  );
}
