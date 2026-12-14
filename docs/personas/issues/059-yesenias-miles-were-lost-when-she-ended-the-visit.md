# Yesenia's 12.6 miles were lost when she ended the visit, with no way back

**Status:** fixed
**Severity:** blocker
**Found by:** P09 · Puentes Conductuales del Valle · act 4
**Surface:** Consultant app › Visit › Check out › Mileage; Session note
**Filed:** 2026-12-12
**Fixed:** 2026-12-12
**Confirmed by:** re-ran P09 act 4 at 360 px — after check-out the note shows "Millas y gastos"; it opens the same screen titled "Millas y gastos" with "Llegada y salida 3:44–4:10 a. m."; Change asked "Cómo las contó" (not "why are they different"), refused an empty answer with "Diga cómo contó las millas", and saved 12.6 mi with her reason. The sign dialog then listed "12.6 mi se pagan", and Ernesto's Approvals showed "Se reclamaron 12.6 mi sin una distancia por carretera calculada". After signing the button is gone.
**Blocked on:** —

## What the person saw

No road distance could be worked out to José's home ("Desconocido"). Yesenia tapped Change and typed 12.6. Save asked "Por qué son diferentes" (why are they different), but there was nothing for them to differ from. She tapped "Registrar salida" instead. The visit ended, the miles stayed 0.0, and the note screen had no way back to them: the check-out address now sent her to the note. 12.6 miles of pay were lost without a word.

The same dead end made a sentence of ours false: the offline end-visit dialog (issue 050) says miles and expenses can be added once the check-out is sent.

## Where it lives

- `apps/field/app/visits/[id]/check-out/page.tsx` sent every checked-out visit to the note, though the API takes miles and expenses until the note is signed (EXP-02).
- `apps/field/app/visits/[id]/check-out/trip-card.tsx` asked "why are they different" when no distance was worked out.

## The fix

- After check-out and until the note is signed, the check-out screen stays open as "Millas y gastos" / "Miles and expenses": the visit's in and out times, the miles, the expenses and the checks, with "Volver a la nota". The note links to it.
- With no worked-out distance the miles editor asks "Cómo las contó" / "How you counted them", e.g. "from the car's trip meter".
