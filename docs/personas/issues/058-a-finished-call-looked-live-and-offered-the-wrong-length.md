# A call that had ended looked live, and offered "Use 1 minute" next to the real 6

**Status:** fixed
**Severity:** major
**Found by:** P09 · Puentes Conductuales del Valle · act 5
**Surface:** Consultant app › Crisis › Calls to log › Log a crisis call
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 5 at 360 px — the call to log reads "(661) 555-0187 · 4:04 a. m."; the log form's band reads "Llamada terminada · 06:00", no red dot, and the clock stands still; the length box holds 6 with no "Usar 1 minuto" button. Yesenia saved it and Ernesto saw it on José's Crisis calls tab: "Atendida por Yesenia Carrillo Ávalos · 6 min", caller "(661) 555-0187".
**Blocked on:** —

## What the person saw

The phone line rang Yesenia for a 6-minute call from +1 (661) 555-0187. When she opened it to log it:

- The number read "+16615550187", not the way anyone writes a phone number.
- The dark band said "Llamada de crisis en curso" with a red dot and a clock starting at 00:00, though the call was over.
- Under "Duración en minutos", next to the 6 the line reported, a button offered "Usar 1 minuto" from that clock. One tap and the log would say 1 minute.
- The restored-typing note ended "a las 4:05 a.m.." (two dots, and "a.m." where the rest of the app writes "a. m.").

## Where it lives

- `apps/field/app/crisis/page.tsx`, `new/call-form.tsx`: the caller's number shown as the provider sent it.
- `packages/ui/src/components/crisis-frame/crisis-frame.tsx`: the band always ran a live clock from when the form opened.
- `packages/i18n/src/crisis-frame.ts`: the Spanish restored line added a dot after a time that ends in one.

## The fix

- `fieldFormat(lang).phone()` writes a US number as "(661) 555-0187"; the calls list, the "Logging the call from…" line and the caller box use it.
- `CrisisFrame` takes `endedSeconds`: a call the line already ended shows "Llamada terminada" / "Call ended", its real length, no red dot and no running clock. The form hides "Use N minute(s)" when the line gave the length.
- `clockTime()` writes Spanish times "4:05 a. m."; the restored line adds no second dot.
