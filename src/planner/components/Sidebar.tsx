import Link from "next/link";
import { getPlannerSession } from "@/planner/auth";
import SidebarLinks from "./SidebarLinks";
import LogoutButton from "./LogoutButton";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export default async function Sidebar() {
  const session = await getPlannerSession();

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img src="/planner-icon.png" alt="" className="sidebar-logo" />
        <div>
          <span className="sidebar-name">AURA</span>
          <span className="sidebar-tagline">Luxury wedding planner</span>
        </div>
      </div>

      <div className="sidebar-scrollable">
        <SidebarLinks />
      </div>

      {session?.user ? (
        <>
          <div className="sidebar-user">
            <span className="sidebar-avatar">{initials(session.user.name)}</span>
            <div className="sidebar-user-text">
              <p className="sidebar-user-name">{session.user.name}</p>
              <p className="sidebar-user-email">{session.user.email}</p>
            </div>
          </div>
          <LogoutButton />
        </>
      ) : (
        <Link href="/login?next=%2Fplanner" className="btn btn-primary">
          Login
        </Link>
      )}
    </aside>
  );
}
