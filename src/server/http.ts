import "server-only";
import { NextResponse } from "next/server";

// Thrown by service functions instead of a plain Error, so route handlers
// can map it to the right HTTP status. Extends Error (not a custom shape)
// so it's a drop-in for src/lib/runServerAction.ts's existing
// `err instanceof Error ? err.message : ...` handling — Server Action
// adapters calling the same service don't need any special-casing.
export class ServiceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ServiceError";
    this.status = status;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function fail(message: string, status: number) {
  return NextResponse.json({ error: { message } }, { status });
}

// Wraps a route handler body so a thrown ServiceError (or the auth helper's
// own {ok:false} result) becomes the right JSON error response, and any
// other thrown error becomes a generic 500 — never a raw stack trace.
export async function withErrorHandling(
  fn: () => Promise<Response>,
): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ServiceError) {
      return fail(err.message, err.status);
    }
    console.error("Unhandled API error:", err);
    return fail("Ocorreu um erro. Tente novamente.", 500);
  }
}
