// How far back to pull transaction history when connecting or re-syncing a
// bank via Enable Banking — offered as a fixed set of options rather than a
// free-form date picker, since actual availability still depends entirely
// on what the bank grants for the session (PSD2 mandates at least 90 days
// without extra strong-customer-auth; many banks allow more once the user
// has directly authenticated with them, but there's no way to know the real
// ceiling upfront without asking).
export const SYNC_HISTORY_DAY_OPTIONS = [30, 90, 180, 365] as const;

export const SYNC_HISTORY_DAY_LABELS: Record<(typeof SYNC_HISTORY_DAY_OPTIONS)[number], string> = {
  30: "30 dias",
  90: "3 meses",
  180: "6 meses",
  365: "1 ano",
};
