# Pop-up lists — build plan and progress

Design: round 3 canvas "Feed first" https://claude.ai/artifact/DCMCPeEaicrcshNvehoDFf

## Decisions (2026-12-19)

- Calm design only, not per skin. Screens render inside a Calm skin override.
- Account required: the feature sits behind the account gate (`requireAccount`).
- Works offline: every action is a sync op (`popup.*`), applied locally by the reducer and by the API's `applyPopupOp`. The snapshot carries the user's pop-ups.
- Creating needs access: premium OR the `popups` unlock (€2, source purchase/gift). Running one as admin needs nothing; members never pay. No billing yet: the buy button shows the price and "store soon"; admins grant it.
- Joining by QR or link (`/popups/code/:code`) needs the network: the pop-up isn't on the phone yet.
- Money: Kilist records payments, it doesn't move money. Balances = paid − equal share of shared items among joined members; fewest transfers (greedy). Confirmed payments and accepted cancellations reduce what's owed.

## Model (API)

| Table | Holds |
|---|---|
| `popups` | title, startsOn/endsOn (YYYY-MM-DD), shared, template, settings json, welcome, code, status open/counting/settling/archived |
| `popup_members` | user (nullable), name, email, role admin/member, status invited/joined/declined/left/removed |
| `popup_items` | name, note, estimate/price (cents), status pile/claimed/bought/home/removed/dropped, holder, addedBy, shared |
| `popup_events` | the feed: actor member, kind, item, target member, data json, at |
| `popup_payments` | from → to, amount cents, kind pay/cancel, method, reason, status claimed/confirmed/refused |

## Progress

### API (`kilist-api/src/api/popups`) — built 2026-12-19, tsc + lint clean
- [x] entities + repositories + datasource (5 tables; `popups.debts` freezes the payment plan at the count)
- [x] `helpers.ts`: money (splitTotals, planDebts, openDebts, isSettled), dates, codes, cleaners; `catalog.ts`: presets, templates, reasons, limits
- [x] access: `feature:popups` unlock (€2, `FEATURES` in prizes catalog) or premium or admin; snapshot `prizes.features.popups`
- [x] one service per action, dispatched by `applyPopupOp` from sync `applyOp` (`popup.*` ops, list below)
- [x] snapshot `popups` (`buildPopupViews`): links invites by email, ends due pop-ups lazily, masks bringers/prices
- [x] loop (`startPopupLoop`, 10 min): ends due pop-ups, reminds holders on start and end days after 08:00 UTC
- [x] REST: `GET /popups/code/:code`, `POST /popups/code/:code/join`; public page `GET|POST /api/p/:code` (signed cookie)
- [x] notifications: popupInvite, popupActivity, popupReminder, popupMoney, popupEnded (push texts EN/FR); emails popupInvite, popupInstall, popupEnded (EN/FR, previews)
- [x] admin: `POST /admin/users/:id/features {featureId}`; remove via `DELETE /admin/users/:id/unlocks/feature:popups`; `features` on the admin user
- [x] tests: `money.test.ts` passes; `popups.test.ts` (full flow through /sync) written, NOT RUN yet (needs the test DB: `make test`)
- Env to set at release: `POPUP_WEB_URL` (public base for the QR page, e.g. `https://<api host>/api/p`), else `EMAIL_APP_URL/p`.

Ops (payload ids may be temp ids):
`popup.create {tempId,title,startsOn,endsOn,shared,template,members[{tempId,name,email}],items[{tempId,name,estimate}]}` ·
`popup.invite {popupId,tempId,name,email}` · `popup.member {popupId,memberId,action:rename|email|resend|admin|member|remove,name,email}` ·
`popup.answer {popupId,join,via}` · `popup.leave {popupId,handTo}` · `popup.item.add {popupId,tempId,name,note,estimate,mode:pile|bring|bought|home,price,shared}` ·
`popup.item {popupId,itemId,action:take|takeFrom|giveBack|buy|home|note,reason,price,shared,note}` ·
`popup.item.admin {popupId,itemId,action:price|holder|shared|remove|drop|count,price,memberId,shared}` ·
`popup.settings {popupId,preset,settings,welcome,title,currency}` · `popup.dates {popupId,startsOn,endsOn}` ·
`popup.close {popupId,step:end|count|archive|delete}` · `popup.pay {popupId,tempId,kind:pay|cancel|outside,toId,fromId,amount,method,reason}` or `{popupId,paymentId,accept}` ·
`popup.seen {popupId,eventId}`

Lifecycle: open → (end date passed or "End it now") → counting if items are still taken-not-bought (admin drops or counts each at its estimate), else → settling (debts frozen, everyone notified) → archived when every debt is closed by confirmed payments, or "Archive now". No split (just me, family, gift) → archived at the end.

### App (`kilist/src`) — done, type-checked, linted, tested
- [x] `src/popups/`: types, money (mirror of API helpers), reducer (local `popup.*` ops), feed, selectors, actions (enqueue + temp ids, hold for Undo), hooks; tests in `src/popups/__tests__` (added to `vitest.config` include)
- [x] offline wiring: `offline/types.ts`, `offline/reducer.ts`, `offline/store.ts` ID_FIELDS; gate stat in `offline/stats.ts`
- [x] account gate feature `"popups"` + copy in all 3 skins; notification labels in `i18n/common`
- [x] Calm screens in `skins/calm/screens/Popups/`: PopupsHome, CreatePopup, PopupFeed, Stories (item, person, search), AdminScreens (people, settings, dates, close, QR), JoinPopup (scan/type code, pick a name)
- [x] routes `app/popups/` (forced Calm, guests see the account-needed state), registered in `app/_layout.tsx`
- [x] entry points: Pop-ups shortcut in `HomeShortcuts` (all skins), invitation cards on Calm Home
- [x] admin app: give / take back the pop-up unlock on the user page
- [x] API tests green (`make test`), template count updated to 12

