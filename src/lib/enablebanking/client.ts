import "server-only";
import { readFileSync } from "node:fs";
import jwt from "jsonwebtoken";

const API_BASE = "https://api.enablebanking.com";

let cachedToken: { value: string; expiresAt: number } | null = null;

function getPrivateKey(): string {
  const keyPath = process.env.ENABLEBANKING_PRIVATE_KEY_PATH;
  if (!keyPath) {
    throw new Error("ENABLEBANKING_PRIVATE_KEY_PATH não está definido.");
  }
  return readFileSync(keyPath, "utf8");
}

function getAccessToken(): string {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.value;
  }

  const applicationId = process.env.ENABLEBANKING_APPLICATION_ID;
  if (!applicationId) {
    throw new Error("ENABLEBANKING_APPLICATION_ID não está definido.");
  }

  const expiresAt = now + 3600;
  const token = jwt.sign(
    {
      iss: "enablebanking.com",
      aud: "api.enablebanking.com",
      iat: now,
      exp: expiresAt,
    },
    getPrivateKey(),
    { algorithm: "RS256", header: { kid: applicationId, alg: "RS256", typ: "JWT" } },
  );

  cachedToken = { value: token, expiresAt };
  return token;
}

async function enablebankingFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...init?.headers,
      Authorization: `Bearer ${getAccessToken()}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const body = await response.text();
    if (response.status === 429) {
      throw new Error(
        "O banco limitou o número de acessos permitidos hoje a esta conta. Tente sincronizar novamente mais tarde.",
      );
    }
    throw new Error(`Enable Banking API ${response.status}: ${body}`);
  }

  return response.json() as Promise<T>;
}

export type Aspsp = {
  name: string;
  country: string;
  logo?: string;
};

export async function listAspsps(country: string): Promise<Aspsp[]> {
  const data = await enablebankingFetch<{ aspsps: Aspsp[] }>(
    `/aspsps?country=${encodeURIComponent(country)}`,
  );
  return data.aspsps;
}

export async function startAuthorization(params: {
  aspsp: { name: string; country: string };
  redirectUrl: string;
  state: string;
  validUntil: string; // ISO datetime
}): Promise<{ url: string; authorization_id: string }> {
  return enablebankingFetch("/auth", {
    method: "POST",
    body: JSON.stringify({
      access: { valid_until: params.validUntil },
      aspsp: params.aspsp,
      state: params.state,
      redirect_url: params.redirectUrl,
      psu_type: "personal",
    }),
  });
}

// The `/sessions` (POST) and `/sessions/{id}` (GET) endpoints both return
// this shape. `accounts` is just a bare list of account UIDs — the actual
// per-account summaries (uid + identification_hash, no name/currency) live
// in `accounts_data`; name/currency require a separate `getAccountDetails`
// call per account.
export type EnablebankingAccountSummary = {
  uid: string;
  identification_hash: string;
};

export async function exchangeCode(code: string): Promise<{
  session_id: string;
  accounts_data: EnablebankingAccountSummary[];
  access: { valid_until: string };
}> {
  return enablebankingFetch("/sessions", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export async function getSession(sessionId: string): Promise<{
  accounts_data: EnablebankingAccountSummary[];
  access: { valid_until: string };
}> {
  return enablebankingFetch(`/sessions/${sessionId}`);
}

export type EnablebankingAccountDetails = {
  uid: string;
  name?: string;
  currency: string;
  cash_account_type?: string;
};

export async function getAccountDetails(accountUid: string): Promise<EnablebankingAccountDetails> {
  return enablebankingFetch(`/accounts/${accountUid}/details`);
}

export type EnablebankingBalance = {
  balance_type: string;
  balance_amount: { amount: string; currency: string };
};

export async function getBalances(accountUid: string): Promise<EnablebankingBalance[]> {
  const data = await enablebankingFetch<{ balances: EnablebankingBalance[] }>(
    `/accounts/${accountUid}/balances`,
  );
  return data.balances;
}

export type EnablebankingTransaction = {
  entry_reference?: string;
  transaction_id?: string;
  booking_date?: string;
  transaction_date?: string;
  value_date?: string;
  transaction_amount: { amount: string; currency: string };
  credit_debit_indicator: "CRDT" | "DBIT";
  remittance_information?: string[];
};

// Real accounts with enough history don't fit in one page — Enable Banking
// paginates via `continuation_key`, which must be replayed alongside the
// *same* `date_from` used on the first request (the API 422s otherwise:
// "dateFrom in request is not the same as in continuationKey"). Capped at
// MAX_PAGES as a sanity guard against a runaway loop, not because we expect
// to hit it.
const MAX_TRANSACTION_PAGES = 20;

export async function getTransactions(
  accountUid: string,
  dateFrom: string,
  dateTo?: string,
): Promise<EnablebankingTransaction[]> {
  const all: EnablebankingTransaction[] = [];
  let continuationKey: string | undefined;

  for (let page = 0; page < MAX_TRANSACTION_PAGES; page++) {
    const params = new URLSearchParams({ date_from: dateFrom });
    if (dateTo) params.set("date_to", dateTo);
    if (continuationKey) params.set("continuation_key", continuationKey);

    let data: { transactions: EnablebankingTransaction[]; continuation_key?: string | null };
    try {
      data = await enablebankingFetch(`/accounts/${accountUid}/transactions?${params}`);
    } catch (err) {
      // A later page failing — most commonly the bank's own daily
      // access-frequency limit (PSD2 ASPSPs routinely cap this) — shouldn't
      // discard transactions already fetched from earlier pages. Only the
      // very first page failing propagates, since that means the sync got
      // nothing at all.
      if (page === 0) throw err;
      console.error(
        `Enable Banking: stopped paginating account ${accountUid} after page ${page} (kept ${all.length} transactions):`,
        err,
      );
      break;
    }

    all.push(...data.transactions);
    if (!data.continuation_key) break;
    continuationKey = data.continuation_key;
  }

  return all;
}
