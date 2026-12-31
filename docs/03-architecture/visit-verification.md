# Visit verification

Status: **Draft**

Every visit is checked against three things: **the card** (the consultant is with the right client or at the right site), **the location** (the phone is near the address on file), and **the time** (inside the authorization and schedule). A visit that passes all three is Verified; anything else is Flagged with the reason.

## Visit codes

The H.E.L.P. card has no QR code: it is for police and emergency crews (D-113). The table is still named `cards`, and the flags still start with `CARD_`.

| Kind | Where it lives | Used for |
| --- | --- | --- |
| Visit code | A printed page in the binder at the client's home | Home and community visits. When the binder is not where the visit is, the consultant checks in by hand, and the visit is flagged |
| No code: at the facility (VISIT-10) | Nothing to scan. The visit names a facility, and the phone's location is checked against the facility's address | Visits at a group home, day program or supported-living site |
| Site placard (not built) | Mounted at a facility, one per site | Staff training at a facility, if location alone proves not enough |
| NFC card (Phase 4) | Replaces or supplements the visit code | Higher-assurance check-in |

### What's in the QR code

- A URL of the form `https://<tenant's card domain>/c/<token>`, so the code and its landing page carry the agency's own brand.
- `token` is 128 bits of randomness, base32, generated server-side. It maps to a row in `cards`, never to client data.
- **No PHI** in the code or printed on its page: no name, UCI, diagnosis or address. A short ID (for example `TK-4F7Q`) is printed for support calls.

### Two kinds of scan

- **Phone camera (anyone):** opens the tenant's public page with its 24/7 crisis line and next steps. It shows nothing about the client.
- **T&K app (signed-in staff):** the app reads the token and calls check-in. The public page is never shown.

### Visit code lifecycle

1. Made when the client is added by hand, by import or by an accepted referral (or a site is set up), so the first visit can be scanned. A client made active again after discharge gets a new one. Built (CLIENT-04): staff print it from the client's Visit code page and put it in the binder.
2. Replaced in one action when lost or damaged; the old token is deactivated at once. Built.
3. Deactivated when the client is discharged. Built (CLIENT-06).
4. Scans of a deactivated token are flagged (`CARD_INACTIVE`), and every active Operations person gets a notice about the visit. Built.

## Checks at check-in and check-out

| Check | Passes when | Flag code |
| --- | --- | --- |
| Visit code | Token is active and belongs to this visit's client (or the visit's site) | `CARD_MISMATCH`, `CARD_INACTIVE` |
| Location | GPS point within the address's radius (default 150 m, adjustable per address), accounting for reported accuracy: the phone may be anywhere inside its accuracy, so it is outside only when the nearest edge of that circle is. A home visit also passes near one of the client's saved community places (0090), at the agency's radius; a facility visit is checked at the facility only | `OUTSIDE_RADIUS` |
| Location can't be checked | The phone gave no location or a reading that can't be used (a number missing or out of range, or right only to within more than 100 km), or the address has no map point yet. Never passed, and never a reason to refuse the check-in or check-out | `NO_LOCATION`, `NO_ADDRESS_POINT` |
| GPS quality | Reported accuracy under 100 m. A rough fix is flagged on its own: its distance is not trusted | `LOW_GPS_ACCURACY` |
| Authorization time | Visit date within the authorization's dates; units remain | `OUTSIDE_AUTH_DATES`, `UNITS_EXCEEDED` |
| Schedule | Check-in within a window around the scheduled time (default ±60 min) | `OFF_SCHEDULE` (informational) |
| Duration | Check-out follows check-in; the visit lasts half to one and a half times its booked length (until each service has its own limits) | `DURATION_UNUSUAL` |
| Manual check-in | No code scan; reason given | `MANUAL_CHECKIN` (always flagged) |
| Facility check-in | Method `site`, only for a visit that names a facility, and every facility session (training or consulting for the facility's staff, with no client). No code check; the location check uses the facility's map point and radius instead of the client's home. A visit of a day at one location (VISIT-38, D-180) with no reading from the phone is checked at the point an earlier visit of the day checked in at | Location flags as above |
| Device clock | Device time within 5 min of server time when online; offline items checked on sync | `CLOCK_SKEW` |
| Mileage edit | Claimed miles differ from the calculated miles by more than `mileage_flag_percent`, or miles are claimed with no calculated value. Going back to the calculated miles takes the flag off | `MILEAGE_EDITED` |

The checks are `checkInFlags` and `checkOutFlags` in `@tendline/domain`; the API gathers the facts and keeps the flags with the numbers behind them. Check-out adds its flags and never repeats a code from check-in. The radius, windows and thresholds are tenant settings, tuned during the pilot. They are on AgencySettings (migration 0018) and set on Settings > Visit verification: `check_in_radius_meters` (25 to 1,000), `gps_accuracy_meters` (10 to 500), `schedule_window_minutes` (5 to 240), `clock_skew_minutes` (1 to 60), and `mileage_flag_percent` on Settings > Mileage. `auto_approve` (APPR-01, default on) approves a visit that passes every check; `review_first_visits` (0 to 10, default off) sends a new client's first visits to a supervisor even when they pass. The per-address radius comes with the field app.

## Why a photo of the code isn't enough

A scan only verifies when the token **and** the phone's location **and** the time all match. A photographed code used elsewhere fails the location check. Repeated scans of one code from places far from the address are surfaced to Operations as a pattern: 3 check-ins flagged `OUTSIDE_RADIUS` on one working code within 30 days make one notice (`card_far_scans`, the worker). Built.

NFC cards (Phase 4) close the rest of the gap: each tap produces a fresh signed value (for example NXP NTAG 424 DNA "SUN" messages), so a copied card produces values the server rejects.

## Offline behavior

- The app caches the tokens for the consultant's assigned clients and sites, so it can confirm the code matches while offline.
- The check-in is stored with device time, GPS point and accuracy, and a sequence number.
- On sync the server re-runs every check. Items that can't be verified are flagged, never silently accepted.

## Privacy

- Location is captured only at check-in and check-out, never tracked between visits.
- The mileage calculation uses the stored check-in and check-out points.
- Consultants can see exactly what was recorded for each of their visits.
