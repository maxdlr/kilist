# Special lists — build plan and progress

Design: round 3 canvas "Feed first" https://claude.ai/artifact/DCMCPeEaicrcshNvehoDFf

## Decisions (2026-12-19)

- Calm design only, not per skin. Screens render inside a Calm skin override.
- Account required: the feature sits behind the account gate (`requireAccount`).
- Works offline: every action is a sync op (`specialList.*`), applied locally by the reducer and by the API's `applySpecialListOp`. The snapshot carries the user's special lists.
- Creating needs access: premium OR the `specialLists` unlock (€2, source purchase/gift). Running one as admin needs nothing; members never pay. No billing yet: the buy button shows the price and "store soon"; admins grant it.
- Joining by QR or link (`/special-lists/code/:code`) needs the network: the special list isn't on the phone yet.
- Money: Kilist records payments, it doesn't move money. Balances = paid − equal share of shared items among joined members; fewest transfers (greedy). Confirmed payments and accepted cancellations reduce what's owed.

## Model (API)

| Table | Holds |
|---|---|
| `specialLists` | title, startsOn/endsOn (YYYY-MM-DD), shared, template, settings json, welcome, code, status open/counting/settling/archived |
| `special_list_members` | user (nullable), name, email, role admin/member, status invited/joined/declined/left/removed |
| `special_list_items` | name, note, estimate/price (cents), status pile/claimed/bought/home/removed/dropped, holder, addedBy, shared |
| `special_list_events` | the feed: actor member, kind, item, target member, data json, at |
| `special_list_payments` | from → to, amount cents, kind pay/cancel, method, reason, status claimed/confirmed/refused |

## Progress

### API (`kilist-api/src/api/special-lists`) — built 2026-12-19, tsc + lint clean
- [x] entities + repositories + datasource (5 tables; `specialLists.debts` freezes the payment plan at the count)
- [x] `helpers.ts`: money (splitTotals, planDebts, openDebts, isSettled), dates, codes, cleaners; `catalog.ts`: presets, templates, reasons, limits
- [x] access: `feature:specialLists` unlock (€2, `FEATURES` in prizes catalog) or premium or admin; snapshot `prizes.features.specialLists`
- [x] one service per action, dispatched by `applySpecialListOp` from sync `applyOp` (`specialList.*` ops, list below)
- [x] snapshot `specialLists` (`buildSpecialListViews`): links invites by email, ends due special lists lazily, masks bringers/prices
- [x] loop (`startSpecialListLoop`, 10 min): ends due special lists, reminds holders on start and end days after 08:00 UTC
- [x] REST: `GET /special-lists/code/:code`, `POST /special-lists/code/:code/join`; public page `GET|POST /api/p/:code` (signed cookie)
- [x] notifications: specialListInvite, specialListActivity, specialListReminder, specialListMoney, specialListEnded (push texts EN/FR); emails specialListInvite, specialListInstall, specialListEnded (EN/FR, previews)
- [x] admin: `POST /admin/users/:id/features {featureId}`; remove via `DELETE /admin/users/:id/unlocks/feature:specialLists`; `features` on the admin user
- [x] tests: `money.test.ts` passes; `specialLists.test.ts` (full flow through /sync) written, NOT RUN yet (needs the test DB: `make test`)
- Env to set at release: `SPECIAL_LIST_WEB_URL` (public base for the QR page, e.g. `https://<api host>/api/p`), else `EMAIL_APP_URL/p`.

Ops (payload ids may be temp ids):
`specialList.create {tempId,title,startsOn,endsOn,shared,template,members[{tempId,name,email}],items[{tempId,name,estimate}]}` ·
`specialList.invite {specialListId,tempId,name,email}` · `specialList.member {specialListId,memberId,action:rename|email|resend|admin|member|remove,name,email}` ·
`specialList.answer {specialListId,join,via}` · `specialList.leave {specialListId,handTo}` · `specialList.item.add {specialListId,tempId,name,note,estimate,mode:pile|bring|bought|home,price,shared}` ·
`specialList.item {specialListId,itemId,action:take|takeFrom|giveBack|buy|home|note,reason,price,shared,note}` ·
`specialList.item.admin {specialListId,itemId,action:price|holder|shared|remove|drop|count,price,memberId,shared}` ·
`specialList.settings {specialListId,preset,settings,welcome,title,currency}` · `specialList.dates {specialListId,startsOn,endsOn}` ·
`specialList.close {specialListId,step:end|count|archive|delete}` · `specialList.pay {specialListId,tempId,kind:pay|cancel|outside,toId,fromId,amount,method,reason}` or `{specialListId,paymentId,accept}` ·
`specialList.seen {specialListId,eventId}`

Lifecycle: open → (end date passed or "End it now") → counting if items are still taken-not-bought (admin drops or counts each at its estimate), else → settling (debts frozen, everyone notified) → archived when every debt is closed by confirmed payments, or "Archive now". No split (just me, family, gift) → archived at the end.

