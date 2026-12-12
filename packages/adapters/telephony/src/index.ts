// PLAT-10, CRISIS-06: the crisis line on a phone provider, behind the
// phone_integration switch. A call to the agency's crisis number reaches
// Tendline as a webhook; Tendline answers with who to ring (whoever is on call
// now), and the call waits on the call log for the consultant to finish. The
// provider's SDK lives only here. Until a provider is picked there is a test
// one for tests and laptops.
//
// The caller's number is client data: it goes to the database only, never to
// a log line, a trace or a URL.

/** A call that just came in to the agency's crisis number. */
export interface InboundCall {
  /** The provider's ID for the call. */
  callId: string;
  /** The caller's number. */
  from: string;
}

/** What happened to a call: it was answered, it ended, or nobody answered. */
export interface CallUpdate {
  callId: string;
  state: "answered" | "ended" | "missed";
  /** How long it lasted, once it ended. */
  seconds: number | null;
}

export interface TelephonyAdapter {
  readonly name: string;
  /** Read and check the provider's request about a new call. Null when the request is not a real one from the provider. */
  inbound(req: Request): Promise<InboundCall | null>;
  /** Read and check the provider's request about a call that changed. Null when it is not a real one. */
  update(req: Request): Promise<CallUpdate | null>;
  /** The answer that rings these numbers, one after another. */
  ring(numbers: string[]): Response;
  /** The answer when nobody can be rung: the message, then the agency's fallback number if it has one. */
  nobody(fallback: string | null): Response;
}

/** The header the test provider signs its requests with. */
export const TEST_TELEPHONY_HEADER = "x-test-telephony-key";

/**
 * A provider for tests and laptops. Its requests are JSON, signed with a
 * shared key in a header, so an unsigned request is still refused.
 */
export function testTelephony(key: string): TelephonyAdapter {
  const read = async (req: Request) => {
    if (!key || req.headers.get(TEST_TELEPHONY_HEADER) !== key) return null;
    return (await req.json().catch(() => null)) as Record<string, unknown> | null;
  };
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);
  return {
    name: "Test phone line",
    async inbound(req) {
      const b = await read(req);
      const callId = text(b?.callId, 120);
      const from = text(b?.from, 40);
      return callId && from ? { callId, from } : null;
    },
    async update(req) {
      const b = await read(req);
      const callId = text(b?.callId, 120);
      const state = b?.state;
      if (!callId || (state !== "answered" && state !== "ended" && state !== "missed")) return null;
      const seconds = typeof b?.seconds === "number" && Number.isInteger(b.seconds) && b.seconds >= 0 ? b.seconds : null;
      return { callId, state, seconds };
    },
    ring: (numbers) => Response.json({ action: "ring", numbers }),
    nobody: (fallback) => Response.json({ action: "nobody", fallback }),
  };
}

/** The provider TELEPHONY_DRIVER names, or null for none (calls are logged by hand). */
export function telephonyFromEnv(env: Record<string, string | undefined>): TelephonyAdapter | null {
  if (env.TELEPHONY_DRIVER === "test") {
    if (env.NODE_ENV === "production") throw new Error("TELEPHONY_DRIVER=test is for development only");
    if (!env.TELEPHONY_TEST_KEY) throw new Error("TELEPHONY_DRIVER=test needs TELEPHONY_TEST_KEY");
    return testTelephony(env.TELEPHONY_TEST_KEY);
  }
  if (env.TELEPHONY_DRIVER) throw new Error(`TELEPHONY_DRIVER=${env.TELEPHONY_DRIVER} is not a known phone provider`);
  return null;
}
