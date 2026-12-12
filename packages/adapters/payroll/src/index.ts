// PLAT-10, PAY-03: sending an exported pay period straight to the agency's
// payroll provider, behind the payroll_direct switch. The provider's SDK lives
// only here. Until a provider is picked (Q-09) there is a test sender for tests
// and laptops; the CSV download (PAY-01) stays for everyone.
//
// Only staff data goes out: payroll IDs, emails, hours, miles and amounts.
// No client names and no visit details.

/** One line of an exported period, as the provider is sent it. */
export interface PayrollPushLine {
  /** The person's ID in the payroll system. Every line has one: the API refuses a push otherwise. */
  payrollId: string;
  email: string;
  day: string;
  payCode: string;
  hours: number;
  miles: number;
  mileageCents: number;
  expensesCents: number;
  late: boolean;
}

/** One exported pay period. `periodId` is also the idempotency key: a provider takes it once. */
export interface PayrollPushBatch {
  periodId: string;
  startsOn: string;
  endsOn: string;
  /** The agency's earning codes for mileage and expenses (Settings: Payroll file). */
  mileageCode: string;
  expenseCode: string;
  lines: PayrollPushLine[];
}

export interface PayrollPusher {
  /** The provider's name, shown to the agency: "Sent to <name>". */
  readonly name: string;
  /** Send the period. Resolves with the provider's reference for it; throws when it was not taken. */
  push(batch: PayrollPushBatch): Promise<{ reference: string }>;
}

/** A sender for tests and laptops: it keeps what it was sent and answers with TEST-<n>. */
export function testPayroll(over: { fail?: boolean } = {}): PayrollPusher & { pushes: PayrollPushBatch[] } {
  const pushes: PayrollPushBatch[] = [];
  return {
    name: "Test payroll",
    pushes,
    async push(batch) {
      if (over.fail) throw new Error("the test payroll refused the batch");
      // The same period twice is the same batch: the provider keeps the first.
      const seen = pushes.findIndex((b) => b.periodId === batch.periodId);
      if (seen >= 0) return { reference: `TEST-${seen + 1}` };
      pushes.push(batch);
      return { reference: `TEST-${pushes.length}` };
    },
  };
}

/** The sender PAYROLL_DRIVER names, or null for none (the CSV download only). */
export function payrollFromEnv(env: Record<string, string | undefined>): PayrollPusher | null {
  if (env.PAYROLL_DRIVER === "test") {
    if (env.NODE_ENV === "production") throw new Error("PAYROLL_DRIVER=test is for development only");
    return testPayroll();
  }
  if (env.PAYROLL_DRIVER) throw new Error(`PAYROLL_DRIVER=${env.PAYROLL_DRIVER} is not a known payroll provider`);
  return null;
}
