/** Catch up API: types mirror backend/app/schemas/catch_up.py. Money is a string. */
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiFetch } from "../lib/api";
import { useInvalidateMoney } from "./invalidate";

export type CatchUpTarget = "account" | "card" | "person";
/** spending: money-out gaps become "Untracked spending" (counted in reports); balance: only the balance moves. */
export type CatchUpMode = "spending" | "balance";

export type CatchUpLine = {
  target: CatchUpTarget;
  id: string;
  /** Bank balance / card outstanding (what you owe) / what the person owes you — as it really is now. */
  actual: string;
  mode?: CatchUpMode;
};

export type CatchUpResult = {
  target: CatchUpTarget;
  id: string;
  name: string;
  before: string;
  after: string;
  difference: string;
  recorded_as: "none" | "expense" | "income" | "adjustment";
  transaction_id: string | null;
  adjustment_id: string | null;
};

export type CatchUpResponse = { results: CatchUpResult[]; changed: number };

function useInvalidateAfterCatchUp() {
  const queryClient = useQueryClient();
  const invalidateMoney = useInvalidateMoney();
  return () => Promise.all([invalidateMoney(), queryClient.invalidateQueries({ queryKey: ["reports"] })]);
}

/** Save every line together — all or nothing. */
export function useCatchUp() {
  const invalidate = useInvalidateAfterCatchUp();
  return useMutation({
    mutationFn: (items: CatchUpLine[]) => apiFetch<CatchUpResponse>("/catch-up", { method: "POST", body: { items } }),
    onSuccess: invalidate,
  });
}

/** Undo a "set what they owe" correction on a person. */
export function useDeletePersonAdjustment() {
  const invalidate = useInvalidateAfterCatchUp();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/people/adjustments/${id}`, { method: "DELETE" }),
    onSuccess: invalidate,
  });
}
