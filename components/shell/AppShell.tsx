"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import type { Session } from "next-auth";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, Bell, Boxes, ChevronDown, Headset, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen,
  PenTool, Printer, Settings, Shield, ShoppingCart, Wallet, Warehouse, X,
} from "lucide-react";
import { NAV } from "@/lib/sky/nav";
import { query, mutate } from "@/lib/client/api";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Headset, PenTool, Printer, Warehouse, Wallet, ShoppingCart, Boxes, BarChart3, Shield, Settings,
};

const CRUMB_HREFS = new Set(
  NAV.flatMap((group) => [group.href, ...(group.items || []).map((item) => item.href)].filter(Boolean) as string[]),
);

function crumbs(pathname: string) {
  const parts = pathname.split("/").filter(Boolean);
  const items = [{ href: "/dashboard", label: "Sky Printing" }];
  let href = "";
  for (const part of parts) {
    href += `/${part}`;
    if (href === "/dashboard") continue;
    items.push({ href, label: part.replaceAll("-", " ").replace(/^\w/, (char) => char.toUpperCase()) });
  }
  return items;
}

export default function AppShell({ children, session: serverSession }: { children: React.ReactNode; session: Session }) {
  const pathname = usePathname();
  const { data } = useSession();
  const session = data?.user ? data : serverSession;
  const permissions = session?.user?.permissions || [];
  const isAdmin = session?.user?.role === "Super Admin";
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [notes, setNotes] = useState<{ unread: number; rows: Array<{ id: string; title: string; body: string; href?: string | null; readAt?: string | null }> }>({ unread: 0, rows: [] });
  const [showNotes, setShowNotes] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  const can = (key?: string) => !key || isAdmin || permissions.includes(key);

  useEffect(() => {
    query<typeof notes>("notifications").then(setNotes).catch(() => undefined);
  }, [pathname]);

  const groups = useMemo(() => NAV.filter((group) => {
    if (group.href) return can(group.permission);
    return (group.items || []).some((item) => can(item.permission));
  }), [permissions, isAdmin]);

  useEffect(() => {
    const active = groups.find((group) => (group.items || []).some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)));
    setOpenGroup(active?.label || null);
  }, [pathname, groups]);

  return (
    <div className="h-screen flex bg-paper overflow-hidden">
      <aside className={`no-print fixed lg:static inset-y-0 left-0 z-40 ${collapsed ? "lg:w-20" : "w-72"} bg-white border-r border-line flex flex-col ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} transition-all`}>
        <div className="h-16 px-4 flex items-center justify-between border-b border-line shrink-0">
          <div className={collapsed ? "lg:hidden" : ""}>
            <p className="font-semibold">Sky Printing</p>
            <p className="text-xs text-muted">Management System</p>
          </div>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation"><X className="w-5 h-5" /></button>
        </div>
        <nav className="sky-scroll flex-1 p-3 space-y-1">
          {groups.map((group) => {
            const Icon = ICONS[group.icon] || LayoutDashboard;
            if (group.href) {
              const active = pathname === group.href;
              return (
                <Link key={group.label} href={group.href} onClick={() => setOpen(false)} className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm ${active ? "bg-zinc-100 font-medium" : "hover:bg-zinc-50"}`}>
                  <Icon className="w-4 h-4 shrink-0" /> <span className={collapsed ? "lg:hidden" : ""}>{group.label}</span>
                </Link>
              );
            }
            const items = (group.items || []).filter((item) => can(item.permission));
            const isOpen = openGroup === group.label;
            const groupActive = items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
            return (
              <div key={group.label}>
                <button
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm ${groupActive ? "bg-zinc-50 font-medium" : "hover:bg-zinc-50"}`}
                  onClick={() => setOpenGroup(isOpen ? null : group.label)}
                  aria-expanded={isOpen}
                >
                  <span className="flex items-center gap-2"><Icon className="w-4 h-4 shrink-0" /> <span className={collapsed ? "lg:hidden" : ""}>{group.label}</span></span>
                  <ChevronDown className={`w-4 h-4 transition ${isOpen ? "rotate-180" : ""} ${collapsed ? "lg:hidden" : ""}`} />
                </button>
                {isOpen ? (
                  <div className={`ml-6 mt-1 space-y-1 ${collapsed ? "lg:hidden" : ""}`}>
                    {items.map((item) => {
                      const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                      return (
                        <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={`block px-3 py-1.5 rounded-md text-sm ${active ? "bg-zinc-100 font-medium" : "text-muted hover:bg-zinc-50"}`}>
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>
      </aside>
      {open ? <button className="fixed inset-0 bg-black/30 z-30 lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation overlay" /> : null}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print h-16 bg-white border-b border-line px-4 flex items-center justify-between sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation"><Menu className="w-5 h-5" /></button>
            <button className="hidden lg:inline-flex p-2 rounded-md hover:bg-zinc-50" onClick={() => setCollapsed((value) => !value)} aria-label="Toggle sidebar">
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <nav className="hidden sm:flex items-center gap-1 text-sm text-muted truncate">
              {crumbs(pathname).map((item, index, all) => (
                <span key={item.href} className="flex items-center gap-1">
                  {index > 0 ? <span>/</span> : null}
                  {index === all.length - 1 || !CRUMB_HREFS.has(item.href) ? <span className={index === all.length - 1 ? "text-ink" : ""}>{item.label}</span> : <Link href={item.href} className="hover:text-ink">{item.label}</Link>}
                </span>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <button className="relative p-2 rounded-md hover:bg-zinc-50" onClick={() => { setShowNotes((value) => !value); setShowAccount(false); }} aria-label="Notifications">
                <Bell className="w-5 h-5" />
                {notes.unread ? <span className="absolute top-1 right-1 w-2 h-2 bg-red-600 rounded-full" /> : null}
              </button>
              {showNotes ? (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-line rounded-lg shadow-lg p-3 space-y-2 max-h-96 overflow-auto">
                  {notes.rows.length === 0 ? <p className="text-sm text-muted">No notifications.</p> : notes.rows.map((note) => (
                    <Link key={note.id} href={note.href || "/dashboard"} className="block text-sm border-b border-line pb-2" onClick={() => mutate("notification.read", { id: note.id })}>
                      <p className="font-medium">{note.title}</p>
                      <p className="text-muted">{note.body}</p>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="relative">
              <button className="text-right px-2 py-1 rounded-md hover:bg-zinc-50" onClick={() => { setShowAccount((value) => !value); setShowNotes(false); }}>
                <p className="text-sm font-medium">{session?.user?.name}</p>
                <p className="text-xs text-muted">{session?.user?.role}</p>
              </button>
              {showAccount ? (
                <div className="absolute right-0 mt-2 w-52 bg-white border border-line rounded-lg shadow-lg p-2">
                  <p className="px-2 py-1 text-sm font-medium">{session?.user?.name}</p>
                  <p className="px-2 pb-2 text-xs text-muted">{session?.user?.role}</p>
                  <button className="w-full text-left px-2 py-2 text-sm rounded-md hover:bg-zinc-50" onClick={() => signOut({ callbackUrl: "/login" })}>Sign out</button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <main className="sky-scroll flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
