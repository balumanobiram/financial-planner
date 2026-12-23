import { LogOut, Palette } from "lucide-react";
import { Link } from "react-router";

import { useMe } from "../api/auth";
import { useLogout } from "../api/useLogout";
import { Page } from "../components/layout/Page";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Skeleton } from "../components/ui/Skeleton";
import { ThemeSwitch } from "../components/ui/ThemeSwitch";
import { CategoriesCard } from "../features/categories/CategoriesCard";

const MANUAL_EXAMPLES = [
  "PLN 120 via 4356 at Chai Point cat Food",
  "PLN 480 via Ace at Dominos split Kums, Arjun",
  "PLN 300 via Salary at Swiggy split Kums 200",
  "PLN 250 got via 4356 from Dad",
];

export function SettingsPage() {
  const { data: me, isPending } = useMe();
  const logout = useLogout();

  return (
    <Page title="Settings">
      <div className="grid gap-5 lg:max-w-2xl">
        <Card>
          <h2 className="text-lg font-semibold">Account</h2>
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm text-muted">Signed in as</p>
              {isPending ? <Skeleton className="mt-1 h-5 w-28" /> : <p className="truncate font-semibold">{me?.username}</p>}
            </div>
            <Button variant="secondary" onClick={logout} icon={<LogOut className="size-4" aria-hidden />}>
              Log out
            </Button>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Appearance</h2>
          <p className="mt-1 text-sm text-muted">Auto follows your phone or computer's light/dark setting.</p>
          <ThemeSwitch className="mt-4 sm:max-w-sm" />
        </Card>

        <CategoriesCard />

        <Card>
          <h2 className="text-lg font-semibold">Manual entries</h2>
          <p className="mt-1 text-sm text-muted">
            For spends your bank doesn't text about. Send one line to the SMS endpoint; if it's valid it's booked straight away,
            otherwise it waits in the Inbox saying what to fix.
          </p>
          <p className="mt-4 rounded-control border-2 border-outline bg-clay-ice px-3.5 py-2.5 font-mono text-xs leading-relaxed break-words">
            PLN &lt;amount&gt; [got] via &lt;last 4 / account / card&gt; [at &lt;merchant&gt;] [cat &lt;category&gt;] [split &lt;people&gt;] [on
            &lt;DD-MM&gt;]
          </p>
          <ul className="mt-3 space-y-1.5 font-mono text-xs text-muted">
            {MANUAL_EXAMPLES.map((example) => (
              <li key={example}>{example}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            <span className="font-bold text-ink">split Kums</span> shares it equally with you;{" "}
            <span className="font-bold text-ink">split Kums 200</span> means Kums owes ₹200. People and categories must already exist.
          </p>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold">Design</h2>
          <p className="mt-1 text-sm text-muted">Every UI component with sample data.</p>
          <Link
            to="/styleguide"
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border-2 border-outline bg-surface shadow-clay-xs press px-4 text-sm font-bold hover:bg-clay-ice"
          >
            <Palette className="size-4" aria-hidden />
            Open styleguide
          </Link>
        </Card>
      </div>
    </Page>
  );
}