### App (`kilist/src`) — done, type-checked, linted, tested
- [x] `src/special-lists/`: types, money (mirror of API helpers), reducer (local `specialList.*` ops), feed, selectors, actions (enqueue + temp ids, hold for Undo), hooks; tests in `src/special-lists/__tests__` (added to `vitest.config` include)
- [x] offline wiring: `offline/types.ts`, `offline/reducer.ts`, `offline/store.ts` ID_FIELDS; gate stat in `offline/stats.ts`
- [x] account gate feature `"specialLists"` + copy in all 3 skins; notification labels in `i18n/common`
- [x] Calm screens in `skins/calm/screens/SpecialLists/`: SpecialListsHome, CreateSpecialList, SpecialListFeed, Stories (item, person, search), AdminScreens (people, settings, dates, close, QR), JoinSpecialList (scan/type code, pick a name)
- [x] routes `app/special-lists/` (forced Calm, guests see the account-needed state), registered in `app/_layout.tsx`
- [x] entry points: Special lists shortcut in `HomeShortcuts` (all skins), invitation cards on Calm Home
- [x] admin app: give / take back the special list unlock on the user page
- [x] API tests green (`make test`), template count updated to 12

### Review fixes (2026-12-20, VPS)
- [x] invites link only to confirmed emails (`findConfirmedUser`, snapshot linking checks `emailConfirmedAt`)
- [x] the shared code offers only placeholder names (no email, never claimed); email invitees get a signed personal link (`?m=<memberToken>`) in the install email
- [x] one mask (`services/specialListMask.ts`) for the snapshot and the web page; also hides the holder in `tookFrom`/`reassigned` targets; hidden prices no longer blank renames
- [x] rate limits on `/api/p/:code` (120 views, 10 joins / 15 min) and `/special-lists/code/*` (30 / 15 min)
- [x] web join redirects to the normalised code (was an open redirect)
- [x] pushes and emails go out after commit (`utils/afterCommit`, flushed by `doTransaction`)
- [x] web page: system fonts (no Google Fonts), empty heading removed
- [x] snapshot leaves out special lists archived over 30 days ago or with no event for 60 days (`SNAPSHOT_DAYS` in `catalog.ts`); their ids go in `specialListsKept` and the phone keeps its copy (`src/special-lists/snapshot.ts`). A fresh install doesn't get them.
- Decided (2026-12-20): Android app only for now, web guests out of scope (no web → app name takeover); payments stay visible while settling, even with hidden bringers/prices.

## Left
- [x] try it on the emulator — done 2026-12-20, see "Emulator run 2026-12-20" below
- [x] fix the open findings listed under "Emulator run 2026-12-20" — fixed and retested the same evening, see "Second pass"
- [ ] set `SPECIAL_LIST_WEB_URL` on the server (public QR page, `/api/p/<code>` by default)
- [ ] real purchase for the €2 unlock (store billing; the lock sheet shows a disabled button for now)
- [ ] push deep link `/special-lists/<id>`: check the notification tap handler opens it
- [ ] small: item sheet "admin" row label → "Corrections"; empty `CText` at the end of `CloseScreen`

## Hand-off to the VPS session (2026-12-20)

Work moves to a Claude Code session on the VPS (both repos checked out side by side, `kilist` and `kilist-api`, branch `templist`). The Mac keeps the Android emulator, builds and release signing.

**Where things are**
- This file is the checklist; keep it current after every piece of work.
- API: `kilist-api/src/api/special-lists/` (catalog, helpers incl. money, services, web page, routes). Ops go through `POST /sync` → `applySpecialListOp`; snapshot via `buildSpecialListViews`.
- App: `kilist/src/special-lists/` (local mirror: reducer, money, feed, selectors, actions, hooks) and `kilist/src/skins/calm/screens/SpecialLists/` (screens, `_components/`, `text/` EN+FR). Routes in `kilist/src/app/special-lists/`.
- `src/special-lists/money.ts` mirrors the API `helpers.ts` money functions: change both together; the Biarritz numbers are tested on both sides.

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
- [ ] whole flow: create a shared special list from a template, invite, add/take/buy, undo, end, count, settle, archive
- [ ] join by QR (scanner) and by typed code; public web page at `/api/p/<code>`
- [ ] guest taps the Special lists shortcut → account gate
- [ ] lock sheet for a non-premium user; admin "Give" unlock then create works
- [ ] push tap opens `/special-lists/<id>`

**Design rules to keep (from the user)**
- Calm look only, one design for every skin; account mandatory (guests hit the account gate); works offline, syncs later.
- Creating needs premium or the €2 unlock; running a special list as admin needs nothing; members never pay.
- No explainer text inside screens: labels, data and actions only.
- Bottom sheets open to about two thirds of the screen, actions at the bottom.
- Buttons: one action = one centred pill; two = secondary left, primary right; three or more = extra choices as rows with ›, destructive in red.
- The feed shows events only, never chat messages.

