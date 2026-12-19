# Rules

All rules come from `README.md`, `docs/original-draft.txt`, `docs/technical-plan.md` and `docs/playtest.md`. Where a point is still a proposal, it is marked "agent's call, pending owner" and keeps the draft's word "proposed".

## 1. Identity and enrollment

- Give each invited tester an expiring single-use enrollment code privately. (technical-plan 4.1)
- Atomically consume the code when a passkey is registered. (technical-plan 4.1)
- Use a maintained server verifier such as SimpleWebAuthn. Test runtime compatibility and CPU cost first. (technical-plan 4.1, agent's call, pending owner)
- Require user verification, single-use challenges, exact origin and the specific Commons host as relying party ID. (technical-plan 4.1)
- Allow a second passkey and provide single-use recovery codes stored as digests. (technical-plan 4.1)
- Test recovery and session revocation before inviting members. (technical-plan 4.1)

## 2. Sessions

- Use an opaque host-only session cookie with `__Host-` prefix, Secure, HttpOnly, Path=/ and SameSite=Strict. (technical-plan 4.2)
- Protect state-changing requests against CSRF. (technical-plan 4.2)
- Apply WebSocket security checks on connection and on each action. (technical-plan 4.2)
- Enforce expiry, logout and bans on open connections. (technical-plan 4.2)
- Keep tokens and conversations out of logs and URLs. (technical-plan 4.2)

## 3. Authoritative server

- The server is authoritative for avatar position and movement validity, collision and place boundaries, instance membership and capacity, seats and activity participation, chat permissions, mutes, blocks and rate limits, inventory, currency, cosmetics and furniture ownership, room permissions and host authority, and activity state and results. (original-draft 7.2)
- The browser sends intentions such as "move in this direction," "sit at this seat," or "order this drink." (original-draft 7.2)
- The server validates and broadcasts the accepted result. (original-draft 7.2)
- Permissions are enforced on the server. Hiding a button is not permission enforcement. (original-draft 4.3)

## 4. Instances and comfort capacity

- The world must never be simulated as one giant room containing every user. (original-draft 7.3)
- Each place can have many instances. When an instance reaches its comfortable capacity, new arrivals enter another instance of the same place. (original-draft 7.3)
- Friends may join a specific instance through an invite or permitted Join Their Orbit action. (original-draft 7.3)
- Capacity is a social-design limit, not only a technical limit. (original-draft 7.4)
- Proposed starting ranges, to be load-tested and revised: Cafe table 2-6 people; Cafe instance 30-60; Plaza instance 80-150; Cinema screening 20-50 viewers; Park instance 40-80; Nook 10-30 visitors; Voice group 2-8 active speakers. (original-draft 7.4)
- A cafe containing 500 avatars may be technically possible and socially unusable. (original-draft 7.4)
- Never split a group silently or create unlimited rooms to handle overflow. (technical-plan 3 Growth)

## 5. Seats and the seating transaction

- In one transaction check distance, availability, restrictions and duplicate action ID, then claim the seat. (technical-plan 3 Sitting and drinks)
- A unique seat key and a unique seated-member constraint settle races. (technical-plan 3 Sitting and drinks)
- Animate only the accepted result. (technical-plan 3 Sitting and drinks)
- Repeated orders cannot create a second claim or duplicate stamp. (technical-plan 3 Sitting and drinks)
- Standing releases the seat. (technical-plan 3 Sitting and drinks)
- After unexpected disconnect, hold the seat for 30 seconds from detection. (technical-plan 3 Sleep and recovery)
- A previous occupant cannot displace a new occupant after expiry. (playtest 1)
- Leaving a zone clears its subscriptions. (technical-plan 3 Sitting and drinks)

## 6. Activities and results

- Every activity must have a clear beginning, shared state, late-join rule, leave rule, host-transfer rule, and ending state. (original-draft 5.4)
- Late joiners receive the current shared state. (original-draft 6.4)
- Leaving releases the seat and updates the group. (original-draft 6.4)
- The first shared memento is a pixel stamp called First Round. Two different accounts at the same table each order a drink and choose Cheers once both cups arrive. Both earn the stamp exactly once. (README 3)
- It can be pinned or kept private. (README 3)
- Quiet participation never requires this action. (README 3)
- No score, tradable value, leaderboard, attendance penalty or repeated reward. (README 3)
- Shared focus: a seated member starts a session. Store its start, end and participants. A late arrival receives time remaining. (technical-plan 3 Shared focus)
- On host departure, offer control to the earliest remaining participant. If nobody remains, end the session. (technical-plan 3 Shared focus)
- Finish once at the deadline. Browsers draw their own countdown. (technical-plan 3 Shared focus)
- Use the object's single alarm for the nearest pending deadline. (technical-plan 3 Shared focus)

## 7. Orbits and friendship

- Invite to Orbit sends a mutual friend invitation. (original-draft 2.3)
- Acceptance creates a mutual Orbit relationship. (original-draft 6.3)
- Either person may later promote the other to Inner Orbit, remove them, mute them, or block them. (original-draft 6.3)
- "Invite to Orbit" is preferred over "Add to Orbit" because the relationship is mutual. Nobody follows or collects another person one-sidedly. (original-draft 2.3)
- There is no follower count, public like total, paid visibility or endless activity feed. (README 4)
- Friendship stays mutual. A member can remove it anytime. (README 4)
- Only mutual Orbit members who have just shared a table may propose "Same time tomorrow?". (README 3)
- One pending invitation per pair. Limit proposals to one per pair per day. (README 3)
- A plan reserves no chair and grants no presence permission. (README 3)
- Exact current place is visible to Orbit members only by default. (original-draft 8.3)

## 8. Appreciations and no popularity metrics

- Appreciations require a meaningful context, such as completing an activity together or attending a hosted room. (original-draft 5.5)
- Daily and per-person caps prevent farming. (original-draft 5.5)
- No dislikes, downvotes, or public negative score. (original-draft 5.5)
- Appreciation totals may appear on the profile only if the member enables them. (original-draft 5.5)
- Appreciations contribute to selected community achievements but do not buy visibility in public places. (original-draft 5.5)

## 9. Anti-toxicity rules

- No global popularity leaderboard in the MVP. (original-draft 5.5)
- No ranking of Orbit members against one another. (original-draft 5.5)
- No paid achievement that pretends to be earned. (original-draft 5.5)
- No streak design that punishes illness, rest, or time away. Streaks require freezes or weekly goals. (original-draft 5.5)
- No public exact Orbit count by default; the member may show it, show a milestone range, or hide it. (original-draft 5.5)
- Achievements reward participation, hosting, exploration, collection, and contribution, not merely time spent idle. (original-draft 5.5)

## 10. Chat permissions

- Proximity speech bubbles with a defined radius. (original-draft 7.7)
- Table or activity chat. (original-draft 7.7)
- Shared Orbit party chat. (original-draft 7.7)
- Direct messages with Orbit members. (original-draft 7.7)
- System announcements. (original-draft 7.7)
- Restrict conversation to seated participants during the pilot. (technical-plan 4.3)
- Label the audience in the composer. (technical-plan 4.3 and README 3)
- Only people at the same conversation table receive the message. (README 3)
- Standing up ends that chat. (README 3)

## 11. Mutes, blocks and rate limits

- Mute suppresses a speaker. (technical-plan 4.4)
- Block ends the relationship and plans, suppresses messages and join actions in both directions and prevents a shared table. (technical-plan 4.4)
- Offer immediate separation without naming the blocker. (technical-plan 4.4)
- Keep reporting available after leaving or blocking. (technical-plan 4.4)
- Validate inputs as plain text, limit size and rate by action. (technical-plan 4.4)
- Use a locally reviewed English and Filipino filter alongside human decisions. (technical-plan 4.4)
- Rate limits for chat, Orbit requests, room invites, movement events, and account creation. (original-draft 9)
- Block, mute, report, and leave-instance actions available from avatar, profile, chat, and activity surfaces. (original-draft 9)

## 12. Safety and reports

- Report context capture: place, instance, activity, recent relevant messages, and participants, subject to privacy policy. (original-draft 9)
- Moderator queue with severity, repeat-offender history, evidence, decision, and appeal. (original-draft 9)
- Clear community rules written in plain language. (original-draft 9)
- Age policy and regional legal review before public launch. (original-draft 9)
- No private voice recording by default. (original-draft 9)
- Safety is a launch feature, not a later patch. (original-draft 9)
- Disable chat if report handling or moderation is unavailable. (technical-plan 4.4)
- The product must not use "cosy" branding to minimise harassment. (original-draft 9)

## 13. Pilot visibility limits

- Keep free-text proximity chat, DMs, links, uploads and voice disabled for this test. (technical-plan 4.3)
- Hidden members remain visible to people physically present in that area. (technical-plan 4.3)
- Send only co-present avatars in the same zone, plus explicitly permitted Orbit activity. (technical-plan 4.3)
- Strangers may use proximity chat in public places in the wider product, subject to mute, block, and rate limits. (original-draft 8.3) Agent's call, pending owner for pilot.

## 14. Retention windows

- Expire ordinary messages after 10 minutes and invitations after their window. (technical-plan 4.6)
- Keep a minimal record of second visits for 14 days. (technical-plan 4.6)
- Remove closed report evidence after 30 days unless an authorized hold applies. (technical-plan 4.6)
- Agree on account closure, appeal deadlines, audit retention, backups and deletion procedures before real use. (technical-plan 4.6)

## 15. Money

- ₱0 in new software, hosting, database, API and asset fees. (README budget)
- Use existing hardware and local tools first. (technical-plan budget policy)
- For hosting, use only an explicitly confirmed Workers Free account with enough unused quota. (technical-plan budget policy)
- Do not enable a paid subscription, trial with automatic conversion, billable add-on, metered fallback or paid build pipeline. (technical-plan budget policy)
- If that condition fails, keep testing locally. (technical-plan budget policy)

## 16. Data and storage rules

- Use immutable member IDs and unique normalized handles. (technical-plan 4.5)
- Keep one record per unordered Orbit pair, directional blocks and mutes, and a unique award per member and stamp. (technical-plan 4.5)
- Keep a short server-side chat buffer for reports. (technical-plan 4.5)
- Restrict evidence to the relevant conversation and timestamps. (technical-plan 4.5)
- Store report decisions, appeals and staff actions with actor and reason. (technical-plan 4.5)
- Prevent ordinary application roles from editing the audit log. (technical-plan 4.5)
- Keep positions and animation frames out of SQL. (technical-plan 2)
- Use indexed lookups. Count index changes, deletions and alarm scheduling. (technical-plan 2)
- Storage accumulates across days. (technical-plan 2)

## 17. Portability

- Keep map rules, seating, focus, Orbit permissions and award logic in plain TypeScript. (technical-plan 3 Portability)
- Isolate Cloudflare bindings, storage and sockets behind small interfaces. (technical-plan 3 Portability)
- Verify a local export and import of the pilot's durable records with fictional data. (technical-plan 3 Portability)

## 18. Testing and quality gates

- "No phase is complete because screens exist. Each gate must be demonstrated." (original-draft 13)
- Functional gates include account creation, sign-in, sign-out and session recovery; avatar creation and loadout persistence; instance assignment, capacity rollover, friend join and reconnect; movement validation and collision; chat permissions; Orbit request lifecycle; activity join, late join, leave, host transfer and completion; Nook editing, visitor permissions and furniture persistence; block, mute, report, moderation decision and appeal; admin management; achievement progress, unlock, pinning, rarity display and anti-farming rules; public profile at /@username, privacy controls, reserved username handling and profile-link stability. (original-draft 13.1)
- Realtime gates include simulated load at target instance capacity; multiple full instances across multiple realtime processes; interest-management bandwidth measurement; reconnect during movement, chat, film playback and activity participation; server restart and instance recovery; abuse tests. (original-draft 13.2)
- Every critical action has a visible label, not only an icon. (original-draft 13.3)
- Avatar, seat, activity and Orbit states are readable without relying on colour alone. (original-draft 13.3)
- Keyboard navigation reaches menus, chat, Orbit, settings and activity controls. (original-draft 13.3)
- Test accounts can be created in a non-production environment without exposing real user data. (original-draft 13.3)
- Admin actions show target, consequence and confirmation before irreversible changes. (original-draft 13.3)
- Error states state what happened, whether progress was saved and what the user can do next. (original-draft 13.3)
- Accessibility gates: reduced-motion option, chat text scaling, colour-independent status indicators, keyboard-only menu and activity participation where feasible, captions or text alternatives for important audio cues, photosensitivity review, mobile browser layout testing. (original-draft 13.4)

## 19. Stop conditions

- Pause the pilot if safety controls fail, unauthorized data reaches a client, an award or seat is duplicated, required storage fails, moderation coverage ends or quota headroom becomes unsafe. (playtest 3 Stop conditions)
- Keep reporting and help available through the agreed fallback. (playtest 3 Stop conditions)

## 20. Commits

- Commit each batch. (AGENTS.md)
- Stage only your own paths, by exact path. (AGENTS.md)
- Use the repo's configured git author. (AGENTS.md)
- No AI attribution or co-author footers. (AGENTS.md)
- Push to GitHub. (AGENTS.md)

## 21. Decisions

- Every build report names the decision IDs it relied on. (AGENTS.md)
- After every session, add that session's decisions to DECISIONS.md. (AGENTS.md)
- A decision is superseded, never deleted. (AGENTS.md)
- Never mark the agent's own call as ratified by benny. (AGENTS.md)
- Status is "proposed in draft, awaiting owner ratification by benny" unless the doc already says ratified. (setup job)

## 22. Environment variables

- Do not commit credential values. (gravity_index guidance not applicable; draft safety)
- Keep remote bindings, preview deployments and production credentials out of local tests. (technical-plan Local first)

## 23. Docs and help in step with features

- Docs and help text must match the features shipped. (setup job)
- Update docs when behavior changes. (setup job)

## 24. Code standards

- DRY: one implementation per behaviour. Do not duplicate logic. (AGENTS.md)
- Find the root cause. Do not patch symptoms or work around them. (AGENTS.md)
- Structure by concern: small modules, one responsibility each, no duplicate components. (AGENTS.md)
- Portability: keep rules, seating, focus, Orbit permissions and award logic in plain TypeScript. Keep Cloudflare bindings, storage and sockets behind small interfaces. (technical-plan 3 Portability)
- Comments explain why, not what. (AGENTS.md)
- Clear errors: state what happened, whether progress was saved and what to do next. No vague messages. (original-draft 13.3)
- Accessibility and keyboard play for a browser game: labeled controls, keyboard navigation, screen reader labels, reduced motion, no sound required. (original-draft 13.3, 13.4)
- No em dashes in user-facing copy. (AGENTS.md)
- Tests for changed logic and suspected regressions. (AGENTS.md)

## 25. Security rules for a realtime world

- Faked move or teleported position: the server computes the current tile from the previous path and server time. It validates session, zone, sequence number, map revision, speed, direction, collision, teleport attempts and place boundaries. Refusal: "That move is not allowed."
- Forged seat claim or two people in one seat: one transaction checks distance, availability, restrictions and duplicate action ID, then claims the seat. A unique seat key and a unique seated-member constraint settle races. Refusal: "That seat is no longer available."
- Duplicate award: keep a unique award per member and stamp. Repeated orders cannot create a second claim or duplicate stamp. Refusal: "You already have that stamp."
- Invite code used twice: consume the expiring single-use code atomically at passkey registration. Refusal: "This invite code has already been used."
- Session cookie that is not `__Host-` with all flags: use an opaque host-only session cookie with `__Host-` prefix, Secure, HttpOnly, Path=/ and SameSite=Strict. Refusal: "Sign in again."
- Private place or Orbit info leaking to a non-member: send only co-present avatars in the same zone, plus explicitly permitted Orbit activity. Refusal: "You cannot see that."
- Flood of WebSocket messages: rate limits by action. Every 20 incoming WebSocket messages count as one request for pricing. Refusal: "Too many requests. Try again in a moment." Disconnect repeat offenders.
- Moderation or report handling down: disable chat if report handling or moderation is unavailable. Keep reporting and help available through the agreed fallback. Refusal: "Chat is paused while safety review is unavailable."