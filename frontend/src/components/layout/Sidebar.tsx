import { PanelLeftClose, PanelLeftOpen, Wallet } from "lucide-react";
import { Link, NavLink } from "react-router";

import { useMe } from "../../api/auth";
import { APP_NAME } from "../../config";
import { cn } from "../../lib/cn";
import { NAV_ITEMS, type NavItem } from "./nav";
import { NavBadge } from "./NavBadge";

type SidebarProps = { collapsed: boolean; onToggle: () => void };

/** Desktop-only (≥1024px) navigation: a floating white clay panel inset from the window edge. */
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { data: me, isError } = useMe();
  const username = me?.username ?? (isError ? "Account" : "…");

  return (
    <aside
      className={cn(
        "clay fixed inset-y-4 left-4 z-30 hidden flex-col overflow-hidden transition-[width] duration-200 lg:flex",
        collapsed ? "w-20" : "w-60",
      )}
    >
      <div className={cn("flex shrink-0 items-center gap-2 pt-4 pb-3", collapsed ? "flex-col px-2" : "justify-between pr-3 pl-4")}>
        <Link to="/" className="flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-3 focus-visible:outline-primary">
          <span className="clay-tile grid size-10 shrink-0 place-items-center bg-clay-sky text-ink shadow-clay-xs">
            <Wallet className="size-5" aria-hidden />
          </span>
          {!collapsed && <span className="truncate font-display text-xl font-semibold">{APP_NAME}</span>}
        </Link>
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="grid size-9 cursor-pointer place-items-center rounded-xl border-2 border-transparent text-muted transition-colors hover:border-outline hover:bg-clay-ice hover:text-ink"
        >
          {collapsed ? <PanelLeftOpen className="size-5" aria-hidden /> : <PanelLeftClose className="size-5" aria-hidden />}
        </button>
      </div>

      <nav aria-label="Main" className="mt-2 flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
        {NAV_ITEMS.map((item) => (
          <SidebarLink key={item.to} item={item} collapsed={collapsed} />
        ))}
      </nav>

      <div className="border-t-2 border-dashed border-line p-3">
        <Link
          to="/settings"
          title={collapsed ? username : undefined}
          className={cn(
            "flex min-w-0 items-center gap-3 rounded-control border-2 border-outline bg-clay-ice py-2 transition-colors hover:bg-accent",
            collapsed ? "justify-center px-0" : "px-2.5",
          )}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-outline bg-primary font-display text-sm font-semibold text-white uppercase">
            {username.charAt(0)}
          </span>
          {!collapsed && <span className="truncate text-sm font-bold">{username}</span>}
        </Link>
      </div>
    </aside>
  );
}

function SidebarLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { icon: Icon, label } = item;
  const base = cn(
    "flex h-11 items-center gap-3 rounded-control border-2 text-sm font-bold",
    collapsed ? "justify-center" : "px-3",
  );

  if (item.soon) {
    return (
      <span aria-disabled="true" title={`${label} — coming soon`} className={cn(base, "cursor-not-allowed border-transparent text-muted/60")}>
        <Icon className="size-5 shrink-0" aria-hidden />
        {!collapsed && (
          <>
            {label}
            <span className="ml-auto rounded-full border-2 border-line px-1.5 text-[10px] font-extrabold">soon</span>
          </>
        )}
      </span>
    );
  }

  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          base,
          "transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-3 focus-visible:outline-primary",
          isActive
            ? "border-outline bg-accent text-ink shadow-clay-xs"
            : "border-transparent text-muted hover:bg-clay-ice hover:text-ink",
        )
      }
    >
      <span className="relative">
        <Icon className="size-5 shrink-0" aria-hidden />
        {collapsed && <NavBadge to={item.to} className="absolute -top-2 -right-2.5 h-4 min-w-4 px-1 text-[10px]" />}
      </span>
      {!collapsed && (
        <>
          {label}
          <NavBadge to={item.to} className="ml-auto" />
        </>
      )}
    </NavLink>
  );
}
