import { CircleAlert, CreditCard, Landmark, Users } from "lucide-react";
import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";

import { useAccounts } from "../../api/accounts";
import { useCards } from "../../api/cards";
import { useCatchUp, type CatchUpLine, type CatchUpMode, type CatchUpResult } from "../../api/catchUp";
import { usePeople } from "../../api/people";
import { Page } from "../../components/layout/Page";
import { BankLogo } from "../../components/ui/BankLogo";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Money } from "../../components/ui/Money";
import { Notice } from "../../components/ui/Notice";
import { ListSkeleton, Loading } from "../../components/ui/Skeleton";
import { cn } from "../../lib/cn";
import { formatINRSigned } from "../../lib/money";
import {
  FIELD,
  accountAdjustable,
  cardAdjustable,
  describeGap,
  gapFor,
  parseActual,
  personAdjustable,
  type Adjustable,
} from "./catchUp";
import { CountSwitch } from "./CountSwitch";
import { resultMessage, summaryMessage } from "./resultMessage";

type Draft = { raw: string; mode: CatchUpMode };
const EMPTY_DRAFT: Draft = { raw: "", mode: "spending" };
const key = (a: Pick<Adjustable, "target" | "id">) => `${a.target}:${a.id}`;

/**
 * Catch up: back after a few days and can't remember every spend? Type what each bank app,
 * card app and friend says; every gap is saved together. Blank rows are skipped.
 */