## Emulator run 2026-12-20

Tested on Pixel_10 in Calm Clair and Calm Sombre (and the Perso theme), FR and EN, as Camille (admin), Hugo (invitee, then code join), Lea (web page).

**Verified working:** lock sheet → Premium; admin "Give" unlock; create (shared + solo, templates, dates, guests, first items); invite by email (known user and unknown); feed, list sheet, item story, take / give back with reason / buy with keypad / add item (4 modes) / remove; Undo; search with filters; admin menu, people (resend, rename), settings (toggles, preset switch, welcome text), dates (+1 day), QR + share; public page `/api/p/<code>` (pick a name, feed, pile); invitee join from the invitation; join by typed code; end → count / drop → settle (money right: 18,66 € + 5,67 €) → mark settled → auto-archive → archived summary; guest gate; offline add then sync.

**Fixed during the run (uncommitted):**
- Sheets in Create (add a name) and Home (lock) collapsed: `flex: 1` panels inside `BottomPanel` → `flexGrow: 1` like the other sheets.
- People screen sheets were rendered inside the ScrollView (clipped box): `AdminFrame` now has a `sheets` slot.
- Feed opened blank after Create: route keeps the temp id → `useSpecialList` resolves aliases (inside the `find` callback, see React Compiler note).
- Screens didn't refresh after an action (e.g. item story after take/buy): the reducer mutates special lists in place and the React Compiler memoizes on identity → `useSpecialLists` reads a JSON snapshot through `useSyncExternalStore`, rebuilt on every store notify.
- Undo bubble squeezed its time into a vertical column (`flex: 1` time text) → `flexShrink: 1`.
- Motion: rows, cards, feed entries, list lines and home rows fade in/out and reflow with the app tokens via `src/services/motion.ts` (`Motion.show/hide/move`), which also replaces the copies in AisleManager, FoodAisle, FoodDetails.
- API: catalog `webUrl` used `SPECIAL_LIST_WEB_URL ?? null`, so the app shared/encoded a bare code; now uses `specialListWebBase()` like the emails.

- Still untested: QR scan with a real code, push tap → `/special-lists/<id>`, decline ("Not me"), leave, delete, price correction on a bought item.

## Second pass 2026-12-20 (uncommitted)

Every open finding from the first run is fixed and was retested on the emulator (Calm Sombre as Camille, Calm Clair as Hugo, Roast and Versus homes).

- Copy: "tu" forms for every actor-led event (`event.you` + `event.aux`, FR phrases have no auxiliary); "t'a invité", "a renvoyé ton invitation", "Hugo, Lea et toi"; own name → toi/you in item lines; price shown once; "Rejoint comme <vrai prénom>"; web joins say "depuis la page web"; dropped/counted/reassigned/shared reworded verb-first (no agreement); FR quotes « »; creditor named in "noté la dette de X envers Y"; "n'ont pas rejoint" count; "Ajouter un email"; "Encore ouvert" without "0 jours"; buy title "X : combien ?"; explainers removed.
- Web page: FR dates "20 → 27 déc."; a small script keeps "Je suis …" in step with the picked name (plain POST still works without it).
- QR: shared `components/elements/QrCode` always draws black on white; used by the special list QR and the household invite.
- Sheets: `BottomPanel` has a `footer` slot (actions at the sheet bottom, lifted to sit under the content while the keyboard is open); sheets too tall for the space above the keyboard are squeezed and scroll instead of sliding under the status bar. Special lists use `Sheet` + `actions` from `_components/ui`. `Actions` keeps buttons on one row.
- Feed: list card and welcome note pinned (welcome clamps to 2 lines, tap to expand); waiting card moved above the events so the newest stay in view; debt rows open pay (debtor) or "Réglé" (creditor/admin); seen-marking follows new events, so no stale unread badge.
- Confirmations: remove item, remove member (joined or invited), "Finir maintenant" in Finir ou archiver. ActionPanels moved out of scroll views.
- Solo: "à acheter" wording, only "Je l'ai acheté", modes "À acheter"/"Je l'ai acheté", no person cards.
- Join: code uppercased, name pre-filled with the username, "Tu en es. Tu apportes quoi ?" after a code join (`?joined=1`), only while the special list is open.
- Homes: invitation copy shared (`invitationCopy`); Versus shows a card and its shortcuts sit on their own row; Roast shows the invitation in place of the headline. Invitations only for open special lists. QR row hidden once the special list ended. Home row date in `textSoft`.

**Still open**
- A buy held in the undo outbox when the admin ends the special list is rejected by the server and silently reverts to "taken"; the buyer gets no feedback (admin then counts it at the estimate).
- An invited member still sees an archived special list in their Special lists list as an invitation.
- Dev-only: after `pm clear` the dev client opened on an admin "Loading" route in guest mode, and requests to `10.0.2.2` failed with ERR_NETWORK; `adb reverse tcp:4005 tcp:4005` + `localhost` worked.

