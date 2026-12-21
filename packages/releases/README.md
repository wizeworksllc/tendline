# Releases

`@tendline/releases` · Status: **Built** (REL-17, REL-18, D-115). The release notes, and the rules for who reads which one.

## What it does

A pull request that changes what runs carries one short note. When a release is cut, the waiting notes get its number. The staff and consultant apps show each person the changes to pages they use, the console shows all of them, and tendline.app shows the ones marked for it.

## Write a note

Add `notes/next/<short-name>.json` in the same pull request:

```json
{
  "kind": "new",
  "apps": { "staff": { "roles": ["owner", "operations"], "place": "customers" } },
  "website": true,
  "requirements": ["BILL-07"],
  "en": { "title": "Add a customer in one step", "text": "Pick the place, type the first rates and save." },
  "es": { "title": "Agregue un cliente de pago en un paso", "text": "Elija el lugar, escriba las primeras tarifas y guarde." }
}
```

| Field | Holds |
| --- | --- |
| `kind` | `new`, `changed` or `fixed`. `internal` for a change nobody outside WizeWorks can notice |
| `apps` | The apps it is in: `staff`, `field`, `portal`, `console`. In `staff` and `field`, `roles` is who it is for (left out: everyone) and `place` is the page it opens, one of `RELEASE_PLACES` in contracts |
| `website` | `true` to show it on tendline.app too |
| `requirements` | The requirement IDs |
| `pull` | Left out: the cut fills it in from the merge |
| `en`, `es` | A title, then one or two sentences on what the person can do now. A console-only note has no `es` |

An internal note has an English title and nothing else:

```json
{ "kind": "internal", "requirements": ["REL-17"], "en": { "title": "What changed, in a few words" } }
```

A note never names an agency or a person, and never describes a security problem (REL-11): make that one `internal` and say it plainly without the detail.

## Cut a release

1. `pnpm release:cut minor` (or `patch`, or `major`). It moves `notes/next` to `notes/<version>` and dates it.
2. Open a pull request with that change and merge it.
3. Tag the merged commit `v<version>`. The release stops if the tag and the notes do not match.

The number is in the code, not only in the tag, because one image goes to every environment (REL-02).

To fix a word in an old note, change its file in a pull request.

## Use it

| Use | Call |
| --- | --- |
| Read and check every note | `loadReleases(NOTES_DIR)` |
| One person's What's new | `whatsNew(releases, reader)` |
| Their unread count | `unreadCount(releases, reader)` |
| The website's notes | `websiteReleases(releases)` |

| | |
| --- | --- |
| Requirements | REL-06, REL-11, REL-17, REL-18, REL-19, MKT-08 |
| Specified in | [Release: release notes](../../docs/05-delivery/release.md#release-notes) |

Rules for every workspace: [Repository layout](../../docs/03-architecture/repo-layout.md).
