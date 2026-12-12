# 017 — Golden Hour cannot give Sequoia Pines' house manager the portal, or a course of its own

**Status:** open
**Severity:** major
**Found by:** P02 · Golden Hour Group Home Training Co. · act 9
**Surface:** Staff app › Settings › Facilities; Users and roles › Portal users; Training
**Filed:** 2026-12-12
**Fixed:** —
**Confirmed by:** —
**Blocked on:** scope

## What happened

Bea wanted Thomas Ferreira-Nakamura, the house manager at Sequoia Pines, to see which of his staff finished her course. Exactly where it stops:

1. The facility page (Settings › Facilities › Sequoia Pines) has no contacts and no portal invitation.
2. Users and roles › Portal users: "Invite a family member or facility contact from a client's Contacts tab." Golden Hour has no clients, by design: it trains staff.
3. Training: "No courses yet … Once it is loaded for this agency, it shows here." Bea cannot make a course, and the page does not say who loads one or how to ask.

## What should have happened

A training company can name a facility's house manager on the facility, invite them to the portal, give a course to the facility's staff, and the house manager sees who finished it.

## Why it matters

It is the third of Bea's three reasons for buying ("The house manager should see which of her staff finished the course"), and the thing that sold her: she saw T&K's facility portal with its staff training bars.

## Where it lives

A house manager is a client contact marked house manager of residents (docs/03-architecture/api.md, `houseTraining`; data-model.md CourseEnrollment: a contact's enrollment needs `contact_id` and `client_id`). Courses are loaded by an engineer with `pnpm --filter @tendline/db load-course` (data-model.md, Course).

## What it would take

A facility contact that is not tied to a client (schema, RLS, portal home and shift roster for a facility without residents), enrollments for a facility's staff, and a way for an agency to add its own course (upload lessons and questions) or to ask Tendline to load one. Larger than the surface under test.

The Training empty state should at least say who loads a course and how to ask; that wording waits on the decision of who does it.

## Rating effect

Staff › Training: Ease 4 for an agency with no courses.
