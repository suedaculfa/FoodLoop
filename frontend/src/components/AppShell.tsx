import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "../context/AuthContext";
import type { UserProfile } from "../types/api";
import "./AppShell.css";

const navigation: Record<UserProfile["role"], { label: string; icon: string; id: string }[]> = {
  DONOR: [
    { label: "My Listings", icon: "inventory_2", id: "my-listings" },
    { label: "New Listing", icon: "add_circle", id: "new-listing" },
    { label: "Incoming Reservations", icon: "event_available", id: "incoming-reservations" },
    { label: "No-Show Disputes", icon: "forum", id: "donor-disputes" },
  ],
  RECIPIENT: [
    { label: "Available Listings", icon: "volunteer_activism", id: "available-listings" },
    { label: "My Reservations", icon: "event_available", id: "my-reservations" },
    { label: "Disputes & Penalties", icon: "forum", id: "recipient-disputes" },
  ],
  ADMIN: [
    { label: "Organizations", icon: "corporate_fare", id: "organizations" },
    { label: "Users & Blocks", icon: "group", id: "user-moderation" },
    { label: "Lifecycle Sweep", icon: "sync", id: "lifecycle-sweep" },
  ],
};

function Navigation({ role, onNavigate }: { role: UserProfile["role"]; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation">
      {navigation[role].map((item) => (
        <a key={item.id} href={`#${item.id}`} onClick={onNavigate}>
          <span className="material-symbols-outlined" aria-hidden="true">{item.icon}</span>
          {item.label}
        </a>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) dialog.close();
  }, [drawerOpen]);

  if (!user) return null;

  const signOut = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Sign out failed:", error);
    }
  };

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="app-shell">
      <a className="shell-skip" href="#main-content">Skip to content</a>
      <aside className="shell-sidebar">
        <a className="shell-brand" href="/">FoodLoop</a>
        <Navigation role={user.role} />
      </aside>
      <div className="shell-workspace">
        <header className="shell-header">
          <button ref={menuButton} className="shell-menu-button" type="button" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-haspopup="dialog">
            <span className="material-symbols-outlined" aria-hidden="true">menu</span>
          </button>
          <div className="shell-organization">{user.organization_name || "FoodLoop"}</div>
          <span className="shell-role">{user.role}</span>
          <details className="shell-user">
            <summary>{user.full_name}</summary>
            <div className="shell-user-menu"><button type="button" onClick={signOut}>Sign Out</button></div>
          </details>
        </header>
        <main id="main-content" tabIndex={-1}>{children}</main>
      </div>
      <dialog
        ref={drawer}
        className="shell-drawer"
        aria-label="Navigation"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            closeDrawer();
          }
        }}
        onClose={() => { setDrawerOpen(false); menuButton.current?.focus(); }}
      >
        <div className="shell-drawer-header">
          <span className="shell-brand">FoodLoop</span>
          <button type="button" onClick={closeDrawer} aria-label="Close navigation">
            <span className="material-symbols-outlined" aria-hidden="true">close</span>
          </button>
        </div>
        <Navigation role={user.role} onNavigate={closeDrawer} />
      </dialog>
    </div>
  );
}
