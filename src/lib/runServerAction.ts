"use server";

// A thrown Server Action error's message is redacted before it reaches the
// client in a production build — "An error occurred in the Server
// Components render... the specific message is omitted" — regardless of
// whether it's caught via an error.tsx boundary or an explicit client-side
// try/catch. The redaction happens at the action's response-serialization
// layer itself, before any client code runs, so no amount of catching on
// the client can recover the original text (confirmed both against the
// vendored docs' "Errors forwarded from Server Components show a generic
// message" note and by reproducing it live: the real PT-PT message shows
// up in the server logs, but a client-side catch only ever sees the
// generic English boilerplate).
//
// The only way around it is to not let the error cross the boundary as a
// throw at all. This runs server-side, in the same process as the target
// action (Server Actions can be passed as values to other Server Actions —
// no extra network hop), catches the throw there, and returns it as a
// normal value instead. A returned value isn't subject to the same
// redaction, since it's just data, not a rejected/thrown response.
export async function runServerAction<T extends unknown[], R>(
  action: (...args: T) => Promise<R>,
  ...args: T
): Promise<{ data?: R; error?: string }> {
  try {
    const data = await action(...args);
    return { data };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Ocorreu um erro. Tente novamente." };
  }
}
