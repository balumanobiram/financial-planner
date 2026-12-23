import { describe, expect, it } from "vitest";

import { describeGap, gapFor, parseActual } from "./catchUp";

describe("parseActual", () => {
  it("cleans what people type, including a typographic minus", () => {
    expect(parseActual("₹ 24,500.5")).toBe("24500.50");
    expect(parseActual("−300")).toBe("-300.00");
    expect(parseActual("abc")).toBeNull();
    expect(parseActual("1.234")).toBeNull();
  });
});

describe("gapFor", () => {
  it("bank money out can count as spending, money in as income", () => {
    expect(gapFor({ target: "account", current: "10000.00" }, "8750.00")).toEqual({
      difference: "-1250.00", direction: "down", canCount: true, countLabel: "Count as spending",
    });
    expect(gapFor({ target: "account", current: "10000.00" }, "10500.00").countLabel).toBe("Count as income");
  });

  it("only owing MORE on a card can count as spending", () => {
    expect(gapFor({ target: "card", current: "1000.00" }, "3200.00").canCount).toBe(true);
    expect(gapFor({ target: "card", current: "3200.00" }, "1000.00").canCount).toBe(false);
  });

  it("people are always a balance fix, and equal figures are in sync", () => {
    expect(gapFor({ target: "person", current: "600.00" }, "250.00").canCount).toBe(false);
    expect(gapFor({ target: "account", current: "5.00" }, "5.00").direction).toBe("none");
  });
});

describe("describeGap", () => {
  const acct = { target: "account" as const, name: "Salary" };
  it("says what will be recorded in each mode", () => {
    const gap = gapFor({ target: "account", current: "10000.00" }, "8750.00");
    expect(describeGap(acct, gap, "spending", "8750.00")).toMatch(/^₹1,250\.00 of untracked spending/);
    expect(describeGap(acct, gap, "balance", "8750.00")).toMatch(/balance fix/);
  });

  it("explains a person's new position", () => {
    const person = { target: "person" as const, name: "Kums" };
    expect(describeGap(person, gapFor({ target: "person", current: "600.00" }, "0.00"), "balance", "0.00")).toContain("settled up");
    expect(describeGap(person, gapFor({ target: "person", current: "0.00" }, "-300.00"), "balance", "-300.00")).toContain("you'll owe them ₹300.00");
  });
});
