# Axis Commons by pr-axis

Working on this repo: read `AGENTS.md` first.

**Try a shift at Kape** · Choose **Jobs → Walk to Kape → Clock in**. One friend can bag pastries while the other makes coffee. Spend your earnings at Habi Home and decorate your apartment. See the [two-player guide](docs/help-local.md#your-first-kape-shift).

**Play with your own character locally** · Stop the demo on port 5173, then run `npm run play` in a private terminal. Open [localhost](http://localhost:5173) and choose **Sign up with an invite**. Each player needs a different one-time code from that terminal and a separate browser profile. Read [how local accounts and saves work](docs/help-local.md#play-with-a-saved-account).

[Local saves and the Cloudflare pilot guide](docs/production.md) · The Worker build uses passkeys, same-origin WebSockets and embedded SQLite. Run `npm run test:worker` for isolated checks. The pilot is closed by default. The Node and Vite demo keeps its local test identities.

*A little pixel place to be together.*

**Product and technical proposal · v0.2 · 19 December 2026 · Draft for owner review**

Build one place where two people can form a habit. Someone who sits by the café window today should know how to meet the same person there tomorrow.

**Budget** — ₱0 in new software, hosting, database, API and asset fees. Assume the existing domain, computers, internet access and the team's own time. Start locally. A small hosted test depends on confirming the account is on Workers Free and has capacity available.

**Status** — The owner is reviewing the scope. Nothing in this draft authorizes publication, launch, spending or sending the work to a coding agent.

[Technical plan and free limits](docs/technical-plan.md) · [Isometric town spec](docs/city-visual-spec.md) · [Playtest and release checks](docs/playtest.md) · [Original December draft](docs/original-draft.txt)

## 1. The first visit

Imagine two friends who usually work late. One has ten minutes between tasks. The other is halfway through a study session. They have enough time for a drink together.

1. **Arrive.** After signing in, each chooses a handle, a look and who can see their activity. The Plaza opens at the pr-axis pivot, within sight of the café window. The sign might read “2 here · 1 open table · Quiet table in progress.” Every count comes from the server.
2. **Find a seat.** Walk to the door or choose **Find a table**. See the occupants, available chairs, conversation mode and time remaining before joining. A chair pulls out after the server reserves it.
3. **Share a small ritual.** Order a drink. A cup arrives on the table. Wave, clink cups, talk or sit quietly. A friend can join a running focus session without resetting it.
4. **Choose what to keep.** Both can earn a tiny café stamp. One can select **Invite to Orbit**. Acceptance creates a mutual relationship. Neither action requires posting or sending a message.
5. **Make a plan.** Once in each other's Orbit, try **Same time tomorrow?** Both can agree to meet at this café in one tap each. The invitation disappears if ignored.
6. **Come back.** Tomorrow, **Meet at the café** appears on entry. The first arrival can wait with a drink. The second can find the first when permissions allow. The café remains useful even if plans change.

The central question is whether people come back for someone they met or spent time with. More rooms make sense once one room has regulars.

## 2. What changes from the first draft

| Decision | Proposed first test | Reason |
| --- | --- | --- |
| Audience | A small group of invited friends or study partners who already share an evening routine | They can identify a time when the place would be useful. |
| World | One neighborhood with a tiny Plaza and adjoining café, up to 12 people total | Two visible places can feel alive with four people. |
| Activity | Two four-seat conversation tables and one four-seat quiet table | People can see what a table is for without asking to interrupt. |
| Return visit | A mutual plan and a recognizable table | Tests whether familiarity brings people back. |
| Identity | A layered avatar, a small member profile and one earned stamp | Gives people something personal to recognize and show early. |
| Technology | Static browser app and one SQLite-backed room server | Keeps the first test within one free hosting plan. |
| Safety | Private enrollment, server controls and human review before the first hosted conversation | A small group still needs a way to stop contact and get help. |

These are pilot proposals. The [original draft](docs/original-draft.txt) remains the reference for the wider product, including Nooks, the Cinema, the Park, Inner Orbit, collectibles and the full admin system.

## 3. The café needs to work even on a slow night

**Empty café.** Show “You're first here” and the next genuine gathering time if one exists. Let the member choose a drink, start a solo focus session, try the chairs and save a favorite table. A clearly labeled café keeper can explain the controls. Staff characters never increase occupancy.

**Busy café.** People choose **Open to company** or **Quiet focus** by table. Show when a table is full and offer an available table or the Plaza. If all 12 places in the neighborhood are taken, new arrivals see a static waiting screen and a manual retry. No automatic refresh loop. People can leave immediately from every activity.

**Changing your mind.** A visible audience label says who can read a message before it is sent. Only people at the same conversation table receive it. Standing up ends that chat. A member can leave a table, hide their activity, mute, block or report someone without asking the host.

**A quiet visit counts.** The first person at the quiet table can start a 10-minute session. Show **Join for the remaining 6 minutes**, for example. Joining silences incoming bubbles at that table. Participants can still wave, leave, mute, block and report. A visible timer and a text cue replace any need for sound. Finishing alone is valid.

**A little status.** The first shared memento is a pixel stamp called *First Round*. Two different accounts at the same table each order a drink and choose **Cheers** once both cups arrive. Both earn the stamp exactly once. It can be pinned or kept private. Quiet participation never requires this action. No score, tradable value, leaderboard, attendance penalty or repeated reward.

### How “Same time tomorrow?” works

- Only mutual Orbit members who have just shared a table may propose it. One pending invitation per pair. Limit proposals to one per pair per day.
- Show both people the date, local time, café and a 15-minute meeting window before acceptance. Use the sender's next calendar day, then store the agreed instant in UTC. Show the recipient's local equivalent.
- Only the pair can see the plan. It appears inside Commons. No email, SMS, push service, public calendar or automatic entry. A plan reserves no chair and grants no presence permission.
- If the usual table is full, suggest another open table. If the other person is hidden, show **Go to café** without disclosing their location. If the neighborhood is full, explain that the plan remains visible until the window ends.
- Either member can cancel. A block, removal from Orbit or suspension cancels the plan and prevents further contact through it. Expired requests leave no rejection notice. Missing a plan has no effect on a member's status.

## 4. What to build, in order

| Stage | Deliverable | Evidence to continue |
| --- | --- | --- |
| Local proof | Two isolated browser profiles, test identities, one tile map, walking, seats, coffee, table chat, wave, mutual Orbit and reconnect | Two people can find each other, claim different seats, share a drink and recover from a disconnect. |
| Private pilot | Real sign-in, privacy options, safety and moderation, quiet table, stamp, mutual plans and a small member profile. Test 2, 6 and 12 simultaneous members in order. | People arrange and complete a second visit without an organizer. Test the [quality and cost checks](docs/playtest.md). |
| Closed beta | Add the Park bench, basic Nook with visitor controls, one cooperative game and then a Cinema proof using an original short. Test multiple instances and friend routing before increasing capacity. | Each new activity works with late arrivals, host changes, reconnects, blocks and empty rooms. Measure the cost of each addition. |
| Wider community | Revisit public profiles, Inner Orbit, direct messages, Shared Orbit, richer achievements, seasonal items, more places and public enrollment | Owner-approved age, region, retention, moderation, rights and capacity decisions. Voice, uploads and monetization each get a separate cost and safety review. |

**Keep the social boundaries.** There is no follower count, public like total, paid visibility or endless activity feed. Friendship stays mutual. A member can remove it anytime. Inner Orbit, if introduced, is a permission a person grants privately. Block and Report always use their plain names.

## 5. What people see

| Surface | Pilot behavior |
| --- | --- |
| `/` | A view through the café window, one entry action, rules, privacy and service status. No public roster. |
| `/create-avatar` | Skin tone, hair, outfit and accessory from a small original set. Preview idle, walk, sit, wave and drink before saving. |
| `/commons` | Next agreed meeting, permitted Orbit activity, return to café and enter Plaza. The world is one continuous visit. |
| `/orbit` | Requests, accepted friends, invitations to meet and permitted join actions. |
| `/@username` | Members only during the pilot. Show avatar, display name, handle and optional pinned stamp. Reserve deleted handles and system names. No email, last-seen timestamp, exact friend count or location on profiles. |
| `/settings` and `/safety` | Presence, motion, chat size, account, rules, blocked accounts, reports and appeals. |
| `/admin` | Role-checked queue for reports, restrictions, appeals, an action log and controls to close chat or entry. |

**Local town prototype.** Run `npm run dev` and open [the shared local preview](http://127.0.0.1:5173/) with `?member=ana` and `?member=ben` in separate browser windows. Follow the [local controls](docs/help-local.md) to explore Liwasan Park, try the twelve stalls and meet at Kape. The 360 × 360 town uses streamed blocks, the supplied isometric ground pack, 25 districts, seventeen avenues, twelve cross streets, six active city sheets and two shared character bases. See the [town design](docs/city-visual-spec.md) for proposed scale, animation, gameplay and limits. The local server synchronizes residents, traffic, incidents and trips for everyone in town. Use **Ride** for train stations, buses and taxis or **Calls** to watch a request. Load a free Skycard at the station counter and tap through the gate. The railway connects all 25 districts. Ride to Orchard End for Canopy Zoo and Orchard Fair. The shared city clock advances one hour per active minute. Weather affects road grip, walking and outdoor clothing. Private drivers leave garages for work and ambulances wait at the general hospitals for a call. The server owns card balances, player movement, seats and purchases.

**Access.** Every seat, activity and safety action also has a labeled control outside the canvas. Try touch, keyboard and screen reader navigation from the start. Show states with words, allow larger chat text, support reduced motion and never require sound. Set focus back to the relevant object when a menu closes.

## 6. Decisions that still belong to the owner

- **Before a hosted test** — confirm who can join, including age and region, who reviews reports and appeals, when the room is staffed and how long records are retained. A first test among known adults is the working assumption.
- **Before attaching the domain** — confirm account plan and other project usage, check the exact hostname and existing site cookies, and separately authorize the change.
- **After observing a second visit** — choose which activity to add first, revisit the renderer and capacity using measurements, and confirm the visual identity. Keep film rights, voice, payments, public naming clearance and public launch as independent decisions.

If the group loves the café but rarely makes a second visit, find out whether the problem is timing, finding friends, privacy or a lack of things to do together. Fix that before adding another district.