export function CatchUpPage() {
  const accounts = useAccounts();
  const cards = useCards();
  const people = usePeople();
  const catchUp = useCatchUp();
  const formId = useId();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [submitted, setSubmitted] = useState(false);
  const [done, setDone] = useState<CatchUpResult[] | null>(null);

  const groups = useMemo(() => {
    const accountItems = (accounts.data?.items ?? []).filter((a) => !a.is_archived).map(accountAdjustable);
    const cardItems = (cards.data?.items ?? []).filter((c) => !c.is_archived).map(cardAdjustable);
    const personItems = (people.data?.items ?? []).filter((p) => !p.is_archived).map(personAdjustable);
    return [
      { title: "Bank accounts", icon: Landmark, items: accountItems },
      { title: "Credit cards", icon: CreditCard, items: cardItems },
      { title: "People", icon: Users, items: personItems },
    ];
  }, [accounts.data, cards.data, people.data]);

  const all = groups.flatMap((g) => g.items);
  const filled = all.filter((item) => (drafts[key(item)]?.raw ?? "").trim() !== "");
  const invalid = filled.filter((item) => parseActual(drafts[key(item)].raw) === null);
  const lines: CatchUpLine[] = filled.flatMap((item) => {
    const draft = drafts[key(item)];
    const actual = parseActual(draft.raw);
    if (actual === null) return [];
    const gap = gapFor(item, actual);
    return gap.direction === "none" ? [] : [{ target: item.target, id: item.id, actual, mode: gap.canCount ? draft.mode : "balance" }];
  });

  const setDraft = (item: Adjustable, patch: Partial<Draft>) =>
    setDrafts((d) => ({ ...d, [key(item)]: { ...(d[key(item)] ?? EMPTY_DRAFT), ...patch } }));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (invalid.length || lines.length === 0) return;
    catchUp.mutate(lines, {
      onSuccess: ({ results }) => {
        setDone(results);
        setDrafts({});
        setSubmitted(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    });
  };

  const loading = accounts.isPending || cards.isPending || people.isPending;
  const failed = accounts.error ?? cards.error ?? people.error;

  return (
    <Page title="Catch up" subtitle="Been away a few days? Type what each app shows. We'll fill the gaps.">
      {loading ? (
        <Loading label="Loading balances">
          <Card>
            <ListSkeleton rows={5} />
          </Card>
        </Loading>
      ) : failed ? (
        <Card>
          <EmptyState icon={CircleAlert} title="Couldn't load your balances" description={failed.message} />
        </Card>
      ) : all.length === 0 ? (
        <Card>
          <EmptyState title="Nothing to catch up yet" description="Add a bank account, card or person first." />
        </Card>
      ) : (
        <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-6">
          {done && <ResultCard results={done} onDismiss={() => setDone(null)} />}
          {catchUp.isError && <Notice tone="error">{catchUp.error.message} Nothing was saved.</Notice>}

          {groups.map(
            (group) =>
              group.items.length > 0 && (
                <section key={group.title} aria-labelledby={`${formId}-${group.title}`}>
                  <h2 id={`${formId}-${group.title}`} className="mb-3 flex items-center gap-2 text-lg font-semibold">
                    <group.icon className="size-5 text-muted" aria-hidden />
                    {group.title}
                  </h2>
                  <Card flush>
                    <ul className="divide-y-2 divide-line">
                      {group.items.map((item) => (
                        <CatchUpRow
                          key={key(item)}
                          item={item}
                          draft={drafts[key(item)] ?? EMPTY_DRAFT}
                          showError={submitted}
                          onChange={(patch) => setDraft(item, patch)}
                        />
                      ))}
                    </ul>
                  </Card>
                </section>
              ),
          )}

          {/* Sticky above the phone tab dock so Save is always reachable in a long list. */}
          <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
            <div className="clay flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm font-bold" aria-live="polite">
                {invalid.length > 0
                  ? `${invalid.length} ${invalid.length === 1 ? "amount needs" : "amounts need"} fixing`
                  : lines.length === 0
                    ? filled.length > 0
                      ? "Everything you typed already matches"
                      : "Fill in any you want to check. Blank ones are skipped."
                    : `${lines.length} to update`}
              </p>
              <Button type="submit" loading={catchUp.isPending} disabled={lines.length === 0 || invalid.length > 0}>
                Save all
              </Button>
            </div>
          </div>
        </form>
      )}
    </Page>
  );
}

function CatchUpRow({
  item,
  draft,
  showError,
  onChange,
}: {
  item: Adjustable;
  draft: Draft;
  showError: boolean;
  onChange: (patch: Partial<Draft>) => void;
}) {
  const inputId = useId();
  const field = FIELD[item.target];
  const actual = draft.raw.trim() ? parseActual(draft.raw) : null;
  const bad = draft.raw.trim() !== "" && actual === null;
  const gap = actual === null ? null : gapFor(item, actual);

  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
          {item.logo ? (
            <BankLogo name={item.logo.bank} logo={item.logo.dataUrl} size="size-10" />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-outline bg-clay-periwinkle font-display font-semibold uppercase">
              {item.name.charAt(0)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-bold">{item.name}</p>
            <p className="truncate text-xs text-muted">
              {field.here}: <Money value={item.current} className="font-bold text-ink" />
              {item.detail && <> · {item.detail}</>}
            </p>
          </div>
        </div>

        <div className="w-full sm:w-52">
          <label htmlFor={inputId} className="sr-only">
            {field.label} for {item.name}
          </label>
          <input
            id={inputId}
            inputMode="decimal"
            autoComplete="off"
            placeholder={`Actual, e.g. ${item.current.replace(/\.00$/, "")}`}
            value={draft.raw}
            onChange={(e) => onChange({ raw: e.target.value })}
            aria-invalid={bad || undefined}
            className={cn(
              "h-11 w-full rounded-control border-[2.5px] bg-surface px-3.5 text-base font-semibold text-ink tabular-nums",
              "placeholder:font-medium placeholder:text-muted/70 transition-shadow focus:shadow-[3px_3px_0_var(--primary)] focus:outline-none",
              bad && showError ? "border-negative" : "border-outline",
            )}
          />
        </div>
      </div>

      {bad && <p className="mt-2 text-xs font-bold text-negative">Enter an amount like 24500.75</p>}
      {gap && actual !== null && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <GapChip difference={gap.difference} direction={gap.direction}>
            {gap.direction === "none" ? "In sync" : formatINRSigned(gap.difference)}
          </GapChip>
          {gap.canCount && <CountSwitch countLabel={gap.countLabel} value={draft.mode} onChange={(mode) => onChange({ mode })} />}
          <p className="w-full text-xs font-medium text-muted">{describeGap(item, gap, gap.canCount ? draft.mode : "balance", actual)}</p>
        </div>
      )}
    </li>
  );
}

function GapChip({ direction, children }: { difference: string; direction: "none" | "up" | "down"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border-2 border-outline px-2.5 py-0.5 text-xs font-extrabold tabular-nums",
        direction === "none" ? "bg-clay-aqua text-ink" : "bg-clay-sun text-pill-duesoon-fg",
      )}
    >
      {children}
    </span>
  );
}

function ResultCard({ results, onDismiss }: { results: CatchUpResult[]; onDismiss: () => void }) {
  const changed = results.filter((r) => r.recorded_as !== "none");
  return (
    <div className="space-y-2">
      <Notice tone="success" onDismiss={onDismiss}>
        {summaryMessage(results)}
        {changed.some((r) => r.recorded_as === "expense") && (
          <>
            {" "}
            <Link to="/transactions?q=Untracked" className="font-extrabold underline underline-offset-2">
              Categorise them
            </Link>
          </>
        )}
      </Notice>
      {changed.length > 0 && (
        <ul className="space-y-1 px-1 text-sm text-muted">
          {changed.map((r) => (
            <li key={`${r.target}:${r.id}`}>{resultMessage(r)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
