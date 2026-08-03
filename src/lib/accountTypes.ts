export const ACCOUNT_TYPES = ["checking", "savings", "cash", "credit_card", "loan", "other"] as const;

export const ACCOUNT_TYPE_LABELS: Record<(typeof ACCOUNT_TYPES)[number], string> = {
  checking: "Conta à ordem",
  savings: "Conta poupança",
  cash: "Numerário",
  credit_card: "Cartão de crédito",
  loan: "Empréstimo",
  other: "Outra",
};

// Account types a debt-payoff plan applies to — carries a balance owed,
// distinct from an asset account.
export const DEBT_ACCOUNT_TYPES = ["credit_card", "loan"] as const;