### Review fixes (2026-12-20, VPS)
- [x] invites link only to confirmed emails (`findConfirmedUser`, snapshot linking checks `emailConfirmedAt`)
- [x] the shared code offers only placeholder names (no email, never claimed); email invitees get a signed personal link (`?m=<memberToken>`) in the install email
- [x] one mask (`services/popupMask.ts`) for the snapshot and the web page; also hides the holder in `tookFrom`/`reassigned` targets; hidden prices no longer blank renames
- [x] rate limits on `/api/p/:code` (120 views, 10 joins / 15 min) and `/popups/code/*` (30 / 15 min)
- [x] web join redirects to the normalised code (was an open redirect)
- [x] pushes and emails go out after commit (`utils/afterCommit`, flushed by `doTransaction`)
- [x] web page: system fonts (no Google Fonts), empty heading removed
- [x] snapshot leaves out pop-ups archived over 30 days ago or with no event for 60 days (`SNAPSHOT_DAYS` in `catalog.ts`); their ids go in `popupsKept` and the phone keeps its copy (`src/popups/snapshot.ts`). A fresh install doesn't get them.
- Decided (2026-12-20): Android app only for now, web guests out of scope (no web → app name takeover); payments stay visible while settling, even with hidden bringers/prices.

## Left
- [ ] try it on the emulator (never run on a device yet)
- [ ] set `POPUP_WEB_URL` on the server (public QR page, `/api/p/<code>` by default)
- [ ] real purchase for the €2 unlock (store billing; the lock sheet shows a disabled button for now)
- [ ] push deep link `/popups/<id>`: check the notification tap handler opens it
- [ ] small: item sheet "admin" row label → "Corrections"; empty `CText` at the end of `CloseScreen`

## Hand-off to the VPS session (2026-12-20)

Work moves to a Claude Code session on the VPS (both repos checked out side by side, `kilist` and `kilist-api`, branch `templist`). The Mac keeps the Android emulator, builds and release signing.

**Where things are**
- This file is the checklist; keep it current after every piece of work.
- API: `kilist-api/src/api/popups/` (catalog, helpers incl. money, services, web page, routes). Ops go through `POST /sync` → `applyPopupOp`; snapshot via `buildPopupViews`.
- App: `kilist/src/popups/` (local mirror: reducer, money, feed, selectors, actions, hooks) and `kilist/src/skins/calm/screens/Popups/` (screens, `_components/`, `text/` EN+FR). Routes in `kilist/src/app/popups/`.
- `src/popups/money.ts` mirrors the API `helpers.ts` money functions: change both together; the Biarritz numbers are tested on both sides.

**VPS dev setup (2026-12-20)**
- `~/dev` is dev only; prod runs elsewhere on the box. Dev DBs: containers `kilist-dev-db` (127.0.0.1:3310), `kilist-dev-db-test` (3320), adminer (8090), all bound to localhost by an untracked `kilist-api/docker-compose.override.yml` (excluded in `.git/info/exclude`). Never publish a DB port on a public interface.
- `kilist-api/.env` is local (random secrets, `BACK_PORT=4005`). App needs `expo-env.d.ts` (gitignored, Expo writes it) for `tsc` to pass.
- Baseline on `templist`: API 572/572 tests, tsc and lint clean; app tsc clean, 145/145 vitest, lint clean.
- App `make release` now writes to `dist/` (was `~/Desktop`); `make publish` deletes the APK after the GitHub upload.

**Checks before calling a piece done (VPS)**
- API: `make start-db` once, then `make test`; `tsc --noEmit`; eslint on changed dirs.
- App: `tsc --noEmit -p .`, eslint on changed files, `vitest run`.

**Device checks (Mac)**
- The VPS session lists what needs trying on a device under "Device checks" below; the user runs them on the emulator (force-stop + relaunch, Fast Refresh is off) and writes findings back here, committed.

**Device checks**
- [ ] whole flow: create a shared pop-up from a template, invite, add/take/buy, undo, end, count, settle, archive
- [ ] join by QR (scanner) and by typed code; public web page at `/api/p/<code>`
- [ ] guest taps the Pop-ups shortcut → account gate
- [ ] lock sheet for a non-premium user; admin "Give" unlock then create works
- [ ] push tap opens `/popups/<id>`

**Design rules to keep (from the user)**
- Calm look only, one design for every skin; account mandatory (guests hit the account gate); works offline, syncs later.
- Creating needs premium or the €2 unlock; running a pop-up as admin needs nothing; members never pay.
- No explainer text inside screens: labels, data and actions only.
- Bottom sheets open to about two thirds of the screen, actions at the bottom.
- Buttons: one action = one centred pill; two = secondary left, primary right; three or more = extra choices as rows with ›, destructive in red.
- The feed shows events only, never chat messages.
