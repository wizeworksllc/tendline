# Navigation: the sidebar

Status: **Draft**. Build to this spec exactly. If something here is wrong or missing, change this doc in the same PR as the code (see [CLAUDE.md](../../CLAUDE.md)).

Reference mockup: [Tendline Staff: Approvals](https://claude.ai/artifact/BSsqbv5TY8yRt5HM88kZgx). Open it in Play and use the panel button to see both states. Where the mockup and this doc disagree, this doc wins.

Requirements: NAV-01 to NAV-16 (bottom of this doc, and in [requirements](../01-product/requirements.md)). Put the IDs in commit messages and test names.

## 1. Where it is used

Every app people work in has this sidebar on a laptop or desktop: it says "you are here to do something". Only the sites people read, `apps/site` and `apps/www`, have a title bar instead (Brandon, 2026-12-11).

| App | Navigation |
| --- | --- |
| `apps/staff` | This sidebar, with tenant branding |
| `apps/console` | This sidebar, with the Tendline theme. No pinned clients, no on-call status |
| `apps/field` | This sidebar from 1024 px, with tenant branding, search (§13), the places in §4 "Consultant app", then the sync card (D-66: "All sent" with "Last sent 11:42 AM", "2 waiting to send", "No signal", "1 not accepted") above the person; in the rail its icon alone. No pins. The settings button opens `/settings`. Sign out sits beside the person, as in the other apps; what waits to send stays sealed on the device and sends after the next sign-in. The collapse choice is kept on the device (`tl_sidebar` cookie). Under 1024 px the shared phone navigation: a `Dock` (Today, Individuals, Crisis, Chat with an unread badge, More) and the More sheet (§11), but not its top bar (`phoneBar={false}`): each page keeps its own bar: the agency's tile or the way back, the Crisis call button, then the search and sync icons, with the page's title under it, with the sync card under it while something waits. Task screens (a visit, a session) have a footer action instead of the dock (`phoneDock`); a News and library article keeps the dock, and its confirm bar sits just above it (`dockShows` in `lib/places.ts`). There is no Me page (D-91): its lists are places of their own, and `/me` opens Settings (`lib/places.ts`, `components/field-sidebar.tsx`) |
| `apps/portal` | From 1024 px this sidebar (`portal-sidebar.tsx`, `phoneNav={false}`): the agency, Home, Documents, Goals for a family (GOAL-06, D-87; anyone with a facility contact row reads the portal as a facility and has none), Shifts for a house manager (the roster they keep, PORTAL-04; `me.houseManager`; `/shifts` is the Week, and stays current on `/shifts/month`, `/shifts/day`, `/shifts/list` and a shift's pages), Training when they have a course or are a house manager (their staff's training is there), and Help, then the person as Family or Home staff. No search. Sign out sits beside the person, as in the staff app; under 1024 px it is on Help. The fold choice is kept on the device in a cookie. Under 1024 px a top bar per page and a `Dock` at the bottom with the same places, five at most (a house manager, or a family with a course), so the portal dock has no More (`lib/places.ts`). News and library items sit under Documents, and Documents stays current on `/library/[id]`. Documents has a count when plans wait for the person's signature (PORTAL-03, `me.toSign`), in the sidebar and on the dock icon's corner, and a screen reader hears "Documents, 1 to sign". The other language is at the end of each main screen's top bar at every width. From 1024 px the crisis line is a card in the sidebar footer above the person ("Crisis line", the number from branding, "Any time, day or night"; the whole card calls), so it is one tap away on every page; folded to the rail it is its icon alone, named "Crisis line (559) 555-0100, any time, day or night". Under 1024 px it is the first card on Home and on Help. From 1024 px a page with a way back shows it as words above the title ("‹ Back"), and a page's own actions (Download PDF) sit beside the language |
| `apps/site` | None |

### The Crisis call button (NAV-16, CRISIS-07, D-162)

The office and consultant apps have one red button, first in the sidebar, above Search and outside the part that scrolls. In the rail it is its icon with a tooltip; under 1024 px it is in the top bar of every page, and under 360 px there it has its words without the icon, so the Spanish ones fit. It is `CrisisCallButton` from `@tendline/ui/crisis-call`, drawn by `AppSidebar` and by the consultant app's bars, and it shows only inside that app's `CrisisCall` provider, so the console and the portal have none. No other button in the navigation is red. While a call is open it says "Back to call" with the time. Crisis mode dims the navigation, but not this button.

## 2. Where the code goes

| Piece | Location | Rules |
| --- | --- | --- |
| `AppSidebar` component | `packages/ui/src/components/app-sidebar/` | Presentational only: props in, events out. No fetching, no routing imports, no role logic |
| Nav item registry | `apps/staff/lib/nav.ts` (and `apps/console/lib/nav.ts`) | One typed array: id, label key, href, icon, required permission, count key, requirement ID |
| Data wiring | `apps/staff/components/sidebar/` | Server component reads session, permissions, counts, on-call, pins, preference; passes props to `AppSidebar` |
| Icons | `@tendline/ui/icons` | Add each Lucide icon there first (see §6) |
| Strings | `@tendline/i18n` | Keys under `nav.*`; terminology overrides apply (TEN-04) |
| Tokens | `packages/ui/src/tokens/tendline.css` | New tokens in §5 go here, nowhere else |

`AppSidebar` props (TypeScript, exact names):

```ts
type SidebarProps = {
  tenant: { name: string; initials: string; logoUrl?: string; switchable: boolean; href: string };
  sections: Array<{ id: string; label?: string; items: SidebarItem[] }>;
  pinned?: { label: string; items: PinnedClient[] };       // omitted = section hidden
  user: { name: string; role: string; initials: string; settingsHref?: string; settingsCurrent?: boolean };
  collapsed: boolean | null;                                 // null = no saved choice yet; the viewport decides (§11)
  onCollapsedChange: (collapsed: boolean) => void;
  onSearch?: () => void;                                     // omitted = search button hidden
  dock?: string[];                                           // the ids the phone dock holds, at most 4; default: the first 4 places
  phoneBar?: boolean;                                        // false when each page has its own top bar (the consultant app)
  phoneDock?: boolean;                                       // false on a task screen whose footer action takes the dock's place
  poweredBy: boolean;                                        // false in apps/console
  labels: { nav: string; collapse: string; expand: string; search: string;
            switchAgency: string; settings: string; menu: string;
            poweredBy: string };                             // the words only ("Powered by"); the logo follows
  linkAs?: ElementType;                                      // the app's link (Next's Link); default <a>
};
type SidebarItem = {
  id: string; label: string; href: string; icon: LucideIcon;
  current: boolean; count?: number;
  countLabel?: string;                                       // added to the accessible name: "4 need review"
  status?: { text: string; tone: "success" };
};
type PinnedClient = { id: string; initials: string; detail: string; href: string };
```

## 3. Anatomy (top to bottom)

1. **Header**: agency tile + agency name, and the collapse button on the right.
   - Tile: 32 × 32, radius 8. The tenant logo (`logoUrl`, `object-fit: contain` on white) if set; otherwise the tenant initials, 13 px bold, white on tenant primary.
   - Name: 15 px, weight 700, one line, ellipsis.
   - When `tenant.switchable` is true (the user belongs to more than one agency), the tile and name are one button with a `ChevronsUpDown` icon that opens the agency list. Choosing one navigates to that agency's domain, where the user signs in (sessions never cross tenants, TEN-02). When false, the tile and name are a link to Today with no chevron.
2. **Search**: a full-width button, "Search…" with a `Ctrl K` key hint (`⌘K` on macOS). It never shrinks: the sidebar list scrolls under it (page review S06). It calls `onSearch`, which opens the search palette (§13). Hidden when `onSearch` is not given.
3. **Primary group** (no heading): Today, Notices, Team messages, News and library, Tasks, Visits, Clinical notes.
4. **Caseload**: Referrals, Messages, Individuals, Authorizations, Regional Centers, Services, Community partners, Visits, Plans, Training.
5. **Operations**: Crisis line, Staff, Directory, Calendar, Billing, Time, Time off, Reports.
6. **Pinned clients** (staff app only, §9).
7. **Footer**, pinned to the bottom: in the consultant app the sync card (`status`, §5); the user's avatar (initials on tenant tint), name and role, which open a menu of the person's own pages (D-104) and, under a divider, What's new (REL-18): with something unread the item has a count and the avatar a dot, and on a phone More has the dot; then a settings button for someone who may open agency settings; under a Stone divider, the "Powered by Tendline" credit.

Section headings are sentence case, 13 px, weight 600, Slate. Never uppercase, never tracked (see [Do not do](do-not-do.md) §2).

The nav list scrolls on its own if it is taller than the window; the header and footer stay in place.

## 4. Items, by role

Items a user may not open are **not rendered**: never shown disabled, never shown with a lock. Filter on the server from the same permission map `@tendline/auth` uses for the API (see [Roles and permissions](../01-product/roles-and-permissions.md)).

| Item | Icon | Route | Shown to | Count | Requirement |
| --- | --- | --- | --- | --- | --- |
| Today | `CalendarDays` | `/today` | All staff roles | – | DASH-01 |
| Notices | `Bell` | `/notifications` | All staff roles | Their unread notices | PLAT-04 |
| Team messages | `MessagesSquare` | `/conversations` (stays current on `/conversations/[id]`); the dock says Chat | All staff roles | Messages from colleagues they have not read | MSG-03 |
| News and library | `Newspaper` | `/library` | All staff roles | Items waiting for them: required and not confirmed for the live version, announcements not opened, items changed since they read them | CONTENT-01 |
| Tasks | `ListTodo` | `/tasks` (stays current on `/tasks/[id]`) | All staff roles | Their own open tasks that are overdue or due today | TASK-04 |
| Visits | `MapPin` | `/visits/list` (stays current on every `/visits` page) | BCBA supervisor, Owner, Operations | Logs needing review in the user's scope | VISIT-35, APPR-01 |
| Clinical notes | `NotebookPen` | `/notes` (stays current on one note) | BCBA supervisor, Owner, Operations | – | VISIT-36 |
| My training | `GraduationCap` | `/my-training` | All staff roles, only while they have a course | Their courses not finished | LMS-02 |
| Referrals | `Inbox` | `/referrals` | Owner, Ops | Open referrals with less than 24 h left or overdue | REF-01 |
| Messages | `Mail` | `/messages` | Owner, Ops | Messages from the website's contact page not marked done | WEB-16 |
| Individuals | `Users` | `/individuals` | All staff roles | – | CLIENT-01 |
| Authorizations | `ShieldCheck` | `/authorizations` | Owner, Operations, Billing, BCBA (own individuals) | `authorizations`: ends within 30 days or under 20% left, no renewal requested; not for Billing | AUTH-08 |
| Regional Centers | `Landmark` | `/regional-centers` | Owner, Ops, Billing | – | PLAT-07 |
| Services | `Tag` | `/services` | Owner, Ops, Billing | – | PLAT-07 |
| Community partners | `Building2` | `/community-partners` | Owner, Ops, Billing | – | VISIT-17 |
| Plans | `FileText` | `/plans` | Owner, Ops, BCBA | – | CLIENT-04 |
| Training | `GraduationCap` | `/training` | Owner, Ops, BCBA, Consultant | – | LMS-02 |
| Incidents | `ShieldAlert` | `/incidents` (stays current on `/incidents/[id]`) | All staff roles | Incidents waiting for their review, for those who review any (Owner, Ops, a BCBA with people they supervise) | QA-02 |
| Crisis line | `PhoneCall` | `/crisis` | Owner, Ops, BCBA, Crisis line consultant | – (status, §8) | CRISIS-01 |
| Staff | `IdCard` | `/staff` | Owner, Ops | People with a credential that is lapsed, missing or expiring within 30 days | STAFF-01 |
| Directory | `Contact` | `/directory` | All staff roles | – | STAFF-07 |
| Calendar | `CalendarDays` | `/calendar` | All staff roles | – | CONTENT-09 |
| Billing | `Receipt` | `/billing` | Owner, Ops, Billing | Visits on hold: this month's, plus last month's for Regional Centers not marked entered | BILL-01 |
| Time | `Clock` | `/time` | All staff roles | Time outside visits waiting for the user's approval (Owner, Ops, a BCBA for their team) | TIME-01 |
| Time off | `CalendarOff` | `/time-off` | All staff roles | Requests for time off waiting for the user's decision (Owner, Ops, a BCBA for their team) | PTO-01 |
| Reports | `ChartColumn` | `/reports` | Owner, Ops | – | DASH-02 |

A section with no visible items is not rendered (no empty heading). Settings and Audit live behind the footer settings button, not in the main list, and no settings page is pulled up into the sidebar (D-104). Each main page opens the settings behind it from its **Set up** button (D-147, [Components](components.md)). The person's own pages (Profile, Language, Sidebar and My calendar in the staff app; Profile, My hours, Language, Security and My calendar in the consultant app) are the menu on their name, not settings. A page for an add-on is shown only while the operator has that add-on on for the agency: My calendar and Settings: Calendar sync need `calendar_sync` (CAL-01, CAL-02). The portal and the console have no pages about the person, so the name there is text, not a menu.

### Consultant app

The consultant app's places, in order (NAV-15, D-91). Every staff role may sign in to it, and each person sees only their own work there. The registry is `apps/field/lib/places.ts`; a test checks that each place has a page.

| Item | Section | Icon | Route | Shown to | Count or status | Requirement |
| --- | --- | --- | --- | --- | --- | --- |
| Today | – | `CalendarDays` | `/` (stays current on a visit and a session) | Everyone | Green "Visit under way, 25 min" while checked in | DASH-01 |
| Visits | – | `CalendarRange` | `/visits` (stays current on every `/visits` page and on a session) | Everyone | Visits to submit or sent back | VISIT-35, SCHED-05 |
| Tasks | – | `ListTodo` | `/tasks` | Everyone | Their open tasks overdue or due today | TASK-04 |
| Notices | – | `Bell` | `/notifications` | Everyone | Their unread notices | PLAT-04 |
| Individuals | Caseload | `Users` | `/individuals` (stays current on a plan) | Everyone | – | VISIT-15 |
| Regional Centers | Caseload | `Landmark` | `/regional-centers` | Everyone | – | VISIT-18 |
| Community partners | Caseload | `Building2` | `/community-partners` | Everyone | – | VISIT-18 |
| Clinical notes | Caseload | `NotebookPen` | `/notes` (stays current on one note and on New note); the dock says Notes | Everyone | – | VISIT-24, D-128 |
| Incidents | Caseload | `ShieldAlert` | `/incidents` | Everyone | – | QA-02 |
| Crisis line | Caseload | `PhoneCall` | `/crisis`; the dock says Crisis | Everyone | Green "On call until 8 PM" during their shift | CRISIS-01 |
| Team messages | Team | `MessagesSquare` | `/conversations`; the dock says Chat | Everyone | Messages they have not read | MSG-03 |
| News and library | Team | `Newspaper` | `/library` | Everyone | – | CONTENT-01 |
| Directory | Team | `Contact` | `/directory` | Everyone | – | STAFF-07 |
| Time and mileage | My job | `Clock` | `/time` | Everyone | – | TIME-01, EXP-05 |
| Time off | My job | `CalendarOff` | `/time-off` | Everyone | – | PTO-01 |
| My training | My job | `GraduationCap` | `/training` | Everyone | – | LMS-02 |
| My supervision | My job | `ClipboardCheck` | `/supervision` | Consultant | – | SUP-03 |

## 5. Visual spec

The sidebar is Silica's `Sidebar` from `@wizeworks/silicaui-react` (`SidebarProvider`, `SidebarHeader`, `SidebarGroup`, `SidebarItem`, `SidebarFooter`). On a phone it is Silica's `Navbar`, `Dock`, and a bottom `Drawer` with `Menu` lists (`phone-nav.tsx`). The look below is the design canvas, and it is set once, in the theme (`packages/ui/src/tokens/tendline.css`, the "Silica's Sidebar" block), never with class strings in the component. Silica's own default (white panel, uppercase headings, tinted current item) breaks the rules at the end of this section, which is why the theme sets it.

| Part | Silica piece | Look |
| --- | --- | --- |
| Panel | `Sidebar` | 264 px wide, 68 px as a rail. Warm surface (`--sidebar-surface`, mixed from Stone and Paper). 14 px by 12 px padding, 18 px between regions, no lines between them. From 1024 px no line on the right: the page panel's outline takes its place. Under 1024 px it is not shown |
| Frame and page panel | The app shell in every app's root layout (`.app-frame` with `data-nav`, and `.app-canvas`, set in the theme) | Where the app's navigation shows, its surface (`--sidebar-surface`) is the whole frame, and the page sits in it as a Paper panel with a 12 px radius (`--radius-box`) and a 1 px Stone outline, 8 px in from every edge the navigation does not hold. Staff, console, field and portal (`data-nav="side"`): from 1024 px, 8 px from the top, right and bottom. `data-nav="top"` is kept in the theme for an app with a header, and none uses it now. The panel scrolls; the navigation and frame stay still. A task screen's action footer is the panel's bottom strip (`--action-footer-h`, 72 px, marked `data-action-footer`): the scrolling part stops above it, so it never covers the scroll bar. Below those widths the page fills the screen on Paper |
| Tenant tile | `Avatar` (rounded, primary) or the logo, then the name, in `SidebarHeaderBrand` | 32 px tile with an 8 px radius. In the rail the tile stays, above the collapse button |
| Collapse button | `SidebarTrigger` | 32 px, quiet text colour |
| Search | `Button` (the plain default) with `Kbd` | Full width, white with a Stone border. In the rail: a square icon button |
| Group heading | `SidebarGroupLabel` | 13 px, semibold, Slate, sentence case. In the rail a 1 px Stone line stands in for it |
| Item | `SidebarItem` rendered as the app's link | 36 px tall, 8 px radius, 18 px icon, quiet text (`--sidebar-muted`). Hover: a light Stone wash. Current: white, Graphite, semibold, a 1 px Stone inset outline, the icon in primary. In the rail: 44 by 40 px, centred |
| Count | `Badge` (primary, small) in `trailing`; in the rail a smaller one on the icon's corner (`Indicator`) | |
| On-call status | `Status` (success) and the words under the label; in the rail a dot on the icon's corner | |
| Sync card (consultant app only, `status`, D-66) | Silica `Card` with `row-link-host`; `SyncCard` and `SyncButton` from `@tendline/ui/sync-card` | Above the person: a white card with the 1 px Stone border, 12 px radius and 10 by 12 px padding. A 32 px round icon on a soft tint of the state's token (success: `CloudCheck`; warning: `CloudUpload`; neutral: `CloudOff`; error: `AlertTriangle`), then the title (14 px, 600, ink) over the line (12 px, Slate), then a `ChevronRight` when something waits or was refused. The words carry the state, never the colour alone. One link to Waiting to send over the whole card. In the rail: the icon alone in a 44 px link to the same place, named by the title and line ("All sent, last sent 11:42 AM"), with that as its tooltip and a dot on its corner while something waits. Under 1024 px: the 36 px icon alone at the end of a main screen's top bar, the same name and dot, and the card under the top bar, full width in the page padding, only while something waits or was refused |
| You | `Avatar` on the primary tint, name and role. With pages about the person, they are a ghost `Button` that opens a `DropdownMenu` of them under the heading "Your settings", the page open marked; the button is named by the name in it (PLAT-08). Then a Settings icon `Button` (ghost; the plain button while on Settings) only for someone with agency settings (D-104) | In the rail: the avatar opens the same menu to its right, above the Settings button |
| Credit | `Divider`, then "Powered by" and the Tendline logo; in the rail the symbol alone | |

Not allowed here (in addition to [Do not do](do-not-do.md)): a coloured bar on the left of the current item, filled coloured backgrounds on items, shadows, gradients, glass, uppercase headings, emoji, hover fly-out menus, and nested sub-menus. Sub-navigation lives in the page as tabs.

## 6. Icons

Use Lucide through `@tendline/ui/icons` only. Before building, add the missing exports there: `Inbox` (already exported), `MapPin`, `FileText`, `ChartColumn`, `Search`, `PanelLeftClose`, `PanelLeftOpen`, `ChevronsUpDown`, `Settings2`, `Pin`. Icons are always `aria-hidden`; the label carries the meaning.

## 7. Collapse and expand (NAV-03, NAV-04, NAV-05)

- The collapse button sits at the header's right edge. Icon `PanelLeftClose` when expanded, `PanelLeftOpen` when collapsed. It has `aria-controls` pointing at the `<nav>` and `aria-expanded`.
- Keyboard: **Ctrl + [** toggles on every platform (not ⌘[, which is Back in macOS browsers). Ignore it while focus is in an input, textarea, select or contenteditable.
- Animation: `width` and `flex-basis` over 200 ms, `cubic-bezier(.2,.7,.2,1)`. Labels are removed from view at the start of collapsing and shown at the end of expanding, so text never wraps mid-animation. Under `prefers-reduced-motion: reduce`, no transition.
- No hover-to-expand. Collapsed items show a tooltip with the label on hover (300 ms delay) and immediately on keyboard focus, placed to the right.

**Remembering the choice (decided default):**
- Stored per staff member in `user_preferences.sidebar_collapsed` (tenant-owned table, RLS, migration 0032) through `PATCH /api/v1/me/preferences`. Built.
- Mirrored in a `tl_sidebar` cookie (`1` collapsed, `0` expanded; path `/`, SameSite=Lax, one year) so the server renders the right width on the first paint. No layout shift on load.
- On a device with no cookie yet, the server paints from the stored preference and the browser then writes the cookie, so the choice follows the user across devices.

## 8. Live data (NAV-06, NAV-07)

- Counts come from one call, `GET /api/v1/me/nav-counts`, returning only the keys the user may see: `{ "notices": 3, "approvals": 4, "referrals": 2, "billingHolds": 2, "expiringCredentials": 1, "myTraining": 1, "news": 2 }`. `myTraining` is there only when the person has a course; My training shows only then, even at 0. Refresh on page load, when the window regains focus, and every 60 s while visible. Never more often.
- A count of 0 shows no badge. Over 99 shows `99+`. Counts carry no client data.
- **On-call status** comes with `GET /api/v1/me/nav-counts` as `onCallUntil` (the end of the signed-in person's current shift, local time). When the signed-in user has a current shift, the Crisis line item shows a second line: a 7 px success dot and "On call until 8 PM" in `--color-success`, 12 px, weight 500 (time in the tenant's time zone, i18n formatted). When collapsed, the dot sits on the icon's top-right and the text moves into the item's accessible name. No shift: show nothing.

## 9. Pinned clients (NAV-08, NAV-09)

Decided default: included in the staff app, because supervisors return to the same few clients all day. It shows the minimum: no full names, no addresses, no cities, no diagnoses.

- Each pin shows the client's initials (26 px circle, white with a Stone border) and the service (`Crisis`, `FBS`). Nothing else.
- Up to 5 pins per user, ordered by when they were pinned. Users pin and unpin from the client page ("Pin to sidebar" / "Unpin") and from Settings, Sidebar, which lists the pins. The pin button is not offered once 5 are pinned.
- Stored in `user_pinned_clients` (`tenant_id`, `staff_id`, `client_id`, `pinned_at`), with RLS (migration 0032). Built. The API returns only pins for clients still in the user's scope; a pin whose client leaves the user's scope (reassigned or discharged) disappears without an error.
- Users can hide the whole section in Settings, Sidebar (`user_preferences.show_pinned`).
- Collapsed: initials only, with the initials and service in the tooltip.
- Opening a pin is a normal client page view, audited there.

## 10. Accessibility (NAV-10)

- Markup: `<aside>` holding one `<nav aria-label={labels.nav}>`. Group headings are real text, and each group is a `<ul>` with an `aria-labelledby` pointing at its heading.
- Every item is an `<a href>`, with `aria-current="page"` on the current one.
- In the collapsed state the label stays in the DOM, visually hidden (`sr-only`), so screen readers and translations use the same text. Don't use `aria-label` for item names. Counts and on-call status are added to the hidden text: "Approvals, 4 need review"; "Crisis line, on call until 8 PM".
- Tab order follows the visual order. The collapse button is reachable by keyboard and has a visible focus ring.
- Targets are at least 44 × 44 in the rail and at least 36 px tall when expanded (touch devices expanded: 44).
- All text meets 4.5:1 (the values in §5 are checked). Status is never colour alone.

## 11. Responsive (NAV-11)

| Viewport width | Default | Behaviour |
| --- | --- | --- |
| 1280 px and up | Expanded (or the user's saved choice) | Sidebar pushes content |
| 1024 to 1279 px | Collapsed rail (the saved choice applies once the user has made one) | Expanding pushes content |
| Under 1024 px | Hidden | A top bar with the agency tile, and a `Dock` fixed to the bottom, where the thumb is. The dock holds the first four places this role sees, in sidebar order (or the ones the app names with `dock`, as the consultant app does), each with its count, then **More**. Each dock label is one line: a place whose name would wrap has a short dock label (`dockLabel`; "News and library" shows as "News", "Noticias y biblioteca" as "Noticias"), and the More sheet and sidebar keep the full name. Anything still too long ends in an ellipsis. More opens a bottom sheet made for the phone, not the desktop sidebar (Silica `Drawer` from the bottom, as tall as its contents up to 85% of the screen, rounded on top, over a scrim). Under its "More" title and close button it holds search, then only the places the dock has no room for, under their section headings, then pinned clients, then you and Settings, then the credit. Rows are 44 px high. The current page is the white tile with a primary icon, as in the sidebar. More shows as current when the page is not one of the four, and carries a dot when a place behind it has a count. Focus is trapped in the sheet; Esc, a scrim tap, the close button or choosing an item closes it. The dock clears the phone's home indicator, and pages keep their last row clear of it |

## 12. Language and white-label (NAV-12, NAV-13)

- Every string comes from `@tendline/i18n` (`nav.today`, `nav.approvals`, …). Labels pass through the tenant's terminology overrides (for example "Individuals" becomes "Members").
- Design for Spanish at about 30% longer: labels are one line with an ellipsis, and the full text appears in a tooltip only when truncated.
- The staff app is bilingual (NAV-12, built): the person picks English or Español in Settings: Language, saved for the person on every device.
- The consultant app is bilingual (VISIT-11, built): the person picks English or Español in Settings: Language. Times keep a no-break space before AM and inside "a. m.", so a line never splits them.
- Tenant primary colour, tint, logo and name come from tenant branding at runtime. Nothing agency-specific is in code.
- "Powered by Tendline" always uses the Tendline mark and wordmark from `/brand` in their own colours, never the tenant's. In the rail, only the mark shows, with "Powered by Tendline" in its tooltip.

## 13. Search palette (PLAT-05)

One place to jump anywhere: Silica's `CommandPalette`, wrapped as `SearchPalette` in `packages/ui/src/components/search-palette/`. It opens from the search button at the top of the sidebar, from `Ctrl K` (`⌘K` on macOS) on any page, from the search button in the phone top bar, and from the top of the More sheet.

| Part | Behavior |
|---|---|
| Opening | Lists **Go to**: the places this role sees, in sidebar order, then Settings. Nothing else, so it opens short |
| Actions | Typing finds what this person may do, such as Add service or Report incident, first, under **Do**, each with a plus. Every word typed must be in the action's name, its line or its other words (`shared.actions`), in any order and with accents ignored, so "create service" finds Add service. The list and the right each action needs are in `apps/staff/lib/palette-actions.ts` (D-147). Staff app only |
| Settings pages | Typing also finds each settings page this person may open and their own pages, by name, what it holds and more words (`settingsNav.find`), under **Settings** (D-104) |
| Typing | Adds the people who match, under **Individuals** and **Staff** (the tenant's words for both). A client row shows the full name, then the UCI, then the status when it is not active. A staff row shows the name and title, and "Inactive" when they are. Name, last name, initials and UCI all find a client |
| Scope | The server action builds the list for the signed-in role. A role that cannot open Staff does not find staff (NAV-02) In the consultant app it finds the person's own individuals and every colleague; a colleague opens at their row in the Directory. It needs a signal: with none, Go to still works |
| Privacy | `GET /api/v1/search-index` returns names, UCI and status only, and writes one audit event per read (PLAT-03). The words typed stay in the browser: never in a URL, a log or a request |
| Choosing | Enter or a click opens the record's page and closes the palette. Esc or a backdrop click closes it |
| Look | Sentence-case group headings, 44 px rows, a Stone tint on the highlighted row with a primary icon, white initials avatars for people |

## 14. Tests

| Test | Kind | Covers |
| --- | --- | --- |
| `NAV-01 renders sections and hides empty ones` | Unit (`AppSidebar`) | Structure |
| `NAV-02 shows only items the role may open` | Unit (registry) + e2e per role | §4 |
| `NAV-03 collapses and expands from the button` | e2e | §7 |
| `NAV-04 Ctrl+[ toggles, but not inside inputs` | e2e | §7 |
| `NAV-05 remembers the choice across reloads and devices with no layout shift` | e2e | §7 |
| `NAV-06 shows counts in scope only, and none for 0` | API + e2e | §8 |
| `NAV-07 shows on-call status only during a shift` | API + e2e | §8 |
| `NAV-08 pins show initials and service only` | Unit + e2e | §9 |
| `NAV-09 pins never return another tenant's or out-of-scope client` | `tests/isolation` | §9 |
| `NAV-10 has no axe violations in both states, keyboard only` | e2e (axe) | §10 |
| `NAV-11 becomes a dock and a More sheet under 1024 px with focus trap` | e2e at 390 and 1100 px | §11 |
| `NAV-12 Spanish labels fit or truncate with a tooltip` | e2e (es) | §12 |
| `NAV-13 paints with a second tenant's colours and logo` | e2e (demo-agency) | §12 |
| `NAV-14 no PHI in nav-counts or on-call responses or logs` | API + PHI check | §8 |

## 15. Done when

- [ ] Every NAV test above passes in CI.
- [ ] `pnpm check:slop` is clean for the files touched.
- [ ] It looks like the reference mockup at 1440 px in both states for T&K and for `demo-agency` in Spanish.
- [ ] Screenshots of expanded, collapsed, phone dock and More sheet states are in the PR.

## Requirements

| ID | Pri | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| NAV-01 | M | Sidebar structure | Header, search, primary, Caseload, Operations, pinned clients, footer, in that order; empty sections hidden |
| NAV-02 | M | Role-filtered items | Only items the user may open are rendered, from the shared permission map |
| NAV-03 | M | Collapsible | A button toggles between 264 px and a 68 px icon rail |
| NAV-04 | M | Keyboard toggle | Ctrl + [ toggles, except while typing |
| NAV-05 | M | Remembered per user | The preference persists across sessions and devices with no layout shift on load |
| NAV-06 | M | Counts | Approvals, referrals, billing holds and expiring credentials counts, scoped, refreshed at most every 60 s |
| NAV-07 | M | On-call status | Shown on Crisis line only during the user's current shift |
| NAV-08 | S | Pinned clients | Up to 5 per user; initials and service only; can be hidden |
| NAV-09 | M | Pins respect scope | Pins never expose a client outside the user's tenant or scope |
| NAV-10 | M | Accessible | WCAG 2.1 AA in both states; keyboard and screen reader complete |
| NAV-11 | M | Responsive | Rail at 1024–1279 px by default; dock and More sheet under 1024 px |
| NAV-12 | M | Bilingual | English and Spanish with terminology overrides; long labels truncate with a tooltip |
| NAV-13 | M | White-label | Tenant colour, tint, logo and name at runtime; Tendline credit in Tendline colours |
| NAV-14 | M | No PHI | Nav responses and logs carry no client data beyond pinned initials |
| NAV-15 | B | Consultant app places | The consultant app has every place it opens in the sidebar, the dock or More, with no page that is only a list of links; search finds places, the person's individuals and colleagues; the visit under way shows on Today's row (D-91). Under 1024 px Today's top bar also has the bell with the number of new notices (D-92) |
| NAV-16 | M | Crisis call button | First in the sidebar and in the top bar under 1024 px, in the office and consultant apps; it never scrolls away (CRISIS-07) |
