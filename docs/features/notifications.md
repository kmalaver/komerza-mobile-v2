# Notifications (push + inbox)

## 1. Purpose
Receive OneSignal push notifications for the paired device and keep an inbox of notifications sent since the unit's current cash was opened, with device-local read status, an unread indicator, and routing from a notification to the related screen.

## 2. Legacy files
- src/app/(main)/(more)/notifications.tsx
- src/contexts/NotificationsContext.tsx
- src/services/notifications.ts
- src/services/instance.ts (X-Device-Token / Accept-Language interceptor)
- src/lib/notifications/pendingRoute.ts
- src/app/(main)/(tabs)/_layout.tsx:23-32 (pending route consumer)
- src/app/_layout.tsx:12, 67-86, 98 (OneSignal init, permission, provider mount)
- src/contexts/PairingContext.tsx:37-96 (device PIN, OneSignal.login)
- src/i18n/index.ts:51-60, src/i18n/languages.ts:16-23 (OneSignal language)
- src/lib/powersync/connector.ts:24-32 (sends `locale` to the API for push language)
- src/components/Header/index.tsx:28-45 (bell + unread indicator)
- src/hooks/usePaymentApproval.ts:58, 88-107 (consumes notification data: approval code autofill)
- src/constants/config.ts:6 (OneSignal app id fallback)
- app.json:21, 33 (oneSignalAppId, onesignal-expo-plugin)
- src/locales/*/settings.json (`notifications.title`, `notifications.empty`)

## 3. Screens

**Notifications inbox** — route `/(main)/(more)/notifications`
- Reached from: bell icon in the header (all tab screens except More), or a push tap (via pending route).
- Header: back button, centered title.
- List: newest first; each item shows bell icon, title (bold if unread), body, received date-time; unread items have a highlighted background/border and a dot.
- Actions: tap item → mark read and, if the notification type maps to a route, navigate there; pull-to-refresh → refetch from API; screen focus → refetch.
- Empty state: large bell + "no notifications" text (no pull-to-refresh available in this state).
- Loading state: none (cached inbox is shown immediately; empty state shows while first fetch runs).
- Error state: none (API errors are silent; cached list stays).

**Header bell** (component in tab headers)
- Shows active bell icon when there is any unread notification, plain bell otherwise. Tap → inbox.

## 4. Flows

**F1 — App start / registration**
1. Root layout initializes OneSignal with the app id from env.
2. Requests OS push permission (no fallback-to-settings prompt).
3. Pairing provider computes/loads the device PIN and logs into OneSignal with it as external user id.
4. On every language change (including startup), OneSignal user language is set (es → `es`, en → `en`, pt-BR → `pt`).
5. On PowerSync credential fetch the app sends `locale` so the API stores the device language for pushes.

**F2 — Inbox sync**
1. When paired, cached inbox (AsyncStorage) and read ids are hydrated into memory (only if nothing is in memory yet).
2. Query `["device_notifications"]` runs (stale after 30 s; refetch on focus/mount; retry 1).
3. If a cursor exists, `GET /devices/notifications?after=<cursor>` is paged while `has_more` and page non-empty, advancing `after` to the max id of each page; without cursor a single request returns the full inbox.
4. If `opened_at` is null (no open cash) → clear cursor, inbox and read ids; show empty.
5. Otherwise drop cached items older than `opened_at`, overlay fetched items (server wins by id), sort by received desc, cap at 1000, persist; advance cursor to max fetched id; prune read ids not in the list.

**F3 — Push received in foreground**
1. Item built from push (id = `additionalData.notification_id`, else OneSignal id, else timestamp), prepended (deduped by id), persisted.
2. Inbox query invalidated (refetch).
3. Notification banner displayed.

**F4 — Push tapped (any app state)**
1. Pending route set to the inbox (`/(main)/(more)/notifications`).
2. Item added to inbox if not present and marked read; query invalidated.
3. Tabs layout, once the cash is open, consumes the pending route and pushes the inbox. If the app is not yet past pairing/password/cash-open, the route waits in memory until the tabs layout mounts with an open cash.

**F5 — Inbox item tap**
1. Item marked read (device only).
2. Route from data: `payment_approval_review` + sale_id → `/(main)/(sales)/sale_details` `{ saleID }`; `presale_review` approved + sale_id → sale_details `{ saleID: sale_id }`; `presale_review` + presale_id → `/(main)/(sales)/presale_details` `{ saleID: presale_id }`; `pre_movement_review` → `/(main)/(more)/pre_discharges`; otherwise no navigation.

**F6 — Unpair**
1. When the device becomes unpaired: inbox query removed, read ids cleared, AsyncStorage inbox/read/cursor keys removed.

## 5. Spec items

### Registration
- NOTIF-01: OneSignal is initialized on app start with the app id from `EXPO_PUBLIC_ONESIGNAL_APP_ID`. `src/app/_layout.tsx:70`
- NOTIF-02: OS push permission is requested on every app start without the "go to settings" fallback. `src/app/_layout.tsx:74`
- NOTIF-03: The OneSignal external user id is the device PIN (first 16 hex chars, uppercased, of SHA-256 over manufacturer-model-osBuild-deviceName-uniqueId), set whenever the PIN is known (paired or not). `src/contexts/PairingContext.tsx:38-71,92-96`
- NOTIF-04: The device PIN is reused from `@device_pin` when its length > 8; Android uniqueId = Android ID, iOS = random UUID persisted in `@device_unique_id`. `src/contexts/PairingContext.tsx:39-53`
- NOTIF-05: On language change, OneSignal language is set to `es` / `en` / `pt`; failures are logged and ignored. `src/i18n/index.ts:51-60`; `languages.ts:115-119`
- NOTIF-06: The PowerSync token request includes `locale` = current app language. `src/lib/powersync/connector.ts:27`

### Inbox fetch
- NOTIF-07: Inbox fetch is disabled while the device is not paired. `src/contexts/NotificationsContext.tsx:99`
- NOTIF-08: Inbox data is considered fresh for 30 s. `src/contexts/NotificationsContext.tsx:47,101`
- NOTIF-09: Without a cursor, exactly one request is made (no `after` param) and its items are the full inbox. `src/contexts/NotificationsContext.tsx:111-120`; `services/notifications.ts:22-26`
- NOTIF-10: With a cursor, requests are repeated with `after` = max id of the previous page while `has_more` is true and the page is non-empty. `src/contexts/NotificationsContext.tsx:114-122`
- NOTIF-11: When the response `opened_at` is null, cursor/inbox/read ids are cleared and the inbox is empty. `src/contexts/NotificationsContext.tsx:125-131`
- NOTIF-12: Cached items with receivedAt earlier than `opened_at` are dropped on merge. `src/contexts/NotificationsContext.tsx:134-135`
- NOTIF-13: Fetched items replace cached items with the same id (server wins over push-derived items). `src/contexts/NotificationsContext.tsx:136`
- NOTIF-14: Mapped item: id, title, body = `message`, data (null → undefined), receivedAt = `created_at` epoch ms. `src/contexts/NotificationsContext.tsx:52-58`
- NOTIF-15: Inbox is sorted by receivedAt descending and capped at 1000 items. `src/contexts/NotificationsContext.tsx:46,137-139`
- NOTIF-16: Cursor advances only to the max id of server-fetched items (lexicographic max, ids are UUIDv7), never from push items; unchanged when nothing new was fetched. `src/contexts/NotificationsContext.tsx:61,142-145`
- NOTIF-17: After a fetch, read ids not present in the resulting inbox are forgotten. `src/contexts/NotificationsContext.tsx:147-153`
- NOTIF-18: On mount (paired), cached inbox is shown immediately (marked stale so the API fetch still runs), and stored read ids are merged into memory. `src/contexts/NotificationsContext.tsx:176-188`
- NOTIF-19: Inbox screen refetches on every focus and on pull-to-refresh. `src/app/(main)/(more)/notifications.tsx:79-90`
- NOTIF-20: Storage read/write failures are swallowed (read → null). `src/contexts/NotificationsContext.tsx:63-78`

### Push handling
- NOTIF-21: Foreground push: item id = `additionalData.notification_id` → OneSignal notificationId → current timestamp string. `src/contexts/NotificationsContext.tsx:81-90`
- NOTIF-22: Foreground push is prepended to the inbox, replacing any item with the same id, capped at 1000, persisted, then the inbox query is invalidated. `src/contexts/NotificationsContext.tsx:200-204`
- NOTIF-23: Foreground pushes are displayed as system banners. `src/contexts/NotificationsContext.tsx:209-211`; `src/app/_layout.tsx:78-85`
- NOTIF-24: Push tap sets the pending route to the inbox. `src/contexts/NotificationsContext.tsx:48,220`
- NOTIF-25: Push tap adds the item if its id is not already in the inbox (does not overwrite) and marks it read. `src/contexts/NotificationsContext.tsx:223-227`
- NOTIF-26: Pending route is consumed (once) by the tabs layout only while a cash is open; later taps are consumed immediately via listener. `src/app/(main)/(tabs)/_layout.tsx:24-32`; `pendingRoute.ts:34-50`
- NOTIF-27: Taking the pending route clears it (single delivery). `src/lib/notifications/pendingRoute.ts:39-43`

### Read state & UI
- NOTIF-28: Read status is device-only, persisted as id list in `@notifications_read_ids`. `src/contexts/NotificationsContext.tsx:42,167-173`
- NOTIF-29: Tapping an inbox item marks it read. `src/app/(main)/(more)/notifications.tsx:96-97`
- NOTIF-30: `unreadCount` = number of inbox items not in read set; `hasUnread` = unreadCount > 0. `src/contexts/NotificationsContext.tsx:264-265`
- NOTIF-31: Header bell shows the active icon iff hasUnread; hidden on the More tab header (shows app version instead). `src/components/Header/index.tsx:28-45`
- NOTIF-32: Unread items render with bold title, info background/border and a dot; read items normal. `src/app/(main)/(more)/notifications.tsx:37-62`
- NOTIF-33: Title/body are rendered exactly as received (already localized by server). `src/app/(main)/(more)/notifications.tsx:50`
- NOTIF-34: Empty inbox shows icon + empty text instead of the list. `src/app/(main)/(more)/notifications.tsx:113-119`

### Routing
- NOTIF-35: `payment_approval_review` with sale_id → sale_details `{ saleID }`; without sale_id → no navigation. `src/lib/notifications/pendingRoute.ts:17-19`
- NOTIF-36: `presale_review` with `approved` and sale_id → sale_details `{ saleID: sale_id }`. `src/lib/notifications/pendingRoute.ts:20-24`
- NOTIF-37: `presale_review` not approved (or no sale_id) with presale_id → presale_details `{ saleID: presale_id }`; neither → no navigation. `src/lib/notifications/pendingRoute.ts:25-26`
- NOTIF-38: `pre_movement_review` → pre_discharges (no params). `src/lib/notifications/pendingRoute.ts:27-28`
- NOTIF-39: Unknown/missing type → no navigation (item still marked read). `src/lib/notifications/pendingRoute.ts:29-30`; `notifications.tsx:96-99`

### Lifecycle & consumers
- NOTIF-40: On unpair, inbox cache, read ids and cursor are removed from memory and storage. `src/contexts/NotificationsContext.tsx:191-196`
- NOTIF-41: Payment screen autofills the approval key from the most recent inbox item with type `payment_approval_review`, `approved === true`, a `code`, and matching `sale_id`. `src/hooks/usePaymentApproval.ts:88-107`

## 6. Data
- Local PowerSync tables: none.
- API: `GET /devices/notifications[?after=<uuid>]` (headers X-Device-Token, Accept-Language; 15 s timeout) → `{ items: [{ id, type?, title, message, data?, created_at }], opened_at: string|null, has_more: boolean }`. With `after`, only newer items, oldest first.
- Push payload `additionalData`: `notification_id`, `type` (`payment_approval_review` | `presale_review` | `pre_movement_review`), `sale_id`, `presale_id`, `approved`, `code`.
- Query key: `["device_notifications"]`.
- AsyncStorage: `@notifications_inbox` (cached items), `@notifications_read_ids` (string[]), `@notifications_cursor` (uuid), `@device_pin`, `@device_unique_id`.

## 7. Offline / connectivity behavior
- Inbox renders from AsyncStorage instantly and offline; fetch failures are silent (no error UI).
- Pushes received while offline are not possible; missed pushes are recovered by the cursor-based fetch on next connectivity.
- Read status never syncs across devices.

## 8. Native / Expo touchpoints
- react-native-onesignal (initialize, Notifications.requestPermission, foregroundWillDisplay & click listeners, login, User.setLanguage); onesignal-expo-plugin in app.json.
- expo-application (Android ID), expo-device, expo-crypto for the device PIN.

## 9. Open questions
- Should a push tap deep-link straight to the target screen instead of the inbox?
- Should OneSignal be logged out / external id cleared on unpair?
- Is device-local read status acceptable, or should read state sync to the API?
- Should approval codes be delivered in push payloads at all (stored in plain AsyncStorage)?
- What should the inbox show while the first fetch is running or when it fails (loading/error states)?
- Is the 1000 item cap and "since cash opened" window still the desired retention?
- Permission prompt on every launch: should it move to a contextual pre-prompt?
