# White-label design system

`@tendline/ui` · Status: **Started**. Tendline theme tokens, the icon set and the sidebar.

## What it does

Components and design tokens that every front end paints with the tenant's colors, logos and fonts at runtime. The Tendline brand (`/brand`) is only one theme: the console's, plus the "Powered by Tendline" credit.

| | |
| --- | --- |
| Requirements | TEN-03, PLAT-08 (WCAG 2.1 AA) |
| Specified in | [Tendline brand guide](../../brand/tendline-brand-guide.md) |
| Depends on | i18n |
| Future repository | tendline-platform |

## What is here

- `@tendline/ui/tendline.css`: the Tendline platform theme for Silica UI, the type scale (13 to 40 px, ratio 1.2) and radius by role. Import it after `@plugin "@wizeworks/silicaui";`. This is the only place raw brand colours may live (`pnpm check:slop` enforces it).
- `@tendline/ui/icons`: the one icon set, Lucide. Add an icon here before an app uses it.
- `@tendline/ui/app-sidebar`: the staff and console sidebar, built to [Navigation](../../docs/07-standards/navigation.md). Presentational only.
- Status colours: `success` (Forest, #1F7A45) and `warning` (Amber, #8A5300), both dark enough for text on white. Always with a word or icon.

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
