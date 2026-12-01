# Feature specs

One spec per feature of the legacy app, describing the behavior v2 must match.

Spec items are numbered `<PREFIX>-NN` (for example `SALE-03`). When an item is implemented, it maps to one test and to rows in [docs/PARITY.md](../PARITY.md).

| Spec                                                 | Prefix  | Purpose                                                                                                                          |
| ---------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [app-shell.md](app-shell.md)                         | `SHELL` | App startup (splash, fonts, language, push, sync), routing between unpaired / locked / operating, and global UI primitives.      |
| [pairing.md](pairing.md)                             | `PAIR`  | Binds a device to a business unit through a device PIN and admin approval, and handles losing the pairing.                       |
| [auth-pin.md](auth-pin.md)                           | `AUTH`  | Unlocks a paired device with a 4-digit secret verified offline, and lets the advisor change it.                                  |
| [home.md](home.md)                                   | `HOME`  | Access screen (unit and cash context, open cash) and Home tab (today's summary, shortcuts, recent activity).                     |
| [sales.md](sales.md)                                 | `SALE`  | Disburse, list, inspect, edit and renew credits from the open cash, local-first and offline.                                     |
| [pre-sales.md](pre-sales.md)                         | `PRE`   | Credit applications submitted for back-office review instead of direct disbursement.                                             |
| [customers.md](customers.md)                         | `CUST`  | Register, pick, view and edit customers and their references, all against the local database.                                    |
| [identity-verification.md](identity-verification.md) | `IDV`   | Per-organization gate that verifies a customer's identity (document and/or selfie) before or after creation, or before a credit. |
| [collections.md](collections.md)                     | `COLL`  | Daily collection route: register payments or missed payments, and request/consume approval codes.                                |
| [operations.md](operations.md)                       | `OPS`   | Manual cash movements (expenses, withdrawals, incomes) and expense requests for office review.                                   |
| [cash.md](cash.md)                                   | `CASH`  | The daily cash session: opened at access, holds all money operations, closed from a summary screen.                              |
| [geolocation.md](geolocation.md)                     | `GEO`   | Records the phone's location on sales, applications, payments and missed payments per organization policy.                       |
| [notifications.md](notifications.md)                 | `NOTIF` | OneSignal push and an inbox of notifications since the current cash opened, with read status and routing.                        |
| [profile-settings.md](profile-settings.md)           | `PROF`  | The "More" tab: advisor identity, links to profile and other screens, language selection and About.                              |
| [offline-sync.md](offline-sync.md)                   | `SYNC`  | Local SQLite replica synced via PowerSync, CRUD upload batches, and the photo attachment queue.                                  |

## Related

- [../LEGACY_ISSUES.md](../LEGACY_ISSUES.md): issues found in the legacy app, by feature, awaiting owner review.
- [../DESIGN_GAPS.md](../DESIGN_GAPS.md): where Figma and these specs differ, and what v2 does about it.
- [../STATUS.md](../STATUS.md): what v2 has built so far and what is still missing.
