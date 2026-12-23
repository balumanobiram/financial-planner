import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { NavLink, useLocation } from "react-router";

import { cn } from "../../lib/cn";
import { Modal } from "../ui/Modal";
import { ThemeSwitch } from "../ui/ThemeSwitch";
import { MOBILE_TABS, MORE_ITEMS } from "./nav";
import { NavBadge } from "./NavBadge";

const tabClass = (active: boolean) =>
  cn(
    "group flex h-16 w-full cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors",
    "focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-primary",
    active ? "text-ink" : "text-muted",
  );

/** Icon sits in a pill that fills with sky + ink outline when its tab is active. */
const iconPill = (active: boolean) =>
  cn(
    "relative grid h-8 w-12 place-items-center rounded-full border-2 transition-colors",
    active ? "border-outline bg-accent" : "border-transparent group-hover:bg-clay-ice",
  );

/** Phone/tablet (<1024px) bottom tab bar: a floating clay dock above the safe area. */
export function BottomNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const moreActive = MORE_ITEMS.some((item) => pathname.startsWith(item.to));

  return (
    <>
      <nav
        aria-label="Main"
        className="clay fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg rounded-[22px] lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} end={to === "/"} className={({ isActive }) => tabClass(isActive)}>
                {({ isActive }) => (
                  <>
                    <span className={iconPill(isActive)}>
                      <Icon className="size-5" aria-hidden />
                      <NavBadge to={to} className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-[10px]" />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => setMoreOpen(true)} className={tabClass(moreActive)} aria-haspopup="dialog">
              <span className={iconPill(moreActive)}>
                <Ellipsis className="size-5" aria-hidden />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <ul className="space-y-1.5 pb-3">
          {MORE_ITEMS.map(({ to, label, icon: Icon, soon }) => (
            <li key={to}>
              {soon ? (
                <span aria-disabled="true" className="flex h-12 items-center gap-3 rounded-control border-2 border-transparent px-3 font-bold text-muted">
                  <Icon className="size-5" aria-hidden />
                  {label}
                  <span className="ml-auto rounded-full border-2 border-line px-1.5 text-[10px] font-extrabold">soon</span>
                </span>
              ) : (
                <NavLink
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex h-12 items-center gap-3 rounded-control border-2 px-3 font-bold transition-colors",
                      isActive ? "border-outline bg-accent text-ink shadow-clay-xs" : "border-transparent hover:bg-clay-ice",
                    )
                  }
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </NavLink>
              )}
            </li>
          ))}
        </ul>
        <div className="border-t-2 border-dashed border-line pt-4 pb-3">
          <p className="mb-2 text-sm font-bold">Appearance</p>
          <ThemeSwitch />
        </div>
      </Modal>
    </>
  );
}
