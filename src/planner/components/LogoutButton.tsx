"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Sign out of the TryTools account and leave the planner. */
export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The cookie is still cleared on the next request.
    }
    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      className="btn btn-secondary"
      style={{ width: "100%", fontSize: "0.8rem" }}
    >
      {busy ? "Signing out…" : "Logout"}
    </button>
  );
}
