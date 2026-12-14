# The console turned on an add-on that did nothing

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 1 and act 3
**Surface:** Console › Tenants › Agency › Features
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 1 as Avery at 1440 and 360 px — on a server with no AI model, phone system or payroll service, each of the three switches shows a yellow line that says so ("No AI model is set up on this server. On, the agency sees nothing new until one is."). With the test providers set, the lines are gone.
**Blocked on:** —

## What the person saw

Avery turned on the AI pack, phone integration and direct payroll for Puentes, and each switch said "on". Ernesto then opened Add referral and found no "read a PDF" button: the server had no AI model, so the staff app hid it. Nothing told Avery or Ernesto. Ernesto's one fear was paying for add-ons that do nothing, and that is what happened.

No provider has signed a BAA yet (Q-09), so in production all three add-ons are in this state today.

## Where it lives

`apps/api/src/platform.ts` built the agency for the console from its switches only. It did not know which add-ons had a provider on the server (`opts.model`, `opts.telephony`, `opts.payroll` in `apps/api/src/app.ts`).

## The fix

The agency the console reads now carries `noProvider`: the add-ons this server has no provider for (`packages/contracts` `TenantDetail`). The console shows a warning under each of those switches (`packages/i18n/src/console.ts` `noProvider`). Test: `apps/api/test/platform.test.ts` "TEN-08 the facility portal switch…" checks the list with no providers and with a model.

The persona stack (`docs/personas/stack.mjs`) now starts the API with the test model, payroll and phone drivers, as `.env.example` does, so P09 can try what the add-ons do.
