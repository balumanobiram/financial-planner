import { useId, useState, type FormEvent } from "react";

import { useCatchUp, type CatchUpMode, type CatchUpResult } from "../../api/catchUp";
import { Button } from "../../components/ui/Button";
import { TextField } from "../../components/ui/Field";
import { Modal } from "../../components/ui/Modal";
import { Money } from "../../components/ui/Money";
import { Notice } from "../../components/ui/Notice";
import { FIELD, describeGap, gapFor, parseActual, type Adjustable } from "./catchUp";
import { CountSwitch } from "./CountSwitch";
import { resultMessage } from "./resultMessage";

type Props = {
  item: Adjustable | null;
  onClose: () => void;
  onDone: (message: string, result: CatchUpResult) => void;
};

/** "Enter what your app shows" for one account, card or person; the gap becomes one entry. */
export function AdjustModal({ item, onClose, onDone }: Props) {
  const formId = useId();
  const catchUp = useCatchUp();

  const close = () => {
    catchUp.reset();
    onClose();
  };

  return (
    <Modal
      open={item !== null}
      onClose={close}
      title={item?.target === "person" ? "Set what they owe" : "Adjust balance"}
      description={item ? [item.name, item.detail].filter(Boolean).join(" · ") : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={catchUp.isPending}>
            Save
          </Button>
        </>
      }
    >
      {item && (
        <AdjustForm
          formId={formId}
          item={item}
          serverError={catchUp.isError ? catchUp.error.message : undefined}
          onSubmit={(actual, mode) =>
            catchUp.mutate([{ target: item.target, id: item.id, actual, mode }], {
              onSuccess: ({ results: [result] }) => {
                onDone(resultMessage(result), result);
                close();
              },
            })
          }
        />
      )}
    </Modal>
  );
}

function AdjustForm({
  formId,
  item,
  serverError,
  onSubmit,
}: {
  formId: string;
  item: Adjustable;
  serverError?: string;
  onSubmit: (actual: string, mode: CatchUpMode) => void;
}) {
  const [raw, setRaw] = useState("");
  const [mode, setMode] = useState<CatchUpMode>("spending");
  const [submitted, setSubmitted] = useState(false);
  const field = FIELD[item.target];
  const actual = parseActual(raw);
  const gap = actual === null ? null : gapFor(item, actual);
  const error = submitted && actual === null ? "Enter an amount, e.g. 24500.75" : undefined;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (actual !== null) onSubmit(actual, gap?.canCount ? mode : "balance");
  };

  return (
    <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4 pb-2">
      {serverError && <Notice tone="error">{serverError}</Notice>}

      <div className="flex items-baseline justify-between rounded-control border-2 border-outline bg-clay-ice px-4 py-3">
        <span className="text-sm font-semibold text-muted">{field.here}</span>
        <Money value={item.current} className="font-display text-xl font-semibold" />
      </div>

      <TextField
        label={field.label}
        hint={field.hint}
        placeholder="0.00"
        inputMode="decimal"
        autoComplete="off"
        data-autofocus
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        error={error}
      />

      {gap && gap.canCount && <CountSwitch countLabel={gap.countLabel} value={mode} onChange={setMode} className="w-full" />}

      {gap && actual !== null && (
        <p className="text-sm font-medium text-muted" aria-live="polite">
          {describeGap(item, gap, mode, actual)}
        </p>
      )}
    </form>
  );
}
