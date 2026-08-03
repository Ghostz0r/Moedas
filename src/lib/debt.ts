export type Debt = {
  id: string;
  name: string;
  balanceCents: number; // positive = amount owed
  interestRateBps: number; // basis points/year, e.g. 1999 = 19.99%
  minimumPaymentCents: number;
};

export type PayoffMonth = {
  month: number;
  balances: Record<string, number>; // debt id -> remaining balance (cents)
  interestPaidCents: number;
  paidOffThisMonth: string[]; // debt ids that hit zero this month
};

export type PayoffPlan = {
  strategy: "avalanche" | "snowball";
  months: number;
  totalInterestCents: number;
  payoffOrder: { id: string; name: string; month: number }[];
  timeline: PayoffMonth[];
};

// Avalanche: highest interest rate first (minimizes total interest paid).
// Snowball: smallest balance first (fewer debts open sooner, psychologically
// easier — the standard behavioral argument for snowball over avalanche).
function orderDebts(debts: Debt[], strategy: "avalanche" | "snowball"): Debt[] {
  return [...debts].sort((a, b) =>
    strategy === "avalanche" ? b.interestRateBps - a.interestRateBps : a.balanceCents - b.balanceCents,
  );
}

// Simulates minimum payments on every debt plus `extraCents` directed at the
// top-priority debt each month (rolling a paid-off debt's minimum into the
// next one — the standard "snowball"/"avalanche" payment mechanic), month by
// month until every balance reaches zero. Caps at 600 months (50 years) as a
// safety valve against an extra payment too small to ever clear the debt.
export function simulatePayoffPlan(
  debts: Debt[],
  extraCents: number,
  strategy: "avalanche" | "snowball",
): PayoffPlan {
  const ordered = orderDebts(debts, strategy);
  const remaining = new Map(ordered.map((d) => [d.id, d.balanceCents]));
  const payoffOrder: PayoffPlan["payoffOrder"] = [];
  const timeline: PayoffMonth[] = [];

  let month = 0;
  let totalInterestCents = 0;
  const MAX_MONTHS = 600;

  while ([...remaining.values()].some((v) => v > 0) && month < MAX_MONTHS) {
    month++;
    let monthlyInterest = 0;
    const paidOffThisMonth: string[] = [];

    // Interest accrues on every open balance first.
    for (const debt of ordered) {
      const bal = remaining.get(debt.id)!;
      if (bal <= 0) continue;
      const interest = Math.round((bal * debt.interestRateBps) / 10000 / 12);
      monthlyInterest += interest;
      remaining.set(debt.id, bal + interest);
    }
    totalInterestCents += monthlyInterest;

    // Minimum payments on every open debt.
    for (const debt of ordered) {
      const bal = remaining.get(debt.id)!;
      if (bal <= 0) continue;
      remaining.set(debt.id, Math.max(0, bal - Math.min(bal, debt.minimumPaymentCents)));
    }

    // Extra payment (plus freed-up minimums from already-paid-off debts)
    // goes to the highest-priority still-open debt.
    let pool = extraCents;
    for (const debt of ordered) {
      if (remaining.get(debt.id)! <= 0) pool += debt.minimumPaymentCents;
    }
    for (const debt of ordered) {
      if (pool <= 0) break;
      const bal = remaining.get(debt.id)!;
      if (bal <= 0) continue;
      const applied = Math.min(bal, pool);
      remaining.set(debt.id, bal - applied);
      pool -= applied;
    }

    for (const debt of ordered) {
      if (remaining.get(debt.id) === 0 && !payoffOrder.some((p) => p.id === debt.id)) {
        payoffOrder.push({ id: debt.id, name: debt.name, month });
        paidOffThisMonth.push(debt.id);
      }
    }

    timeline.push({
      month,
      balances: Object.fromEntries(remaining),
      interestPaidCents: monthlyInterest,
      paidOffThisMonth,
    });
  }

  return { strategy, months: month, totalInterestCents, payoffOrder, timeline };
}
