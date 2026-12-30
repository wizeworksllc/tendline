# Regional Center billing

Status: **Draft**. Confirm every detail here against T&K's real authorizations, invoices and eBilling screens in discovery.

## How T&K gets paid

Most of T&K's revenue comes from California Regional Centers, which fund services for people with developmental disabilities under the Department of Developmental Services (DDS). T&K is a **vendor** to each Regional Center it serves.

Two of T&K's four services are Regional Center funded:

- Crisis Behavior Management
- Focus Based Services (FBS)

The other two are paid privately by the organization served:

- Behavior Consulting (group homes, day programs, supported living)
- Training

## The cycle

1. **Referral.** A Regional Center Service Coordinator refers a client.
2. **Authorization.** The Regional Center issues an authorization (purchase of service) for that client. Vendors are told to check each authorization for the correct vendor number, service code, sub-code, dates of service and units ([SG/PRC vendor billing guidance](https://sgprc.org/?p=52540)).
3. **Service delivery.** T&K delivers and documents services.
4. **Service records.** California Title 17 requires vendors to keep records that support each invoice, including the client's Unique Consumer Identifier (UCI), and to bill only for services actually delivered and authorized by the referring Regional Center ([DDS Title 17 regulations text](https://www.dds.ca.gov/wp-content/uploads/2023/06/11.-Text-of-Regulations.pdf)).
5. **Monthly invoice.** Vendors complete each month's invoice in the DDS eBilling system. A vendor serving several Regional Centers logs into each center's portal separately ([Lanterman Regional Center: electronic billing](https://lanterman.org/service-providers/resources/electronic-billing-and-payments/), [DDS eBilling FAQ](https://ebilling.dds.ca.gov:8379/FAQ/faq.html)).
6. **Payment.** The Regional Center pays the invoice.

## Which Regional Centers

T&K serves Madera, Fresno, Kings, Tulare, Kern and Los Angeles counties. Likely centers, to confirm:

| Area | Likely Regional Center | Confirm in discovery |
| --- | --- | --- |
| Fresno, Kings, Madera, Tulare | Central Valley Regional Center | Vendor number(s), service codes |
| Kern | Kern Regional Center | Vendor number(s), service codes |
| Los Angeles | One or more of the LA-area Regional Centers | Which centers, vendor numbers, service codes |

## What the platform must hold

| Item | Why | Where |
| --- | --- | --- |
| Vendor number per Regional Center and service | Every authorization and invoice line carries it | Settings |
| Service code and sub-code per service | Authorizations are by code | Settings, Authorization |
| Authorization number, dates, units, unit type | Billing may not exceed them | Authorization |
| Client UCI | Required on service records | Client |
| Visit date, start and end time, location, provider | Supports each billed unit | Visit |
| Submitted service log: who submitted the visit and when (D-128) | Documents the service. The clinical note is a clinical record and is not sent | Visit |
| Link from each invoice line to its visits | Proves the line | Billing line |

## Rules the platform enforces

- Bill only **approved** visits.
- Bill only within the authorization's **dates**.
- Never bill more **units** than authorized; the excess is held with a reason. When the center writes units for each month (D-177), the limit is the month's, and a month the dates cover only in part gets all of them.
- Each invoice line is traceable to the visits behind it.
- Once a month is billed, its visits lock. Corrections after lock are logged with who and why.

## eBilling: what we know and don't

- We found no published API for DDS eBilling, so the platform produces an **entry-ready worksheet** per Regional Center instead of submitting automatically.
- The worksheet layout must match each center's invoice screen. **We need screenshots or exports of each center's eBilling invoice** from T&K in discovery.
- Unit rounding rules (for example 15-minute or hourly units) must be confirmed per service code.

## Private-pay billing

Facility consulting and training are invoiced directly:

- Rates per customer and service, effective-dated.
- Invoice per customer per month or per engagement.
- PDF invoice by email; payment recorded manually (or via an accounting integration later).

## Open items

See [Open questions](../06-decisions/open-questions.md): vendor numbers, service codes and sub-codes, unit rules, per-center invoice layouts, rates, private-pay terms, current monthly invoice volume.
