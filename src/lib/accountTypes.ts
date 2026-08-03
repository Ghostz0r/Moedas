export const ACCOUNT_TYPES = ["checking", "savings", "cash", "credit_card", "other"] as const;

export const ACCOUNT_TYPE_LABELS: Record<(typeof ACCOUNT_TYPES)[number], string> = {
  checking: "Conta à ordem",
  savings: "Conta poupança",
  cash: "Numerário",
  credit_card: "Cartão de crédito",
  other: "Outra",
};
