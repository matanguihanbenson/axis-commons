# DECISIONS.md

## What this system is

Axis Commons is a realtime pixel social world for the web. People create an avatar, enter shared places, see who is around, and spend time together through ordinary activities. It is not a feed-first social network. It has no infinite scroll and no one-sided follower graph. Presence, place, activity, and mutual relationships are the product. (README.md, original-draft.txt 1)

## Schema

Each entry uses these fields:

- ID: D-001 upwards, never reused.
- Date: decision date.
- Area: short area name.
- Context: why the decision was needed.
- Decision: the decision made.
- Alternatives considered: other options.
- Why: reason.
- Evidence: quote and file.
- Status: proposed in draft, awaiting owner ratification by benny, unless the doc says ratified.
- Outcome: result or pending.
- Source: file and section.

A decision is superseded, never deleted. Add a new entry that references the old one.

## Entries

### D-001
- Date: 19 December 2026
- Area: Budget and stack
- Context: The pilot must cost ₱0 in new fees.
- Decision: Use a static TypeScript client and one SQLite-backed Cloudflare Durable Object for the invited group.
- Alternatives considered: Next.js shell, PixiJS or Phaser, Colyseus, Socket.IO, PostgreSQL, Redis, LiveKit voice, CDN, object storage (original draft 7.1).
- Why: One authority decides seats, messages and rewards; keeps within one free hosting plan.
- Evidence: "Use a static TypeScript client and one SQLite-backed Cloudflare Durable Object for the invited group." (docs/technical-plan.md Recommendation)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-002
- Date: 19 December 2026
- Area: Budget
- Context: No new spending.
- Decision: Use only an explicitly confirmed Workers Free account with enough unused quota. Do not enable a paid subscription, trial with automatic conversion, billable add-on, metered fallback or paid build pipeline. If that condition fails, keep testing locally.
- Alternatives considered: Paid hosting or managed services.
- Why: Budget policy.
- Evidence: "Do not enable a paid subscription, trial with automatic conversion, billable add-on, metered fallback or paid build pipeline." (docs/technical-plan.md Budget policy)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-003
- Date: 19 December 2026
- Area: World model
- Context: Social usability.
- Decision: The world is never simulated as one giant room containing every user. Each place can have many instances.
- Alternatives considered: One shared room.
- Why: Smaller instances keep conversation readable and help people recognise one another.
- Evidence: "The world must never be simulated as one giant room containing every user." (docs/original-draft.txt 7.3)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-004
- Date: 19 December 2026
- Area: Authority
- Context: Prevent client cheating.
- Decision: The server is authoritative for movement, collision, membership, capacity, seats, activity, chat permissions, inventory, room authority and activity state.
- Alternatives considered: Client-authoritative movement.
- Why: The browser sends intentions; the server validates and broadcasts.
- Evidence: "The server is authoritative for:" (docs/original-draft.txt 7.2)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-005
- Date: 19 December 2026
- Area: Social graph
- Context: Avoid follower economy.
- Decision: No one-sided follower graph. Friendship is mutual and removable. No follower count, public like total, paid visibility or endless activity feed.
- Alternatives considered: Follower-based social network.
- Why: Presence, place, activity and mutual relationships are the product.
- Evidence: "There is no follower count, public like total, paid visibility or endless activity feed. Friendship stays mutual. A member can remove it anytime." (README.md 4)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: README.md

### D-006
- Date: 19 December 2026
- Area: Visibility
- Context: Privacy default.
- Decision: Exact current place is visible to Orbit members only by default.
- Alternatives considered: Public place visibility.
- Why: Privacy layers.
- Evidence: "Exact current place is visible to Orbit members only by default." (docs/original-draft.txt 8.3)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-007
- Date: 19 December 2026
- Area: Identity
- Context: Invited pilot enrollment.
- Decision: Give each invited tester an expiring single-use enrollment code privately. Atomically consume it when a passkey is registered.
- Alternatives considered: Open sign-up or email links.
- Why: Private enrollment and safety.
- Evidence: "Give each invited tester an expiring single-use enrollment code privately. Atomically consume it when a passkey is registered." (docs/technical-plan.md 4.1)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-008
- Date: 19 December 2026
- Area: Sessions
- Context: Secure session handling.
- Decision: Use an opaque host-only session cookie with `__Host-` prefix, Secure, HttpOnly, Path=/ and SameSite=Strict.
- Alternatives considered: Token in URL or localStorage.
- Why: Session security.
- Evidence: "Use an opaque host-only session cookie with `__Host-` prefix, Secure, HttpOnly, Path=/ and SameSite=Strict." (docs/technical-plan.md 4.2)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-009
- Date: 19 December 2026
- Area: Pilot chat
- Context: Reduce risk in pilot.
- Decision: Keep free-text proximity chat, DMs, links, uploads and voice disabled for this test. Restrict conversation to seated participants. Label the audience in the composer.
- Alternatives considered: Full chat from start.
- Why: Pilot safety and scope.
- Evidence: "Keep free-text proximity chat, DMs, links, uploads and voice disabled for this test." (docs/technical-plan.md 4.3)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-010
- Date: 19 December 2026
- Area: Retention
- Context: Data minimisation.
- Decision: Expire ordinary messages after 10 minutes and invitations after their window. Keep a minimal record of second visits for 14 days. Remove closed report evidence after 30 days unless an authorized hold applies.
- Alternatives considered: Longer retention.
- Why: Privacy and storage limits.
- Evidence: "Expire ordinary messages after 10 minutes and invitations after their window. Keep a minimal record of second visits for 14 days. Remove closed report evidence after 30 days unless an authorized hold applies." (docs/technical-plan.md 4.6)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-011
- Date: 19 December 2026
- Area: Seating
- Context: Race conditions on chairs.
- Decision: In one transaction check distance, availability, restrictions and duplicate action ID, then claim the seat. Use a unique seat key and a unique seated-member constraint. Hold the seat for 30 seconds after disconnect.
- Alternatives considered: Client-side seat claim.
- Why: Server authority and fairness.
- Evidence: "In one transaction check distance, availability, restrictions and duplicate action ID, then claim the seat." (docs/technical-plan.md 3 Sitting and drinks)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-012
- Date: 19 December 2026
- Area: Reward
- Context: First shared memento.
- Decision: The First Round stamp is earned when two different accounts at the same table each order a drink and choose Cheers once both cups arrive. Both earn it exactly once. It can be pinned or kept private.
- Alternatives considered: Repeatable or tradable reward.
- Why: Shared ritual without score or leaderboard.
- Evidence: "Both earn the stamp exactly once." (README.md 3)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: README.md

### D-013
- Date: 19 December 2026
- Area: Meeting plan
- Context: Return visits.
- Decision: Only mutual Orbit members who have just shared a table may propose "Same time tomorrow?". One pending invitation per pair. Limit proposals to one per pair per day. A plan reserves no chair and grants no presence permission.
- Alternatives considered: Open meeting invites.
- Why: Familiarity and consent.
- Evidence: "A plan reserves no chair and grants no presence permission." (README.md 3)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: README.md

### D-014
- Date: 19 December 2026
- Area: Capacity
- Context: Social usability.
- Decision: Capacity is a social-design limit. Proposed starting ranges: cafe table 2-6, cafe instance 30-60, plaza instance 80-150, cinema screening 20-50, park instance 40-80, Nook 10-30, voice group 2-8.
- Alternatives considered: Technical maximum capacity.
- Why: Conversation readability and recognition.
- Evidence: "Capacity is a social-design limit, not only a technical limit." (docs/original-draft.txt 7.4)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-015
- Date: 19 December 2026
- Area: Renderer
- Context: Rendering choice.
- Decision: PixiJS is the proposed rendering choice, pending a touch, keyboard and performance check.
- Alternatives considered: Phaser.
- Why: Pixel world rendering.
- Evidence: "PixiJS is the proposed rendering choice pending a touch, keyboard and performance check." (docs/technical-plan.md 1)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-016
- Date: 19 December 2026
- Area: Host
- Context: Domain choice.
- Decision: `commons.pr-axisdev.com` can serve the app, API and secure WebSocket on the same origin. No DNS, hosting or account changes are part of this proposal.
- Alternatives considered: Other hostnames.
- Why: Same-origin app, API and WebSocket.
- Evidence: "No DNS, hosting or account changes are part of this proposal." (docs/technical-plan.md 5)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-017
- Date: 19 December 2026
- Area: Scope
- Context: Pilot size.
- Decision: One neighbourhood with a tiny Plaza and adjoining cafe, up to 12 people total. Two four-seat conversation tables and one four-seat quiet table.
- Alternatives considered: More rooms or larger capacity.
- Why: Two visible places can feel alive with four people.
- Evidence: "One neighborhood with a tiny Plaza and adjoining café, up to 12 people total" (README.md 2)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: README.md

### D-018
- Date: 19 December 2026
- Area: Appreciations
- Context: Avoid like economy.
- Decision: Appreciations require a meaningful context, have daily and per-person caps, have no dislikes or downvotes, and do not buy visibility.
- Alternatives considered: Public like button on every object.
- Why: Positive acknowledgement tied to real shared activity.
- Evidence: "An Appreciation requires a meaningful context, such as completing an activity together or attending a hosted room." (docs/original-draft.txt 5.5)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-019
- Date: 19 December 2026
- Area: Anti-toxicity
- Context: Status without popularity.
- Decision: No global popularity leaderboard in the MVP. No ranking of Orbit members against one another. No paid achievement that pretends to be earned. No streak design that punishes illness, rest, or time away.
- Alternatives considered: Leaderboards and streaks.
- Why: Status must not copy the follower economy.
- Evidence: "No global popularity leaderboard in the MVP." (docs/original-draft.txt 5.5)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-020
- Date: 19 December 2026
- Area: Portability
- Context: Avoid lock-in.
- Decision: Keep map rules, seating, focus, Orbit permissions and award logic in plain TypeScript. Isolate Cloudflare bindings, storage and sockets behind small interfaces.
- Alternatives considered: Cloudflare-specific logic throughout.
- Why: Records can move if free services change.
- Evidence: "Keep map rules, seating, focus, Orbit permissions and award logic in plain TypeScript." (docs/technical-plan.md 3 Portability)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-021
- Date: 19 December 2026
- Area: Quality
- Context: Phase completion.
- Decision: No phase is complete because screens exist. Each gate must be demonstrated.
- Alternatives considered: Feature-complete by screens.
- Why: Quality gates.
- Evidence: "No phase is complete because screens exist. Each gate must be demonstrated." (docs/original-draft.txt 13)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/original-draft.txt

### D-022
- Date: 19 December 2026
- Area: Stop conditions
- Context: Pilot safety.
- Decision: Pause the pilot if safety controls fail, unauthorized data reaches a client, an award or seat is duplicated, required storage fails, moderation coverage ends or quota headroom becomes unsafe.
- Alternatives considered: Continue and fix later.
- Why: Stop conditions.
- Evidence: "Pause the pilot if safety controls fail, unauthorized data reaches a client, an award or seat is duplicated, required storage fails, moderation coverage ends or quota headroom becomes unsafe." (docs/playtest.md 3 Stop conditions)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/playtest.md

### D-023
- Date: 19 December 2026
- Area: Safety
- Context: Moderation availability.
- Decision: Disable chat if report handling or moderation is unavailable. Block ends the relationship and plans, suppresses messages and join actions in both directions and prevents a shared table.
- Alternatives considered: Keep chat open without moderation.
- Why: Safety is a launch feature.
- Evidence: "Disable chat if report handling or moderation is unavailable." (docs/technical-plan.md 4.4)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md

### D-024
- Date: 19 December 2026
- Area: Data
- Context: Records and audit.
- Decision: Use immutable member IDs and unique normalized handles. Keep one record per unordered Orbit pair, directional blocks and mutes, and a unique award per member and stamp. Prevent ordinary application roles from editing the audit log.
- Alternatives considered: Mutable IDs and shared records.
- Why: Data integrity and audit.
- Evidence: "Use immutable member IDs and unique normalized handles." (docs/technical-plan.md 4.5)
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: docs/technical-plan.md
### D-025
- Date: 19 December 2026
- Area: Agent workflow
- Context: Axis Commons is a realtime game world, not a CRM.
- Decision: Add `world-server` and `playtest` helper roles, with rules in `agents/rules/world-server.md` and `agents/rules/playtest.md`.
- Alternatives considered: Keep only CRM-style roles.
- Why: The Durable Object protocol and playtest checks need dedicated owners.
- Evidence: agent's call, pending owner
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: agents/rules/world-server.md, agents/rules/playtest.md

### D-026
- Date: 19 December 2026
- Area: Security
- Context: Realtime world attacks.
- Decision: Apply the game-specific security rules and plain refusal messages in rules.md section 25.
- Alternatives considered: Generic web security rules only.
- Why: Faked moves, forged seats, duplicate awards, reused invite codes, cookie flags, data leaks and message floods need explicit handling.
- Evidence: agent's call, pending owner
- Status: ratified by benny (19 Dec 2026)
- Outcome: Ratified 19 Dec 2026.
- Source: rules.md section 25

### D-027
- Date: 19 December 2026
- Area: Commits
- Context: benny set the commit author email.
- Decision: Use `mark.up1109@gmail.com` as `user.email` for commits in this repo, keeping the author name already configured on the machine.
- Alternatives considered: Use a different email.
- Why: benny's instruction.
- Evidence: "for commits, use my mark.up1109@gmail.com" (benny's message, 19 Dec 2026)
- Status: ratified by benny
- Outcome: Pending
- Source: benny's message 19 Dec 2026

### D-028
- Date: 19 December 2026
- Area: Phase 0 core implementation
- Context: The local proof core needed concrete values not fixed by the docs.
- Decision: Use a 10 by 8 walkable tile map, a 100 ms movement cooldown, immediate drink delivery, a 280 character table chat limit, one pending Orbit invitation per pair, and avatar start at tile 0,0.
- Alternatives considered: Other map sizes and timing values.
- Why: Keep the first local proof simple and testable while retaining server authority.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/world/map.ts, src/world/world.ts

### D-029
- Date: 19 December 2026
- Area: Rendering
- Context: The browser map UI needed a renderer.
- Decision: Use a plain canvas renderer for the local proof instead of adding PixiJS now.
- Alternatives considered: PixiJS.
- Why: Keeps the first browser build small and dependency-light while preserving the pixel look.
- Evidence: agent's call, pending owner
- Status: superseded by D-032
- Outcome: Superseded by D-032.
- Source: web/src/main.ts

### D-030
- Date: 19 December 2026
- Area: Local testing
- Context: Benny needs two browser profiles side by side.
- Decision: Use a `member` query parameter for the two fictional local members and keep it out of hosted builds.
- Alternatives considered: A sign-in screen.
- Why: Simple local testing without real authentication.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: web/src/main.ts

### D-031
- Date: 19 December 2026
- Area: Automated testing
- Context: Phase 0 needed proof that every playtest check passes.
- Decision: Run the Phase 0 checks with `npm run playtest:local`, which starts the real local server and drives three WebSocket clients (Ana, Ben, observer) using the same protocol as the browser. Short waits and an injectable clock cover timing instead of long sleeps.
- Alternatives considered: Manual browser checks only, or a fake server.
- Why: Proves behaviour over real connections and keeps timing short.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: scripts/playtest-local.mjs


### D-032
- Date: 19 December 2026
- Area: Rendering
- Context: Benny asked for PixiJS and a real pixel look.
- Decision: Replace the plain canvas renderer with PixiJS, add original pixel sprites and a separate scene data module, and keep logic coordinates unchanged.
- Alternatives considered: Keep plain canvas.
- Why: benny chose PixiJS.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: web/src/main.ts, web/src/scene.ts, web/src/pixelArt.ts

### D-033
- Date: 19 December 2026
- Area: Movement
- Context: Benny asked to move in all directions, not only left, right, up and down. The map movement was 4-way before (D-028).
- Decision: Allow eight movement directions. A diagonal step moves to a diagonal neighbour tile at the same 100 ms cost and cooldown as a straight step. A diagonal step is refused when either adjacent side tile is blocked or occupied.
- Alternatives considered: Keep 4-way movement only, or allow diagonal movement without a corner rule.
- Why: Natural movement while keeping the same speed limit and preventing corner cutting.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/world/world.ts, src/world/map.ts

### D-034
- Date: 19 December 2026
- Area: Movement
- Context: Benny asked to click or tap to walk to a tile.
- Decision: Clicking or tapping a walkable tile proposes a destination. The server computes and validates the path, then returns accepted waypoints, start time and speed. Other clients animate the avatar along that path. Stop and direction changes take effect at once.
- Alternatives considered: Client-side pathfinding, or sending every intermediate tile from the client.
- Why: The server stays the only authority for position and speed.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/world/world.ts, web/src/main.ts

### D-035
- Date: 19 December 2026
- Area: Security
- Context: Movement needs anti-cheat checks.
- Decision: Validate session, zone, sequence number, map revision, speed measured over real time with diagonal counted the same as a straight step, collision, teleport attempts and place boundaries. A client that sends a direct position is refused.
- Alternatives considered: Trust client coordinates.
- Why: D-004 server authority.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/protocol.ts, src/world/world.ts

### D-036
- Date: 19 December 2026
- Area: Avatar
- Context: Testers need to choose how they look before walking in.
- Decision: Let a member pick one of four pixel avatar looks on first entry and from a Choose look button later. Save the choice with the member so reconnect restores it and other members see it. Keep it local to test members for now.
- Alternatives considered: Fixed avatar by member name only, or real accounts.
- Why: Personal identity without authentication work in the local proof.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: web/src/main.ts, src/world/world.ts

### D-037
- Date: 19 December 2026
- Area: Scene
- Context: D-017 ratified one neighbourhood with a tiny Plaza and adjoining cafe.
- Decision: Build the Plaza as a second scene in the same scene data format as the cafe: small square, warm paving, grass or planters, a centrepiece, and the cafe as a visible doorway.
- Alternatives considered: Keep only the cafe until more scenes are built.
- Why: Gives the neighbourhood a second place while keeping the same pixel style.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: web/src/scene.ts, src/world/map.ts

### D-038
- Date: 19 December 2026
- Area: Zones
- Context: D-003 and D-004 require places to be separate zones with server authority.
- Decision: Treat the cafe and Plaza as separate zones. The server tracks who is in which place, sends presence only for the same place, and keeps seat, drink and table chat logic cafe-only. Movement validation, collision and click paths work per place and map revision. Walking through a marked doorway changes place and releases any held cafe seat.
- Alternatives considered: One shared map with all places.
- Why: Keeps places readable and protects cafe-only actions.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/world/world.ts, src/server.ts

### D-039
- Date: 19 December 2026
- Area: Meeting plan
- Context: D-013 requires a "Same time tomorrow?" flow between mutual Orbit members who just shared a table.
- Decision: Add propose, accept, decline and cancel messages. Require a mutual Orbit pair and a shared table in the current visit. Allow one pending request and one proposal per pair per visit. Store one plan per pair with a fixed morning, afternoon or evening slot. Refuse fakes with plain lines.
- Alternatives considered: Free-text planning or notifications outside the app.
- Why: Keeps planning simple, consensual and local to the app.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/world/world.ts, src/protocol.ts

### D-040
- Date: 19 December 2026
- Area: UI
- Context: Testers need to propose and manage meeting plans.
- Decision: Show a Same time tomorrow? control in the Plans area after two mutual Orbit members share a table. Show accept and decline for incoming requests and a cancel action for accepted plans. Keep buttons labeled, at least 44 px, keyboard reachable, and show server refusals in plain words.
- Alternatives considered: Automatic planning without a request.
- Why: Explicit consent and clear controls.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending
- Source: web/index.html, web/src/main.ts

### D-041
- Date: 19 December 2026
- Area: Security
- Context: Security audit 1 (b1b8097) listed 14 findings on the Phase 0 build; rules.md section 25 requires the refusal lines and limits used.
- Decision: Fix all 14 findings or explain why they do not apply: WebSocket rate limiting (20 messages per request, disconnect repeat offenders), malformed envelope and size validation, scoped Orbit pairs, non-walkable seat tiles, seat release on move/walk, first-move cooldown, member-scoped action IDs with fresh replay flag, collision and visibility helpers, cleaned chat text, production guard for the local identity picker, and no presence for unjoined sockets. Keep the refusal lines exactly as rules.md section 25 states. Finding 10 is not applicable to the single-process in-memory store and is deferred to the Durable Object implementation.
- Alternatives considered: Fixing only the three High findings.
- Why: Closes the audit batch and keeps the 41 tests and 6 playtest checks passing.
- Evidence: "Fix all 14 findings" (agents/reports/security-audit-1.md)
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/server.ts, src/world/world.ts, src/world/map.ts, src/world/validation.ts, src/world/rateLimit.ts, web/src/main.ts, tests/core.test.ts

### D-042
- Date: 19 December 2026
- Area: UI
- Context: The browser shell put the control panel beside the game and did not fit phones.
- Decision: Make the Pixi canvas fill the viewport, hide the control panel behind a Menu button that opens it as a drawer, add a Full screen toggle using the real Fullscreen API with a graceful fallback, and show a virtual joystick on coarse-pointer devices in the bottom-left safe area. Keep all controls and information in the drawer, with 44px targets.
- Alternatives considered: Keeping a side panel on desktop and a separate mobile page.
- Why: Keeps the game as the whole screen while all actions stay reachable on phones.
- Evidence: "hide the dev panel behind a button", "make the game view fullscreen", "on mobile add a virtual joystick", "make all actions reachable on phones" (user request)
- Status: agent's call, pending owner
- Outcome: Pending
- Source: web/index.html, web/src/style.css, web/src/main.ts, docs/help-local.md

### D-043
- Date: 19 December 2026
- Area: World
- Context: The game started inside the cafe; benny asked for an outdoor town square as the default starting world, with the cafe as a separate door-accessed zone.
- Decision: Replace the Plaza zone with a `town-square` zone (16x12) as the default spawn; keep `cafe-corner` (10x8) as a separate zone entered through the cafe door tile at town-square (13,6) to cafe (9,3), with the cafe exit at (9,3) returning to town-square (13,7). Presence, Orbit, seats and drinks remain scoped by zone. Old Plaza is removed.
- Alternatives considered: Keeping the Plaza as a second outdoor zone; teleporting between zones without door tiles.
- Why: Gives an outdoor starting area, keeps the cafe interior intact, and preserves server-validated door transitions and zone-scoped presence.
- Evidence: "start outside in a town square, not inside the cafe" (user request)
- Status: agent's call, pending owner
- Outcome: Pending
- Source: src/world/map.ts, src/world/factory.ts, src/world/townSquareLayout.ts, web/src/scene.ts, web/src/main.ts, docs/help-local.md

### D-044
- Date: 19 December 2026
- Area: Homes
- Context: The pilot is ₱0 with no payments, and original-draft 5.6 lists virtual land ownership and economy simulation as out of scope.
- Decision: Houses cost nothing in the pilot. A lot and its house are free to claim and build.
- Alternatives considered: Free; or in-world coins with no real money value, which needs a coin balance and earning rules.
- Why: Keeps the pilot inside its ₱0 scope and avoids economy simulation.
- Evidence: "virtual land ownership" and "complex combat, levelling, or economy simulation" (docs/original-draft.txt 5.6)
- Status: agent's call, pending owner (benny's yes)
- Outcome: Pending benny's yes.
- Source: agents/specs/homes-and-npcs.md section 7

### D-045
- Date: 19 December 2026
- Area: Homes
- Context: How many houses can exist at once in the pilot town square.
- Decision: Only the empty lots already drawn in the town square. One house per lot, one lot per player. No new lots are created during the pilot.
- Alternatives considered: Unlimited lots; or an expandable grid of lots.
- Why: Keeps the world small and inside the one-neighbourhood pilot scope.
- Evidence: "One neighbourhood with a tiny Plaza and adjoining café, up to 12 people total" (README.md 2)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: agents/specs/homes-and-npcs.md section 7

### D-046
- Date: 19 December 2026
- Area: Homes
- Context: Two players want the last free lot at the same time.
- Decision: The first valid claim wins. The server transaction checks availability and duplicate action ID. The loser sees "That lot is no longer available." and can pick another lot.
- Alternatives considered: A queue; or a random pick.
- Why: Server authority and fairness, matching the seat claim pattern in D-011.
- Evidence: "In one transaction check distance, availability, restrictions and duplicate action ID, then claim the seat." (docs/technical-plan.md 3)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: agents/specs/homes-and-npcs.md section 7

### D-047
- Date: 19 December 2026
- Area: Homes
- Context: Whether a built house is private, shared, or public space.
- Decision: A built house is shared public space during the pilot. Any player in the town square can see it and enter its doorway. There is no owner-only control in the pilot.
- Alternatives considered: Private owner-only space; or shared with the owner's permission.
- Why: The pilot has no ownership or economy, so shared space keeps the house social.
- Evidence: agent's call, pending owner
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: agents/specs/homes-and-npcs.md section 7

### D-048
- Date: 19 December 2026
- Area: Homes
- Context: The town square needed fixed build sites on the empty corner plots.
- Decision: Use four 2x2 walkable corner lots: `lot-nw` at (0,0)-(1,1), `lot-ne` at (14,0)-(15,1), `lot-sw` at (2,10)-(3,11), and `lot-se` at (14,10)-(15,11). A player must stand on an adjacent tile, not inside the lot. One lot per player. A claimed lot and its house are released after 14 days without a player visit, and `releaseAllLots()` clears all lots when the pilot ends.
- Alternatives considered: Using blocked building tiles; adding new lots during the pilot.
- Why: Marks the existing corner plots as data, keeps them walkable, and keeps the pilot lot count fixed.
- Evidence: "The town square already has empty lots drawn. Turn them into build sites in the map/place data: a fixed set of walkable tiles per lot, with a lot id." (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: src/world/homes.ts, src/world/world.ts, src/world/store.ts

### D-049
- Date: 19 December 2026
- Area: Homes
- Context: Players need a small set of house styles after claiming a lot.
- Decision: Define three named blueprints as data: Cottage, Townhouse, and Shop-house. Each has a 2x2 tile footprint and cost 0 in the pilot. The picked blueprint id is stored as `house.styleId`; the lot keeps `houseId` and `owner`.
- Alternatives considered: One generic house style; charging in-world coins.
- Why: Gives a clear phone picker with distinct finished art and keeps the pilot free.
- Evidence: "Three named blueprints: Cottage, Townhouse, Shop-house. Each has a footprint in tiles and a cost. Cost is 0 in the pilot." (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: src/world/homes.ts, src/world/store.ts, web/src/main.ts

### D-050
- Date: 19 December 2026
- Area: Homes
- Context: The server must own the one-hour build and resume safely after restart.
- Decision: Store house state, current stage, and `stageStartedAt` in the store. Each of the five stages (foundation, frame, walls, roof, finishing) lasts 12 minutes, then the house enters a finished state and stays. A single alarm uses `nextAlarmAt()` for the nearest stage end or 14-day lot release, and `runAlarm(now)` advances stages in order from the stored stage and start time without skipping or repeating. Local uses `InMemoryStore` behind `WorldStore`; the Durable Object path uses the exported SQLite schema (`lots`, `houses`, `member_visits`). `BUILD_STAGE_MS` is an optional local test override and defaults to 12 minutes.
- Alternatives considered: Client-side timers; separate timers per house; skipping overdue stages after restart.
- Why: Keeps the stage server-authoritative, gives late joiners the current stage and time left, and resumes cleanly after restart.
- Evidence: "The build is one hour in five stages of 12 minutes... Advance on a single alarm... After a restart, the build resumes from the stored stage and start time, with no stage skipped or repeated." (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: src/world/homes.ts, src/world/store.ts, src/world/world.ts, src/server.ts

### D-051
- Date: 19 December 2026
- Area: City visuals
- Context: The town view needed a full-width city scene with clearer terrain, buildings, streets and traffic.
- Decision: Bundle original terrain, building, avatar, house, build-stage and vehicle artwork in one SVG sprite atlas. Add walkable streets and marked crossings around the town square, with lightweight client-only car motion that has no effect on authoritative movement or collision. Spawn members at each map's declared entry tile, including the town square plaza entrance. Cover the viewport with a player-following camera and render static scenery separately from animated actors and traffic.
- Alternatives considered: Continue generating every city texture from individual pixel grids; keep the map contained with side gaps; simulate cars as server gameplay.
- Why: A shared atlas gives the city a consistent pixel style, the cover camera uses the whole display, and decorative traffic adds life without changing server rules or adding server load.
- Evidence: "please improve the gameplay and graphhics of the game, currently it looks awful, and the game view is not fullwidth, and the game does not use real spritesheets, even the terrain, buildings, also, i want it to look like a city, with roads, and cars" (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: web/public/assets/city-atlas.svg, src/world/townSquareLayout.ts, src/world/map.ts, src/world/world.ts, web/src/main.ts

### D-052
- Date: 19 December 2026
- Area: Local playtest
- Context: The local playtest depended on a fixed port, an npm wrapper process, the former cafe spawn, and build stages too short to observe reliably.
- Decision: Build the local server before testing, launch its Node process directly on a dynamically reserved loopback port, wait for the listener, enter the cafe from the declared town-square spawn, and use one-second stages in the test environment.
- Alternatives considered: Keep the fixed port and old movement path; use longer arbitrary startup delays.
- Why: Prevents stale servers from contaminating results and makes movement and build-stage checks deterministic enough to verify.
- Evidence: "Repair `playtest-local.mjs` for the declared plaza spawn; make the test server process lifecycle reliable and avoid stale fixed-port state; increase the test-only `BUILD_STAGE_MS` from 250ms (for example to 1000ms) so all construction stages can be observed within the test deadline." (session handoff)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: scripts/playtest-local.mjs

### D-053
- Date: 19 December 2026
- Area: Male avatar sprites
- Context: The supplied male base walk cycle needed to be integrated without removing the four existing avatar looks.
- Decision: Supersede D-036 only as to the avatar choice count. Keep the four existing looks and add an optional `male-base` choice. Store the complete 6x8 atlas, metadata, frames and previews under `web/public/assets/characters/male/base/walk/`. Use the atlas for eight-direction, six-frame client walk animation, with facing derived from the server-provided path and path start. Do not assign avatars based on member names or infer a member's gender.
- Alternatives considered: Replace every avatar with the male base; add the atlas without playback; flatten the files into the shared assets folder.
- Why: Preserves existing identity choices, uses the imported animation correctly, and keeps character assets organized by type and animation.
- Evidence: "this is the base spritesheet for the male characters, please use this and ensure that it is organized and structured cleanly on folder and subfolders" (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: web/public/assets/characters/male/base/walk/, src/world/world.ts, web/src/main.ts

### D-054
- Date: 19 December 2026
- Area: World scale and motion
- Context: City props and traffic were sized with inconsistent multipliers, while movement and camera tracking stepped between tiles.
- Decision: Use a 48px world tile with a consistent 3x scale for the 16px city atlas. Size trees, lamps, benches and cars according to their real proportions; render the central 2x2 fountain as one structure and use separate upper and lower facade tiles for the main building row. Interpolate avatars continuously along accepted server paths and ease the camera toward the player with frame-time-based smoothing. Respect reduced-motion settings by disabling interpolation and camera easing.
- Alternatives considered: Scale all sprites to one tile regardless of source dimensions; use client-only movement; snap the camera to each accepted tile.
- Why: Preserves relative object dimensions, gives structures and traffic clear scale, and removes abrupt movement without weakening server authority.
- Evidence: "please improve the design and layout of the structures, roads, cars, and every sprites, ensure that everything is polished and properly scaled, i currently saw that the some sprites are bigger than others when in fact in real life it doesnt appear that way. also, please smoothen the walk animation and the camera panning" (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: web/public/assets/city-atlas.svg, web/src/main.ts

### D-055
- Date: 19 December 2026
- Area: Avatar display
- Context: D-053 introduced a selectable male base, but the new pack confirms aligned male and female base atlases and customization is being deferred.
- Decision: Supersede D-053 only as to the current picker and displayed base. Remove character selection and render the female base walk cycle for every player, independent of member ID or saved avatar. Keep both base packs in organized folders for later customization.
- Alternatives considered: Keep the current picker; use the male base for everyone; hide all player sprites.
- Why: Gives the game one consistent character sprite now while preserving the prepared base assets for a later customization feature.
- Evidence: "dont show a character selection for now, and dont show any characters for now, jsut show one base sprite for now, we will do the rest like customization later" and form response `display_mode=shared_base, base_sprite=female` (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: C:\Users\werk\Downloads\axis-commons-bases-importable\README.md, web/public/assets/characters/female/base/walk/, web/src/main.ts, web/index.html

### D-056
- Date: 19 December 2026
- Area: City ground textures
- Context: D-051's city atlas supplied ground and road textures, and the user provided a dedicated 128px ground, city and roadside tile atlas.
- Decision: Supersede D-051 only for town-square terrain and road markings. Import the original atlas, JSON, manifest, Tiled metadata, mapping, documentation and preview into `web/public/assets/tiles/city/`. Load it as a PixiJS spritesheet and map grass, plaza paving, concrete paths, asphalt, opaque horizontal crosswalks and a transparent horizontal dashed lane overlay onto the existing 48px grid. Keep buildings, props and vehicles from the existing city atlas because the supplied pack has no replacement sprites for them.
- Alternatives considered: Keep the old generated ground tiles; replace the entire city atlas; draw lane overlays as opaque ground.
- Why: The supplied pack provides compatible city ground and road art while retaining the existing object art; lane markings must composite above the asphalt.
- Evidence: "these are some textures you can use to replace the current texture we have on the game, please import and apply this, also, please ensure that everything is organized by folder." (user request); `axis-commons-tiles-importable/README.md`
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/public/assets/tiles/city/`, `web/src/main.ts`

### D-057
- Date: 19 December 2026
- Area: City vehicles
- Context: The supplied vehicle pack contains documented taxi and ambulance movement atlases sized for 160px-high frames.
- Decision: Import the documented vehicle pack under `web/public/assets/vehicles/` and animate decorative taxi and ambulance traffic from the east- and west-facing atlas frames. Scale frames to the 48px road-tile height; do not simulate passenger, idle, or emergency behaviors.
- Alternatives considered: Continue using placeholder cars; simulate the pack's interaction states.
- Why: Uses the user's real vehicle sprites at consistent road scale without adding gameplay behavior or client authority.
- Evidence: "for the vehicles/cars, please use this sprites, read the docs" (user request); `web/public/assets/vehicles/README.md`
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/public/assets/vehicles/`, `web/src/main.ts`

### D-058
- Date: 19 December 2026
- Area: Avatar visibility and scene depth
- Context: The local client showed no avatar when its presence snapshot omitted the local member, and static props and actors were rendered in separate layers.
- Decision: Show one local base avatar at the shared town-square spawn in development and after a successful join, using only server-accepted positions and paths for movement. Place trees, other scene props, traffic, and actors in a shared depth-sorted layer ordered by their visual baselines.
- Alternatives considered: Hide the avatar until presence arrives; put all actors above or below every prop.
- Why: Makes the game immediately testable without simulating authoritative movement locally, and lets actors correctly pass behind or in front of trees.
- Evidence: "please show a base character i can test immediately on the world" and "why are there sprites behind the trees?" (user request)
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`, `web/src/scene.ts`, `src/world/townSquareLayout.ts`

### D-059
- Date: 19 December 2026
- Area: Action identifiers
- Context: Reusing the counter-only join action ID after a browser refresh replayed an anonymous cached success without associating the new WebSocket with the member.
- Decision: Include a cryptographically generated per-page session ID in every client action ID, retaining the per-session counter to keep actions unique across refreshes and concurrent tabs.
- Alternatives considered: Clear cached join results on disconnect; add special duplicate-join recovery to the server.
- Why: Prevents a stale acknowledgment from masquerading as a successful join and keeps normal action replay semantics unchanged.
- Evidence: "please show a base character i can test immediately on the world" (user request); reproduced with a page reload and the local WebSocket server.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`, `src/world/world.ts`

### D-060
- Date: 19 December 2026
- Area: Isometric town rendering
- Context: The town's flat 48px grid did not match the user-provided isometric art direction or the supplied isometric tile pack.
- Decision: Supersede D-054 and D-056 for the town renderer's tile geometry and terrain, and D-051 for town-scene composition. Use a 2:1 isometric projection with 128 × 64px ground tiles representing 2m on each map axis. Organize the provided pack under `web/public/assets/tiles/isometric/`, use its 128 × 64 terrain and road files at runtime, and keep its higher-resolution variants and manifest organized for later review. Draw current modular shops with reusable PixiJS geometry and keep character and vehicle atlases separate. Use a 16 × 18 town map, with a vertical render margin for roofs.
- Alternatives considered: Keep the flat grid; use only the full atlas; replace all props with generated art.
- Why: The 2:1 projection follows the draft's town direction, the individual tile textures align to the renderer's projection, and structured source files remain available for later scale and quality checks.
- Evidence: User-provided draft sections 17–18 and `C:\Users\werk\Downloads\axis-commons-iso-tiles (1)\iso-tiles`.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `docs/city-visual-spec.md`, `web/src/isometric/`, `web/public/assets/tiles/isometric/`

### D-061
- Date: 19 December 2026
- Area: Isometric traffic
- Context: Previous traffic used the same east/west frames and timing on a flat grid, and car placement crossed the road divider.
- Decision: Supersede D-057 for vehicle orientation, lane placement, scale and animation timing. Render opposing south-east and north-west traffic in two 3m lanes within each 6m road band. Vary desired speeds from 5.8 to 9.3 m/s, accelerate and brake gradually, animate frames by distance, and slow vehicles for pedestrians at marked crossings within 12m. Keep traffic client-rendered and decorative under D-051; it does not change player movement or collision. Freeze traffic under reduced-motion preference.
- Alternatives considered: Same speed and timer for every car; server-simulated traffic; letting cars affect player collision.
- Why: Directional lanes and varied driving behavior read more like ordinary two-way street traffic without introducing a second gameplay authority.
- Evidence: User-provided draft sections 17–18, especially road scale and traffic lanes.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/traffic.ts`, `web/src/isometric/cityLayout.ts`, `web/src/main.ts`

### D-062
- Date: 19 December 2026
- Area: Walking pace
- Context: The former 100ms cooldown let a character cover 2m in 100ms, and diagonal paths used the same duration as cardinal paths.
- Decision: Supersede D-028 and D-033 only for movement timing. Set player walking speed to 1.4 m/s on 2m logical tiles. A cardinal step takes about 1.43 seconds and a diagonal step about 2.02 seconds. Send per-step durations with accepted paths, interpolate those steps in browsers, and permit the first step to start immediately after joining.
- Alternatives considered: Keep the 100ms cadence; use one duration for cardinal and diagonal steps; simulate movement in the browser.
- Why: Gives the sprite a measured walking pace while the server remains the authority for positions and accepted routes.
- Evidence: User request about character movement speed and draft section 18's measured world scale.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `src/world/movement.ts`, `src/world/world.ts`, `web/src/motion.ts`, `web/src/main.ts`

### D-063
- Date: 19 December 2026
- Area: Town street and lot layout
- Context: The earlier 16 × 12 town had no room for two correctly scaled road bands, crossings, a plaza, cafe frontage and corner building lots.
- Decision: Supersede D-048 only for town-square lot coordinates. Use a 16 × 18 map with 6m streets at rows 3–5 and 12–14, crossings at columns 2, 8 and 13, a center plaza, the cafe at the Plaza edge, and four 2 × 2 corner lots outside the vehicle lanes. Block player movement on road and center-mark tiles except marked crossings.
- Alternatives considered: Keep the compact road row; place house lots beside traffic lanes; let players walk across arbitrary road tiles.
- Why: Makes room for paired lanes and a readable isometric street plan while preserving walkable crossings and build sites.
- Evidence: User-provided draft sections 17–18 and their isometric street reference.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `src/world/townSquareLayout.ts`, `src/world/homes.ts`, `src/world/map.ts`, `docs/city-visual-spec.md`

### D-064
- Date: 19 December 2026
- Area: Player spawn placement
- Context: Each map declared one entry tile, so two local players joining together or entering the cafe together could occupy the same tile and visually hide one another.
- Decision: Supersede D-051 only for handling occupied spawn and exit tiles. Keep the declared map spawn or exit arrival tile as the first choice, then choose the nearest unoccupied walkable tile by breadth-first search in the destination place. If no open tile exists, refuse the join or transition with a clear message.
- Alternatives considered: Allow spawn overlap; choose a random tile; start all members on the nearest empty tile without honoring the declared entrance.
- Why: Keeps arrivals together at the intended entrance while making two-player testing readable and movement collision rules consistent.
- Evidence: Local two-player browser inspection showed the common spawn can overlap when another member already occupies it.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `src/world/world.ts`, `tests/core.test.ts`

### D-065
- Date: 20 December 2026
- Area: Town exploration
- Context: The 16 × 18 isometric town was too small to feel explorable and crowded its avenues, shops and home lots.
- Decision: Supersede D-060 and D-063 for town dimensions and composition. Use a connected 48 × 48 town with four districts, four commons, thirteen storefronts, four avenue bands and corner home lots. Keep camera zoom steady and follow the player instead of fitting the full map into the viewport.
- Alternatives considered: Keep the compact map; enlarge the canvas without changing walkable space; zoom out until every district fits.
- Why: Gives players room to travel between distinct neighborhoods while preserving readable scale and continuous paths.
- Evidence: User report: "the map is not expansive and explorable"; map connectivity checks in `tests/core.test.ts`.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `src/world/townSquareLayout.ts`, `web/src/main.ts`, `tests/core.test.ts`, `docs/city-visual-spec.md`

### D-066
- Date: 20 December 2026
- Area: Vehicle lanes and motion
- Context: Traffic appeared to move backward or jitter, and cars ran too close to the center marking.
- Decision: Supersede D-061 for lane placement and traffic speed. Keep eight decorative vehicles across the four avenues, place opposing lanes 0.75 tile from the center line, use distinct desired speeds from 5.4 to 8.2 m/s with gradual acceleration, and update fractional sprite positions on animation frames. Derive the selected atlas heading from each vehicle's logical travel direction.
- Alternatives considered: One shared speed and timer; wider or overlapping lanes; changing player collision to compensate for sprite placement.
- Why: Separates opposing traffic, prevents a per-frame snap from obscuring motion, and keeps each sprite facing its actual route.
- Evidence: User report: "the vehicles, are glitching, not smooth, some run backwards" and "why does the vehicles touches the yellow line on the road?"; direction and lane checks in `tests/core.test.ts`.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/traffic.ts`, `web/src/isometric/cityLayout.ts`, `web/src/main.ts`, `tests/core.test.ts`

### D-067
- Date: 20 December 2026
- Area: Walking pace
- Context: The 1.4 m/s player speed still made the avatar move too quickly for a relaxed neighborhood walk.
- Decision: Supersede D-062 for walking pace. Use 0.9 m/s on 2 m tiles, making a cardinal step about 2.22 seconds and a diagonal step about 3.14 seconds. Animate each accepted step for its server-provided duration.
- Alternatives considered: Preserve the previous pace; shorten only the walk animation while advancing the server position at the old rate.
- Why: Movement and visual stride now share a slower, measured pace.
- Evidence: User report: "the character walks too fast"; duration checks in `tests/core.test.ts`.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `src/world/movement.ts`, `web/src/main.ts`, `tests/core.test.ts`, `docs/city-visual-spec.md`

### D-068
- Date: 20 December 2026
- Area: Keyboard and touch movement
- Context: Keyboard directions did not match the isometric screen, input repeated too quickly for the server cadence, and releasing a key could interrupt a tile unexpectedly.
- Decision: Map arrows and WASD to the visible screen directions, accept input only on the focused world canvas, repeat held input at the accepted movement cadence, and let a started tile finish after release. Make Space and Stop halt at the last completed tile, then wait for the server's next-move time before accepting another step. Give the touch joystick the same movement cadence and keep controls and text fields on normal browser keyboard navigation.
- Alternatives considered: Capture movement keys across the entire page; send rapid requests and show refusals; stop interpolation at an arbitrary position.
- Why: Direction, pacing and focus now behave predictably for keyboard users and players using the touch joystick.
- Evidence: User report: "the keyboard navigation are not usable" and "too hard to navigate via keyboard"; keyboard mapping and stop cooldown checks in `tests/core.test.ts`.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/keyboard.ts`, `web/src/main.ts`, `src/world/world.ts`, `tests/core.test.ts`

### D-069
- Date: 20 December 2026
- Area: Scene rendering performance
- Context: Every player update rebuilt the static ground tiles, multiplying rendering work across the expanded map.
- Decision: Cache the town's static scene layer by scene and lot/building state; update actors and traffic independently during movement.
- Alternatives considered: Rebuild all tiles for every presence and movement event; reduce city size to compensate.
- Why: Keeps large static scenery out of the frequent movement-update path.
- Evidence: The town is 48 × 48 tiles and `render()` now recreates the scene only when its scene or lot signature changes.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`, `web/src/isometric/renderer.ts`

### D-070
- Date: 20 December 2026
- Area: Isometric scale
- Context: The avatar silhouette read too large against street traffic and storefronts, while the facade doors and floors were drawn below a believable human scale.
- Decision: Size the isometric avatar to 56 px tall for a 1.75 m person on the 2 m tile projection. Draw storefront doors at human height and use 80 px storeys to represent 2.5 m. Keep vehicle frame scaling based on the dimensions recorded in its asset manifest.
- Alternatives considered: Scale the full scene uniformly; change the world tile size; leave facades and avatars at unrelated pixel dimensions.
- Why: Ties people, doors, storefront heights and road geometry to one stated world scale.
- Evidence: User report: "there is no proper scaling, like the character is bigger than the cars, and buildings?"; asset dimensions in `web/public/assets/vehicles/README.md`.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`, `web/src/isometric/buildings.ts`, `docs/city-visual-spec.md`

### D-071
- Date: 20 December 2026
- Area: Route-based traffic and bus terminal
- Context: D-066's independent modulo-wrapped lane positions still made traffic feel repetitive and caused visible resets. It had no curb service, route turns, following distance, or place for buses to wait.
- Decision: Supersede D-066 for traffic motion and vehicle behavior. Keep the traffic decorative under D-051, but move each vehicle along a sampled waypoint route with gradual speed changes, stopping-distance braking, same-lane following, crossing yields, named service states, and offscreen-only respawn. Taxis pull into curb stops and use their existing pickup and drop-off frames. Ambulances use a distinct response pace and closer pedestrian-yield threshold. Add one bus route with passenger stops and a ten-second parking dwell in a marked, walkable-sidewalk-accessible terminal lot north of the market avenue. Use existing free art plus an original local SVG bus; do not add a paid dependency or service.
- Alternatives considered: Continue wrapping vehicles on a straight line; simulate traffic on the server; add paid art; make the bus terminal a visual-only building without routes or parking behavior.
- Why: Routes and state changes give traffic readable purpose, while interpolation and offscreen respawn address the visible reversal and teleport complaints. The terminal makes the bus stop meaningful without changing player collision or server authority.
- Evidence: User request to refactor vehicle behavior and add bus parking; Game Developer's public GlassBox account describes lightweight agents with destinations, Wired describes agent interactions, and the SimCity 2013 manual describes bus stops and passenger service. These public descriptions inform the design pattern, not the game's proprietary implementation details.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/traffic.ts`, `web/src/isometric/busTerminal.ts`, `src/world/townSquareLayout.ts`, `web/src/main.ts`, `tests/core.test.ts`, `docs/city-visual-spec.md`

### D-072
- Date: 20 December 2026
- Area: Click-to-tile mapping
- Context: Clicks on the isometric map were shifted about three tiles up-left because the client subtracted the camera's vertical offset a second time after the camera transform already included it.
- Decision: Remove the extra vertical offset from the click-to-tile conversion. Map screen coordinates through the world layer transform only, so the picked tile matches the tile under the pointer.
- Alternatives considered: Keep the offset and adjust pickTile instead; change the camera offset.
- Why: The world layer transform already accounts for the camera offset; applying it again double-corrected every click.
- Evidence: Browser check clicks (24,24), (20,27) and (28,30) and confirms the server walk destination equals the clicked tile at 1280 px and 320 px.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`, `scripts/browser-click-check.mjs`

### D-073
- Date: 20 December 2026
- Area: Isometric alignment
- Context: Buildings, the bus terminal, crosswalks, lot outlines, and the fountain were drawn one half-tile off from their ground tiles.
- Decision: Anchor building roots at the top vertex of their first tile, offset crosswalk, bus terminal, and lot outline geometry by half a tile width, and center the fountain on its own tile.
- Alternatives considered: Recompute every polygon in tile-center coordinates; scale the whole scene.
- Why: Ground sprites use tile bounding boxes, while raised geometry must start at the tile's top vertex to line up with those boxes.
- Evidence: Visual comparison before and after the change; existing projection round-trip tests still pass.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/buildings.ts`, `web/src/isometric/busTerminal.ts`, `web/src/isometric/decorations.ts`, `web/src/isometric/renderer.ts`

### D-074
- Date: 20 December 2026
- Area: Vehicle rendering
- Context: Rotating the flat side-view bus sprite by its travel angle tilted it, lifted its wheels, and pushed it over the crosswalk and sidewalk.
- Decision: Render the bus without arbitrary rotation. Keep its side-view sprite upright, anchor it at the road like the taxi, and flip it horizontally when it travels left.
- Alternatives considered: Rotate the bus to the diagonal lane angle; draw separate diagonal bus frames.
- Why: A flat side-view sprite should stay upright; rotation breaks wheel contact and road alignment.
- Evidence: Browser check of the start area after the change.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`

### D-075
- Date: 20 December 2026
- Area: Sprite alpha edges
- Context: Character, vehicle, tree, and prop PNGs kept white matte fringes at transparent edges, which showed on grass.
- Decision: Defringe transparent and near-transparent edge pixels in the affected PNG assets so alpha edges carry neighboring opaque colors instead of white.
- Alternatives considered: Change texture filtering; add shader defringing; leave the assets untouched.
- Why: Cleaning the asset alpha removes the white fringe at the source and keeps nearest-neighbor rendering crisp.
- Evidence: Asset scan before and after the cleanup.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/public/assets`

### D-076
- Date: 20 December 2026
- Area: Crosswalk rendering
- Context: Crosswalk stripes were drawn perpendicular to the road instead of along it, so they did not follow the road or its isometric angle.
- Decision: Draw each crossing as horizontal stripes in tile coordinates so they project along the road, stacked across the road width and kept inside the kerbs.
- Alternatives considered: Keep vertical stripes; rotate a flat graphic with PIXI after projection.
- Why: Tile-coordinate geometry already follows the isometric projection and keeps the crossing aligned with the road.
- Evidence: Browser screenshots at 1280 px and 320 px.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/renderer.ts`

### D-077
- Date: 20 December 2026
- Area: Fountain rendering
- Context: The fountain read as a flat slab with a dark frame instead of a real fountain.
- Decision: Draw the fountain as concentric basin ellipses, a rim, a water surface, and a small centre piece in isometric screen space.
- Alternatives considered: Replace the graphic with a sprite; keep the old ellipse stack.
- Why: Vector ellipses already follow the isometric projection and avoid sprite alignment issues.
- Evidence: Desktop and phone screenshots at 1280 px and 320 px.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/decorations.ts`

### D-078
- Date: 20 December 2026
- Area: Building facades
- Context: Tall buildings repeated the same window row and ended in a plain door with no roof edge.
- Decision: Vary window counts by floor, add a cornice on each floor, and add a door frame and step.
- Alternatives considered: Redesign all building art; keep one window count.
- Why: Small geometry changes keep the existing isometric projection and improve depth cues.
- Evidence: Desktop and phone screenshots at 1280 px and 320 px.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/buildings.ts`

### D-079
- Date: 20 December 2026
- Area: Camera framing
- Context: The first frame centred on the player, so buildings at the top and bottom of the start view were cut off.
- Decision: Start the camera on the centre of the town square map, then follow the player after the first frame.
- Alternatives considered: Move the spawn tile; zoom out further.
- Why: The map centre gives equal margins on all sides at both desktop and phone sizes.
- Evidence: Desktop and phone screenshots at 1280 px and 320 px.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`

### D-080
- Date: 20 December 2026
- Area: Depth sorting
- Context: Actors and vehicles kept their render order even after their positions changed, so a character could draw over a lamp.
- Decision: Call `depthLayer.sortChildren()` after every actor and vehicle position update.
- Alternatives considered: Sort only when a key changes; assign fixed z bands.
- Why: PIXI sorts by the updated `zIndex` values only when asked.
- Evidence: `npm run check:browser` and local playtest.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/main.ts`

### D-081
- Date: 20 December 2026
- Area: Props and sprites
- Context: Trees, benches, the bus stop, and other props needed the same white-edge and alignment review as the fountain and buildings.
- Decision: Keep props as vector graphics on their own tiles, with defringed sprite assets, and re-check their tiles against roads and sidewalks.
- Alternatives considered: Move props to a separate layer; regenerate all sprite art.
- Why: The current vector props already follow the projection and avoid sprite fringes.
- Evidence: Desktop and phone screenshots at 1280 px and 320 px.
- Status: agent's call, pending owner
- Outcome: Pending.
- Source: `web/src/isometric/decorations.ts`

### D-082
- Date: 20 December 2026
- Area: Town and sprite scale
- Context: The 48 × 48 town had blank borders, overlapping vehicles and repeated character art.
- Decision: Supersede the scene size and visuals in D-065, D-070, D-073, D-075, D-077, D-078, D-079 and D-081. Use a 72 × 72 town, Liwasan Park, six avenues, shoreline and bridge scenery, and six locally bundled PNG sheets. Keep D-069 static scene reuse. Use padded alpha-isolated frames, foot anchors and shared obstacle footprints. Supersede D-080's manual sorting with Pixi's sortable depth layer.
- Why: The larger layout keeps the park open and places shops, scenery and four home lots around walkable routes.
- Evidence: Local tests and the town playtest recorded in `agents/reports/liwasan-1.md`.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, web/src/isometric/atlas.ts and renderer.ts

### D-083
- Date: 20 December 2026
- Area: Vehicle and worker animation
- Context: Uneven spline knots and changing pickup frames could make vehicles reverse or jump in size.
- Decision: Keep D-051 decorative traffic. Supersede D-066, D-071 and D-074 for fleet, route and service details. Place five vehicles per direction on each of six streets. Use longitudinal movement, smooth lateral offsets, clearance limits and a seven-second station dwell. Render all riders, medics, patients and other service roles as independent characters. Use the shared alarm for active place jobs.
- Why: The vehicle's body stays aligned during service. Character poses can be reused across assignments.
- Evidence: Local tests and the town playtest recorded in `agents/reports/liwasan-1.md`.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/traffic.ts, serviceJobs.ts, actors.ts and src/world/npcs.ts

### D-084
- Date: 20 December 2026
- Area: Travel and input
- Context: The drawn scene and pointer used different origins. Long paths ignored new destinations and absent accounts could appear at spawn.
- Decision: Supersede D-067, D-072 and the focus and stopping details of D-068. Use scene-local picking, screen-relative buffered taps, route redirection at the next tile and 625/884 ms steps. Make the keyboard stop finish the current tile. Complete door walks on the server clock. Show connected members only and route around staff.
- Why: Movement uses one time base per accepted segment and a consistent pointer transform. The 3.2 m/s game pace is a playtest choice.
- Evidence: Local tests and the town playtest recorded in `agents/reports/liwasan-1.md`.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/movement.ts, map.ts, world.ts and web/src/main.ts

### D-085
- Date: 20 December 2026
- Area: Park market
- Context: The owner requested edge stalls that sell food or items during a free local test.
- Decision: Provide four free tickets per fresh join, one ticket per item. Keep bag contents in private server memory. Check arrival, stall identity and ticket count and reuse action deduplication. Reconnection retains the bag.
- Why: Test buying at four park stalls without paid services, trading or persistent currency.
- Evidence: Local tests and the town playtest recorded in `agents/reports/liwasan-1.md`.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/protocol.ts, src/server.ts, src/world/world.ts and web/src/main.ts

### D-086
- Date: 20 December 2026
- Area: Kape and playtest isolation
- Context: Screenshots showed a bare café, the exit behind the player and a collision between the browser test and an existing player session.
- Decision: Extend D-082 with a seventh transparent sheet for furniture. Keep the café grid and seat IDs. Display occupied seats and the local drink with the same actor and sprite layers. An explicit doorway click works from the arrival tile. Run automated browser checks in an isolated test world.
- Why: The café keeps its social rules while players can enter, identify a seat and return to the park using visible controls. A test run does not join the active game.
- Evidence: Local tests and the playtest in `agents/reports/liwasan-1.md`.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/cafe.ts, src/world/world.ts and scripts/local-fixture.mjs

### D-087
- Date: 20 December 2026
- Area: Pixel artwork and character bases
- Context: The owner asked to restore pixel art and use reusable male and female bases with varied clothes.
- Decision: Supersede the art choices of D-082 and D-083. Load six city sheets with a fixed pixel grid, limited color steps, binary alpha and nearest sampling. Dress both original walk sheets using a stable identity and a role palette. Use the same eight directions and six frames for NPCs and players.
- Why: Costumes can vary without shifting the character's feet or rebuilding the walk cycle.
- Evidence: Local art, browser checks and wardrobe tests in the build report.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/atlas.ts, dolls.ts, wardrobe.ts and web/public/assets/city/README.md

### D-088
- Date: 20 December 2026
- Area: Town design and interaction
- Context: The owner supplied a new city layout and asked for interactive scenery.
- Decision: Extend D-082, D-084 and D-085 with the market street, fair, civic buildings, station, cross streets, inlet and island. Use the shared v5 layout, twelve stalls and four visit tickets. Provide walk-up actions, ambient greetings, optional camera controls and local discovery effects. Keep server authority for travel, purchases, player looks, seats and housing.
- Why: The same ground plan drives terrain, accessibility and travel. Outdoor interactions work with the existing two-player session.
- Evidence: Map, reachability, purchase and browser checks in the build report.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, web/src/main.ts, web/src/isometric/renderer.ts and interactions.ts

### D-089
- Date: 20 December 2026
- Area: Dispatch and intersections
- Context: The owner wants a visible reason for pickups and emergency responses. Earlier service stops introduced people after a car stopped.
- Decision: Supersede the automatic stops and street count in D-083. Keep D-051 browser-local ambient traffic. Simulate six avenues and two cross streets with synchronized phases, clearance checks and pedestrian yielding. A trip or an encounter between two residents precedes a request. Assign an upstream vehicle and carry the same rider to a second stop. Allow players to observe calls and report an incident before a witness does.
- Why: An occupied or missing vehicle leaves a request waiting. Vehicles can continue ordinary travel without triggering a scripted stop. The terminal has its own approach and departure.
- Evidence: Street encounter, service cycle and junction checks in the build report.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/serviceJobs.ts, traffic.ts, trafficRoutes.ts, cityLayout.ts and actors.ts

### D-090
- Date: 20 December 2026
- Area: Camera and arrival timing
- Context: Zoom changes could move the player out of frame. A phone viewport check exposed a purchase offered between the walk reply and presence while the server was still moving the character.
- Decision: Extend D-084 and D-085. Interpolate the world center, anchor and magnification together. Apply the full walk acknowledgment to the local member. Gate actions by the rendered position and any pending movement and keep the server arrival check.
- Why: Both coordinates and action availability use the same clock as the displayed route.
- Evidence: Camera, market timing and isolated browser checks in the build report.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/main.ts, web/src/motion.ts, web/src/isometric/visits.ts and scripts/browser-click-check.mjs

### D-091
- Date: 20 December 2026
- Area: Shared town simulation
- Context: Independent browser clocks gave two visitors different cars, residents and service calls.
- Decision: Supersede the client-only traffic portions of D-051 and D-089. One in-memory simulation serves the occupied local town. Send the same clock, poses, calls, greetings and passenger state to town members at ten updates per second. Interpolate between snapshots. Keep the existing place boundaries and staff job alarms.
- Why: A second player can join an active street, see the same calls and ride the same bus. The server stops ticking the street when the town empties.
- Evidence: Two real WebSockets compare matching snapshots, board together and verify that updates stop in Kape.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/server.ts, src/world/world.ts, src/world/city/simulation.ts and web/src/isometric/stream.ts

### D-092
- Date: 20 December 2026
- Area: Rail and passenger travel
- Context: The old train faded in and out, and props and roadway supports obscured the line.
- Decision: Supersede the rail layout in D-088 with the v6 map. Use an elevated three-car shuttle between North Gardens, Liwasan Central and South Quay. Reserve off-road supports and show distinct waiting positions on the platform. Extend D-089 with server-validated train, shared bus and individual taxi journeys. Keep emergency vehicles for responders.
- Why: The same station clock drives the complete train, doors, boarding and arrival. A passenger follows the vehicle and leaves at an available destination tile.
- Evidence: Map and journey tests, shared bus playtest and a browser trip from Central to South Quay.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, src/world/city/transit.ts, web/src/isometric/railway.ts and web/src/isometric/interactions.ts

### D-093
- Date: 20 December 2026
- Area: Resident behavior and dispatch
- Context: The eight recurring scenes scheduled requests independently of what people were doing.
- Decision: Replace the scenario schedule in D-089. Track residents across walking, shopping, work, rest, transport and emergency care. Derive trips from destinations and walking costs. Require contact with a shopper carrying a purchase for theft and opposing movement involving a courier for a collision. Dispatch an available vehicle from the correct lane.
- Why: A shopper can get away or catch a ride. A street can stay quiet. Each incident retains the affected resident and accepts one report.
- Evidence: Contact, empty street, seeded demand, boarding, assignment and response tests.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/residents.ts, src/world/city/dispatch.ts and tests/transit.test.ts

### D-094
- Date: 20 December 2026
- Area: Local development
- Context: Multiple previews left players testing different builds.
- Decision: Keep the local browser address at 127.0.0.1 port 5173 with strict port selection and the world at port 8080. Run Vite and supervise the compiled server from one command. Restart the server only after successful source compilation.
- Why: Browser updates can use the same bookmark. Restarting the local server clears its in-memory state.
- Evidence: Listener checks after closing the previous previews.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: scripts/dev.mjs and vite.config.ts

### D-095
- Date: 20 December 2026
- Area: Rail access and fares
- Context: The owner asked for an actual station, credit counter and fare gate.
- Decision: Supersede direct outdoor train bookings in D-092. Give each station a walkable interior, counter, turnstiles and exit. Skycards start empty and accept free loads of five credits when below five. A gate trip costs one credit. Refund a cancelled wait. Carry boarded players to the destination hall. Use the same load and fare amounts for commuters.
- Why: A shared hall and private server balance give both players a usable trip without external payments. The local server resets balances on restart.
- Evidence: Fare, cancellation, boarding, arrival, reconnect and browser checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/station.ts, src/world/world.ts, web/src/isometric/concourse.ts and railway.ts

### D-096
- Date: 20 December 2026
- Area: Region and rendering
- Context: A larger connected town needs bounded rendering work around a moving camera.
- Decision: Supersede the map size and version in D-088 and D-092. Keep the original neighborhood and home lots in the northwest of a v7 region measuring 288 by 288 tiles. Lay out fifteen additional named districts. Index scenery in eight-tile blocks and construct the view plus a margin ahead of movement. Dispose of distant block sprites.
- Why: The collision grid stays complete for long paths while the renderer limits tile and scenery objects to nearby blocks.
- Evidence: District connectivity, block coverage and viewport checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, web/src/isometric/streaming.ts and renderer.ts

### D-097
- Date: 20 December 2026
- Area: Vehicle service and homes
- Context: The old roads ran off the shore. Vehicles crossed map edges and residents lacked identifiable apartments.
- Decision: Extend D-089, D-091 and D-093. Give each route land depots, turnarounds, wider lanes and crossing clearance. Add an operating taxi rank and bus bay. Keep vehicle IDs through depot stops and give each mobile resident a unit at a real apartment entrance.
- Why: Residents and vehicles can make repeat trips from identifiable places. Players can find an apartment and see where road services go.
- Evidence: Return, clearance, rank, trip and resident-home checks. A seven-minute traffic run observed all 340 vehicles entering a depot without a junction conflict. See agents/reports/skycard-region.md.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/traffic.ts, dispatch.ts, residents.ts and web/src/isometric/depots.ts

### D-098
- Date: 20 December 2026
- Area: Connected region and attractions
- Context: The owner wanted more land, a busier town and dedicated visitor areas.
- Decision: Extend D-096 to a 360 × 360 v8 map with 25 districts. Keep eight-tile streaming blocks. Put the fair and six zoo habitats beside Orchard End station. Assign 308 residents to local addresses and visits.
- Why: The attractions are walkable from a single shared station. Moving the wheel into a fair gives it an entrance, paths, nearby activities and visitors.
- Evidence: Reachability checks for all district squares and entrances, walkable viewing tiles, wheel location and browser visits.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, src/world/city/residents.ts and web/src/isometric/wildlife.ts

### D-099
- Date: 20 December 2026
- Area: Regional Skyline rail
- Context: The three original stops left most districts off the rail network.
- Decision: Extend D-095 with a continuous double-track route through all districts. Use 27 halls and thirteen three-car trains. Keep the single-credit fare, cancellations and free card loading. The local route takes 16 seconds per hop including the station dwell.
- Why: A timed through service lets the two players travel together and follow the same train around bends. The winding line prioritizes coverage and avoids transfers at the cost of long end-to-end rides.
- Evidence: All ordered station pairs, curve continuity, platforms, a shared train crossing districts and arrival in a hall.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/railPath.ts, src/world/city/transit.ts and web/src/isometric/railway.ts

### D-100
- Date: 20 December 2026
- Area: Street navigation
- Context: The previous fleet could only reverse through depots on the same street.
- Decision: Extend D-097. Reserve intersections for the duration of a turn. Choose a connecting boulevard and approach the destination from the correct side. Retain local drivers and add through services from Liwasan Park.
- Why: Drivers need a safe exit lane before turning. Position and heading in the shared frame let a rider follow their driver across street changes.
- Evidence: Bus and taxi curb arrivals, turn continuity, signal, queue and multiplayer checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/navigation.ts, traffic.ts, dispatch.ts and tests/connected.test.ts

### D-101
- Date: 20 December 2026
- Area: Daylight and seasons
- Context: The owner requested a shared changing environment and seasonal weather.
- Decision: Use the D-090 to D-093 shared city simulation clock. Set a four-minute game day, one day per season, with daylight transitions, night lighting and six forecast intervals per day. Respect reduced motion.
- Why: Both players see the same conditions. A shorter calendar makes it possible to observe every season during one local test without an external service.
- Evidence: Clock, daylight, weather, season and annual repetition checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/climate.ts and web/src/isometric/atmosphere.ts

### D-102
- Date: 21 December 2026
- Area: Calendar and ground conditions
- Context: The owner specified the month boundaries, slower days and physical effects from precipitation.
- Decision: Supersede the timing and forecasts in D-101. A representative day per month lasts 24 active minutes and the year lasts 288 minutes. December through February is winter, March through May spring, June through August summer and September through November autumn. A deterministic temperature and precipitation schedule drives a simple water balance, snow retention, melting, evaporation, drainage and grip.
- Why: The clock stays common to the two clients. Road conditions can change continuously without a weather service.
- Evidence: Calendar transitions, annual continuity, snow and runoff tests, wet braking and seasonal browser samples.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/climate.ts, traffic.ts, simulation.ts and tests/weather-parking.test.ts

### D-103
- Date: 21 December 2026
- Area: Seasonal pixel art and lighting
- Context: The owner requested clothing, snow, wet roads and night lighting.
- Decision: Extend D-098 and D-102. Fit coats to the existing walk cycles. Cache precipitation masks and puddles with streamed scenery, project wheel spray and use glass and roof masks on the existing pixel grids. Add running lights and cabin lighting to vehicles.
- Why: People keep their faces and movement directions. A town visit can show accumulated snow or water even after precipitation ends.
- Evidence: Browser walk and weather samples, visual checks and reduced motion paths.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/actors.ts, dolls.ts, motorArt.ts, renderer.ts and railway.ts

### D-104
- Date: 21 December 2026
- Area: Drivers, parking and hospital bays
- Context: The owner asked for private vehicles, home parking and ambulances on call.
- Decision: Supersede the roaming ambulance behavior and fleet counts in D-097, D-098 and D-100. Keep four crews inside two general hospitals between calls. Tie each private car to a driver, a shared underground entrance or house garage and a workplace. Reserve space when crossing an opposing lane. Open a finished player home's shutter when its owner approaches.
- Why: A parked car can return to the same address after a trip. Dispatch needs available crews and a real receiving bay. A near-side garage entry should not wait on the opposite lane.
- Evidence: Individual owner and round trip checks, emergency admission from two avenues, crossings, transit and local multiplayer checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/parking.ts, dispatch.ts, navigation.ts, traffic.ts, web/src/isometric/garages.ts and lots.ts

### D-105
- Date: 21 December 2026
- Area: Vehicle ownership and driving
- Context: The owner asked for player-owned cars that can join the city traffic.
- Decision: Extend D-104 with one free registration per local player, eight body styles and five paint choices per style. Store the model and parking location in the ignored local data folder. Use lane assistance with route selection, speed, temporary braking and legal turn requests. Keep all movement and ownership checks on the host.
- Alternatives considered: Free steering across the grid or a passenger-only trip.
- Why: A driver can change direction and pace while both clients see the same lane, queue and signal behavior.
- Evidence: The garage browser test and two-socket drive exercise registration, steering controls, shared vehicles and leaving the car parked.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/playerCars.ts, src/registrationFile.ts, web/src/isometric/motoring.ts and tests/playerCars.test.ts

### D-106
- Date: 21 December 2026
- Area: Walkable underground parking
- Context: The owner asked to park and continue on foot to an apartment or hotel.
- Decision: Extend D-104 with a shared B1 at each eligible entrance. Create the six-space walking map on first use. Reserve a destination bay, allow another free space on arrival, and auto-park after 45 seconds or a disconnect. Link the lift to the building door and the other exit to the pavement.
- Alternatives considered: A single car park for all buildings or an instant transfer from the road.
- Why: Players can meet on the same deck, use different bays and leave a vehicle at a known address.
- Evidence: Walkability checks for every public garage, a two-owner occupancy test and the browser parking trip.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/decks.ts, src/world/world.ts and web/src/isometric/deckArt.ts

### D-107
- Date: 21 December 2026
- Area: Garage ramps and queue clearance
- Context: The owner saw abrupt parking departures and stationary vehicles and pedestrians.
- Decision: Refine D-104 with recessed shutters, curved ramp movement, longer parking stays, and a check for a clear approach before reserving opposing traffic. Account for zebra stripes when checking the exit from a junction. Spread idle drivers across suitable addresses using current and incoming traffic.
- Alternatives considered: Resetting stopped vehicles or removing commuters.
- Why: The driver behind a queue could block the very lane that needed to empty. A waiting driver also stayed visible indefinitely after walking to a garage.
- Evidence: The blocked hotel approach regression in tests/playerCars.test.ts and a timed city simulation using seed 2026.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/traffic.ts, navigation.ts, parking.ts and web/src/isometric/garages.ts

### D-108
- Date: 21 December 2026
- Area: Connected interiors and elevators
- Context: The owner wants to walk from a parked car through a lobby or directly to a residential floor and enter a room.
- Decision: Supersede the direct building-door lift exit in D-106. Give every apartment building and hotel a lobby and shared corridors. Connect the existing B1 where available and keep its separate sidewalk exit. Use five apartment floors or seven hotel floors with four rooms each. Create interior maps on first use.
- Alternatives considered: Transferring from a parking bay directly into a room.
- Why: Floor choice, walking and numbered doors make the building navigable and let players meet in shared spaces. Furniture and collisions use the same layout.
- Evidence: Browser hotel and apartment visits and interior path checks in tests/residences.test.ts.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/properties.ts, src/world/world.ts, web/src/isometric/interiorControls.ts and suiteArt.ts

### D-109
- Date: 21 December 2026
- Area: Local room keys and privacy
- Context: Players need their own rooms and continued access after leaving the building.
- Decision: Let each local profile hold one apartment key and one hotel key free of charge. Pick a vacant unit at the appropriate desk and explicitly return the key there to release it. Save keys in the local host data folder. Validate building, floor, door, proximity and key on the server. Limit room presence to the occupant.
- Alternatives considered: Automatic assignment on arrival or a key that expires on disconnect.
- Why: A player can select a floor and return to the same room without a booking fee. Separate scopes keep lobby and corridor activity out of private rooms.
- Evidence: Two local clients checked in together, shared a hallway and tried different keys. Tests cover lost storage writes, restoration and invalid floor requests.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/residences.ts, src/registrationFile.ts, scripts/playtest-local.mjs and tests/residences.test.ts

### D-110
- Date: 21 December 2026
- Area: Streetlights, illuminated buildings and transport
- Context: The owner reported dark facades, train windows, vehicles and streets at night.
- Decision: Refine D-102 and D-103. Apply ambient color to surfaces and keep light sources separate. Stream curb lights with nearby blocks, fade them with twilight and add wet pavement reflections. Vary window patterns by location and hour. Light shops, homes, markets, station entrances, train cabins, vehicles and the fountain.
- Alternatives considered: Raising brightness uniformly across the whole night scene.
- Why: The previous scene-wide tint also dimmed light sources. Local pools of light keep the roads, people and individual destinations distinguishable.
- Evidence: Dry and rainy evening browser captures, twilight checks and curb placement checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/climate.ts, streetLamps.ts, web/src/isometric/nightFX.ts, renderer.ts, actors.ts, railway.ts and motorArt.ts

### D-111
- Date: 21 December 2026
- Area: Resident homes
- Context: Residents stopped at the front door and the windows followed a decorative schedule.
- Decision: Extend D-104 and D-108 through D-110. Assign vacant apartments after restoring player keys. Reserve two adjacent doors per building for the local pair. Give drivers spaces at home, a shared lift and a route through their floor. Walkers enter by the lobby. Send room light bits for awake NPCs at home.
- Alternatives considered: Repeating a lobby scene without linking it to the street.
- Why: A resident has the same identity in the car, B1 and corridor. A player's indoor activity remains private.
- Evidence: tests/livingCity.test.ts covers work, parking, hallway entry, room lights and sleep.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/households.ts, residences.ts, playerCars.ts and web/src/isometric/atlas.ts

### D-112
- Date: 21 December 2026
- Area: On-demand road transport
- Context: The owner wants drivers to collect people at their present location.
- Decision: Supersede fixed player road pickups in D-092. Use the host position and a destination to choose a safe curb, reserve a vehicle, wait for approach and drive to a second curb. Allow a shared bus. Keep NPC services and D-095 rail gates.
- Alternatives considered: Requiring the rider to find a stand or allowing a vehicle to enter the plaza.
- Why: A short automatic approach keeps vehicles on roads. A directed turn search covers the districts and keeps stopping points away from crossings.
- Evidence: Simulated taxi and bus journeys and local browser pickup checks.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/ridePlanner.ts, dispatch.ts, simulation.ts and src/world/world.ts

### D-113
- Date: 21 December 2026
- Area: City map, phone and player interface
- Context: The owner wants to remove the prototype movement menu and follow a driver from a phone.
- Decision: Replace the route dropdown with direct world interaction, a city map and a phone. Use the same streets, rail and buildings as the world. Label all 25 districts, accept pins and searchable places, and track the assigned vehicle through the host frames.
- Alternatives considered: Keeping separate destination lists and a debug ride panel.
- Why: Players can revisit their phone mid-trip without changing their route. The overview fits the city without rendering every district.
- Evidence: Desktop and mobile-sized browser captures and interaction tests.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/phone.ts, cityMap.ts, web/src/hud.css and scripts/browser-click-check.mjs

### D-114
- Date: 21 December 2026
- Area: Pixel characters and city lighting
- Context: The owner wants legible faces and clothing at close zoom, less blue light and a richer isometric scene.
- Decision: Keep PixiJS, projection, controls and scale. Draw two common character bases with directional walking strips, layered outfits and weather gear. Use a finer pixel grid for the buildings, warm window masks, cast shadows and projected light with a soft falloff.
- Alternatives considered: Moving the game to another engine or baking lighting into every sheet.
- Why: The same art follows a person across rooms and streets. A separate light layer can follow the clock and the resident.
- Evidence: Isolated Chromium samples of the plaza at night, rainy streets and close zoom.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/dolls.ts, atlas.ts, nightFX.ts, motorArt.ts and src/world/city/climate.ts

### D-115
- Date: 21 December 2026
- Area: Turns, garages and transit boarding
- Context: Vehicle art pivoted during turns, depot bays looked closed and doors changed state in a single frame.
- Decision: Preserve round-the-clock service. Show open transit bays. Approach arcs at a speed limited by radius and grip. Project the body, wheels and lights from a common heading. Animate train, bus, taxi and emergency vehicle doors from elapsed dwell time.
- Alternatives considered: Rotating a flat sprite on screen or triggering a boarding animation on each client independently.
- Why: A steering angle in street coordinates keeps the vehicle upright. A shared clock lets late joiners see the same opening.
- Evidence: All eight turns per vehicle kind, dwell edges and stream interpolation in tests/cityDetails.test.ts.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/navigation.ts, traffic.ts, transit.ts, web/src/isometric/actors.ts, depots.ts, stream.ts and railway.ts

### D-116
- Date: 21 December 2026
- Area: Pearl Beach, map and performance
- Context: The owner wants a long beach for sightseeing and smoother exploration.
- Decision: Add 16 rows of walkable shoreline across the five southern districts beyond the road ends. Use the existing walking and market systems. Overlay surf on a scrolling ocean and distinguish the coast from the streets on the phone. Allocate nearby vehicle and traffic light art on demand. Reuse numeric search buffers with per-query occupancy checks.
- Alternatives considered: Replacing the last avenue or stretching the street grid into the new strip.
- Why: The promenade connects the waterfront while keeping the street and rail networks intact. The viewport determines which graphics to create.
- Evidence: Reachability and ride planning tests, a 25-route timing sample, and isolated screenshots of the beach and map.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, src/world/map.ts, web/src/isometric/coast.ts, renderer.ts, phone.ts and cityMap.ts

### D-117
- Date: 21 December 2026
- Area: Two-player performance, character faces and building lighting
- Context: The owner reported stutter, eyes disappearing in angled poses and flickering lights at the clinic and other buildings.
- Decision: Record both clients after Pixi renders with a shared, full city. Compare walking, zoom and an occupied bus by day and in night rain. Use separate render groups for static scenery, allocate precipitation by visible block, reuse rain and ripple textures, and keep visible actor batches stable. Paint the open eyes after the ear and hood. Use denser structure textures and stable connected glass panes with exclusions for painted features.
- Alternatives considered: Timing only JavaScript updates, removing citizens or illuminating all blue and saturated pixels.
- Why: Real frame intervals reveal stalls that a draw function timer misses. A shared glass mask keeps lighting aligned while room occupancy still controls apartment lights.
- Evidence: scripts/two-player-fps.mjs, the facing checks in scripts/browser-click-check.mjs and tests/visuals.test.ts.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/actors.ts, dolls.ts, renderer.ts, atlas.ts, facades.ts, atmosphere.ts and scripts/fps-setup.mjs

### D-118
- Date: 21 December 2026
- Area: Platform access and continuous rail operation
- Context: Platforms were disconnected from the station interior and trains reversed at visible ends.
- Decision: Supersede the shuttle and corridor layout in D-092 and D-099 with two continuous tracks serving 32 stations. Add the eastern corridor, northern return link and nine trains in each direction. Charge the existing single fare. Use host-timed lift and platform walks at both ends of a ride, with numbers corresponding to the departure side.
- Alternatives considered: Extending the two terminal platforms or changing trains at the end of each corridor.
- Why: The return track keeps the full train on the line across the seam. Host access times apply to commuters and both players even if a train is already boarding.
- Evidence: All station pairs, full loops, shared bookings, lift timing, refund boundaries and late ticks in tests/connected.test.ts and tests/transit.test.ts.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, src/world/city/railPath.ts, transit.ts, simulation.ts and web/src/isometric/railway.ts

### D-119
- Date: 21 December 2026
- Area: Road depot entrances
- Context: Drivers appeared to overlap the depot before disappearing.
- Decision: Continue the approach until the bus tail clears the bay. Project the opening onto the vehicle layer and keep the far wall in front of traffic entering from behind. Reduce light spill as headlights enter the bay. Keep parked sidewalk pedestrians outside the road crossing check, while retaining the next step of a player entering a crossing.
- Alternatives considered: Removing vehicles at the threshold or fading the whole sprite across the facade.
- Why: The same opening works in both directions on both street axes, including when the vehicle leaves the depot.
- Evidence: Depot travel and spacing checks in tests/core.test.ts and the sidewalk and portal geometry checks in tests/visuals.test.ts.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/traffic.ts and web/src/isometric/portals.ts, depots.ts and actors.ts

### D-120
- Date: 21 December 2026
- Area: Frame pacing on two clients
- Context: The owner asked for 60 FPS with full graphics and population, especially on rainy nights.
- Decision: Keep camera motion in a render group, batch road and rail geometry, use shared shadow and pose textures, prefetch nearby blocks incrementally and keep a bounded cache through zoom reversals. Stage a scheduled test bus at the curb. Use real boarding, traffic and vehicle motion during the ride. Verify both clients move. Keep CPU and WebGL profiling opt-in.
- Alternatives considered: Reducing render resolution, removing vehicles, lowering the number of residents or estimating FPS from CPU time.
- Why: Stable rendering costs less when the scene reuses geometry and only uploads new sprite rows. Completed frame intervals expose stalls that isolated timers miss.
- Evidence: Two-player measurements in docs/city-visual-spec.md, tests/region.test.ts, tests/visuals.test.ts and the browser facing check.
- Status: agent's call, pending owner
- Outcome: Walking and driving improved in the recorded rain sample. Zoom stalls and the stable 60 FPS target remain open.
- Source: web/src/isometric, web/src/main.ts, scripts/two-player-fps.mjs and scripts/fps-setup.mjs

### D-121
- Date: 21 December 2026
- Area: Station access and rail alignment
- Context: Lifts looked detached from the hall. Raised tracks overlapped roofs and passed close to the animal exhibits.
- Decision: Enclose both lifts in a common station shell, reveal passengers at the numbered platform exits and retain paid access timing. Reserve the horizontal return corridor, relocate the zoo across the boulevard and serve it from the eastbound curb. Add a selectable station map and start phone bookings on the city map.
- Alternatives considered: Raising the track over buildings or making the shafts transparent.
- Why: The passenger route starts inside. A clear corridor protects the layout when new buildings are added.
- Evidence: tests/connected.test.ts samples the entire line, ride routes and gates.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/townSquareLayout.ts, src/world/city/transit.ts and web/src/isometric/railway.ts

### D-122
- Date: 21 December 2026
- Area: Looking and listening
- Context: The owner requested dragging away from the player, recentering and spatial sound.
- Decision: Pan on a seven-pixel drag without submitting a walk. Recenter by button, Home, Escape or movement keys. Offer opt-in synthesized traffic and rail sound, panned and attenuated from the viewport with a cooldown on horns.
- Alternatives considered: A permanently locked camera or loading third-party samples.
- Why: The user can explore silently or listen from their chosen view with no asset fees.
- Evidence: web/src/isometric/survey.ts and citySounds.ts.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/main.ts, web/src/isometric/survey.ts and citySounds.ts

### D-123
- Date: 21 December 2026
- Area: Calendar and travel
- Context: Players need matching seasons and a way to make a trip beyond Liwasan.
- Decision: The local host on port 8080 supplies a shared UTC date for the month and season. Keep the existing faster day and night cycle, weather forecasts and deterministic test clock. The server owns passenger departures, arrival times, registered craft and flight tickets. Check gates, destinations and free landing tiles before moving members.
- Alternatives considered: Using each device clock, changing daylight to wall time or letting clients transfer themselves between maps.
- Why: The date stays consistent on both shores. The test fixture can still reproduce rainy nights in winter.
- Evidence: tests/archipelago.test.ts checks shared dates, midnight, landing points, trip timing and ticket use.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/archipelago.ts, src/world/world.ts, src/world/city/climate.ts and src/server.ts

### D-124
- Date: 21 December 2026
- Area: Roads, metro and districts
- Context: The owner requested an island beyond each transit exit with undeveloped land surrounding a dense commercial district.
- Decision: Give each direction a separate place with a shared street plan. Use a six-lane boulevard grid with median lights, reserved bus lanes, cycle lanes, pedestrian crossings and an elevated footbridge. Sample the metro, street traffic, pedestrians and delivery tours from the shared simulation clock. Extend through vehicles across the channel while preserving their identities and local service depots.
- Alternatives considered: Extending the whole original map in one scene or running four independent world hosts.
- Why: Reusing geometry and drawing nearby actors limits extra work for players on the original shore. A common clock keeps deterministic routes in step.
- Evidence: tests/archipelago.test.ts checks traffic phases, metro timetables, company bays, through traffic, precincts and clinics.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/archipelago.ts, islandSchedule.ts, islandLinks.ts, src/world/townSquareLayout.ts and web/src/isometric/metropolis.ts

### D-125
- Date: 21 December 2026
- Area: Maps, boarding and crossings
- Context: Place names alone were hard to navigate. The owner requested underwater travel, ferries, private craft and views from aircraft.
- Decision: Use map pins and keyboard-selectable destinations. Offer a walk or a ride to the boarding gate. Require an airport ticket for airline flights and a free host-session registration for private craft. Animate a timed passage over the game and suspend the covered world view. Give passenger crews shared identities at both terminals.
- Alternatives considered: Instant movement, a second continuous world simulation at sea or paid assets.
- Why: This makes the trip and its destination testable locally while keeping the voyage clock independent of rendering speed.
- Evidence: scripts/browser-click-check.mjs has rail, island round-trip and airport routes. tests/archipelago.test.ts exercises passenger and ownership rules.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: web/src/isometric/islandRoutes.ts, journeyView.ts, vessels.ts, railPicker.ts and src/world/city/islandLinks.ts

### D-126
- Date: 21 December 2026
- Area: Resident parking and performance checks
- Context: The revised land clearances removed apartment driveways. A preliminary run counted 576 vehicles instead of the original 628. A stalled benchmark did not report whether the isolated world had exited.
- Decision: Keep at least 256 commuter households with private cars. Allocate the displaced households across existing apartment garages with valid routes. Reserve at most three of six bays for residents and one car per private driveway. Forward local test server errors and fail the performance check if the server exits unexpectedly.
- Alternatives considered: Accepting fewer commuters or adding extra cars to private driveways.
- Why: The owner explicitly requested performance work at full population. Lost driveways should not remove their residents or cars from the simulation.
- Evidence: tests/archipelago.test.ts counts the fleet, drivers and reserved spaces at each address.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/parking.ts, scripts/local-fixture.mjs and scripts/two-player-fps.mjs

### D-127
- Date: 21 December 2026
- Area: Shared bus boarding
- Context: The first two-player runs on the expanded map exposed a missed boarding when two scheduled requests reached the host on different ticks.
- Decision: Accept scheduled passengers while the bus is still at the curb in its boarding phase. Leave the last second for door closure. Keep on-demand pickup rules separate. In the isolated benchmark only, stage the bus until both browsers have submitted a request. Use the usual boarding and movement code from that point. Allow optional local bundling with two distinct fixture members. A separate ride-only mode initializes both bookings and runs 7.3 seconds of simulation before testing for movement.
- Alternatives considered: Requiring both players to send in the same tick or placing both players directly inside the bus.
- Why: Real requests arrive at different times. A passenger who reaches an open bus should be able to ride it.
- Evidence: tests/archipelago.test.ts exercises the second passenger and the door cutoff. scripts/two-player-fps.mjs rejects different bus IDs, hidden windows and stationary samples. The full socket playtest passed. The final graphics checks timed out waiting for bus motion.
- Status: agent's call, pending owner
- Outcome: Pending owner review.
- Source: src/world/city/simulation.ts, scripts/fps-setup.mjs and scripts/two-player-fps.mjs

### D-128
- Date: 21 December 2026
- Area: Traffic clock and frame pacing
- Context: With callbacks three seconds apart the previous server advanced the lights by three seconds and the cars by only 300 ms. The queued park bus failed to cross. Browser profiling also showed frequent geometry repacking and garbage collection.
- Decision: Process elapsed time in bounded batches, carrying unprocessed time into later callbacks. Advance signals, doors and vehicles together. Order each lane from the front, interpolate nearby and tracked actors and retain the same geometry during rain splashes. Keep the full population and display resolution.
- Alternatives considered: Shortening red lights, teleporting a stalled bus or removing residents.
- Why: Drivers see the preceding car move before updating their own safe distance. Late callbacks preserve street time up to a 30 second sleep limit.
- Evidence: tests/clockTraffic.test.ts and the two-client rainy-night measurement in docs/city-visual-spec.md.
- Status: agent's call, pending owner
- Outcome: Both passengers moved on the same bus in the browser run. Frame stalls and the 60 FPS target remain open.
- Source: src/world/city/streetClock.ts, traffic.ts, simulation.ts, src/server.ts and web/src/isometric

### D-129
- Date: 21 December 2026
- Area: Island journey rendering
- Context: Trips previously replaced the isometric world with a separate canvas and instantly switched between island locations.
- Decision: Keep the isometric projection through pickup, loading, road travel, the glass passage, arrival and alighting. Use the same vehicle for shore ramps and the submerged passage.
- Alternatives considered: A standalone screen, instant map transfer, and spawning a second decorative vehicle after travel.
- Why: Passengers should follow a real vehicle along one continuous route.
- Evidence: tests/journeys.test.ts and scripts/browser-click-check.mjs --islands --flight.
- Status: agent's call, pending owner
- Outcome: The local route, offshore passage, return and airliner arrival passed in Chromium.
- Source: src/world/city/voyage.ts, archipelago.ts, web/src/isometric/journeyView.ts and web/src/main.ts

### D-130
- Date: 21 December 2026
- Area: Connected island transport
- Context: Railway and road districts contained terminal ends, the airport occupied the city centre and freight vans did not serve matching distant suppliers.
- Decision: Run roads and the metro as closed loops. Place a standalone northern airfield with a runway, taxiways, eleven gates and scheduled aircraft. Let registered player cars and branded freight vans travel between the islands.
- Alternatives considered: Extending dead ends, adding buildings around the central airstrip, or showing unrelated freight scenery.
- Why: Ring infrastructure connects districts and moves routine transport through the network.
- Evidence: tests/journeys.test.ts covers loop direction, airliner stages, supplier stops and player-car model retention. The airport Chromium route taxis to the runway and returns by air.
- Status: agent's call, pending owner
- Outcome: Four timed airline routes and shared freight manifests are available locally.
- Source: src/world/city/outerLoop.ts, airService.ts, exchange.ts, playerCars.ts, web/src/isometric/aerodrome.ts and links.ts

### D-131
- Date: 21 December 2026
- Area: Vehicle lights and airport camera limits
- Context: Vehicle beam graphics were enabled in daylight. The camera drag clamp cut off the northern airport.
- Decision: Enable active vehicle headlamps only when the shared world clock marks night. Extend the Liwasan camera drag area beyond the northern shoreline.
- Alternatives considered: Turning lights on whenever the road is wet or placing the airport beyond the map boundary.
- Why: Rain alone does not require daytime headlamps. The runway should be reachable by ordinary camera dragging.
- Evidence: Night and rain two-player rendering and scripts/browser-click-check.mjs --airport-view.
- Status: agent's call, pending owner
- Outcome: Chromium dragged north and zoomed out to show the full standalone terminal, apron and both ends of its runway.
- Source: web/src/isometric/actors.ts, survey.ts and web/src/main.ts

### D-132
- Date: 21 December 2026
- Area: Full-population frame pacing
- Context: The two-client rainy-night benchmark showed 19 to 25 FPS and stalls during a bus ride. The world retains hundreds of residents and 628 vehicles.
- Decision: Reuse window masks, avoid rebuilding rain spray and sort moving actors in bounded depth steps. Keep the full population and texture resolution.
- Alternatives considered: Hiding rain, removing residents or vehicles, reducing display resolution, or treating the bus-only sample as a full pass.
- Why: Avoid expensive render rebuilds during tiny position changes while preserving the populated city.
- Evidence: node scripts/two-player-fps.mjs --rain measured 37.1 and 41.1 FPS walking, 44.4 and 50.1 zooming and 59.1 and 59.4 aboard one moving bus. All 628 vehicles and 329 actor poses were present.
- Status: agent's call, pending owner
- Outcome: Bus travel is close to 60 FPS. Walking and zooming still miss 60 FPS. Stable 60 FPS is not established.
- Source: web/src/isometric/actors.ts, renderer.ts, atlas.ts, scripts/two-player-fps.mjs and docs/city-visual-spec.md

### D-133
- Date: 21 December 2026
- Area: Performance retest and airport camera verification
- Context: A later two-client rainy-night retest reported low frame rates and a bus movement timeout. The airport received a raised access causeway after the previous full-pan screenshot.
- Decision: Keep the 60 FPS target open until a two-client run records consistent simulation and render progress. Do not count a bus sample if the bus does not move during its deadline. Recheck the whole runway and terminal with the causeway in place.
- Alternatives considered: Treating a booked rider as a completed ride, accepting one strong sample as a stable result, or shrinking the population.
- Why: Passenger attachment, vehicle motion, and on-screen cadence are separate measurements.
- Evidence: The latest isolated Chromium ride check boarded both players on `plaza-avenue--1-0` but timed out after 90 seconds without a tile of bus motion. The clock advanced 3,600 ms during that wait. A direct `City` replay of the staged fixture moved the bus 7.8 tiles in five simulated seconds; this does not validate live two-client cadence. Chromium's refreshed full-pan screenshot shows the standalone airport, causeway, apron, and both runway ends.
- Status: agent's call, pending owner
- Outcome: Airport pan verified. Stable 60 FPS and live bus cadence remain unverified on this host.
- Source: scripts/two-player-fps.mjs, src/world/city/simulation.ts, scripts/browser-click-check.mjs and web/src/isometric/survey.ts

### D-134
- Date: 22 December 2026
- Area: Island traffic scale, signals and passenger drop-off
- Context: Linked-island taxis and buses used smaller sprite widths and higher cruise speeds than the city fleet. Their scripted drive-throughs skipped signal phases, a signal hold could snap to the route start, and the player's trip record ended before the service vehicle continued after drop-off. The survey cursor stayed in the grab state after release.
- Decision: Derive road vehicle display width and cruise speed from city profiles. Use a shared signal timeline for cross-island passenger journeys and linked fleet routes. Transfer passengers at the curb, keep the synchronized service trip through a vehicle departure leg, and clear the grab cursor on pointer release.
- Alternatives considered: Increasing each island sprite separately, leaving the higher scripted speeds, teleporting to the destination, or retaining a non-moving vehicle beside the passenger.
- Why: One vehicle class should keep its scale and pace across maps. Signal waits and drop-off should stay tied to the shared world clock.
- Evidence: `npm test` passed all 157 tests. `tests/journeys.test.ts` checks profile-based sizes, signal holds, smooth resume and vehicle departure after transfer. `tests/archipelago.test.ts` verifies two-player arrival and movement during the vehicle-only tail. `scripts/browser-click-check.mjs --airport-view` passed with an idle-cursor assertion.
- Status: agent's call, pending owner
- Outcome: Verified in local build and test fixtures. No deployment.
- Source: src/world/city/roadMotion.ts, voyage.ts, exchange.ts, archipelago.ts, world.ts, vehicleScale.ts, web/src/isometric/links.ts, journeyView.ts, survey.ts and islandRoutes.ts

### D-135
- Date: 22 December 2026
- Area: Shared street traffic and supplier bays
- Context: D-134 aligned speed and signals, but a scheduled road pose could still pass through a queue, a person or another arriving vehicle.
- Decision: Supersede the road timetable portion of D-134 for live play. The host admits each vehicle into a lane and advances the local and regional drivers together with stepTraffic. Each client interpolates by vehicle identity. A ride transfers its passenger after the actual drop-off and final walk. A supplier reserves one receiving bay, yields to pedestrians, holds the affected lanes while maneuvering and vacates them while unloading.
- Alternatives considered: Adjusting departure offsets, replaying a precomputed drive on each client or hiding vehicles when they overlap.
- Why: Queues depend on other drivers, current pedestrians, grip and turns. Opposing trucks arriving at a single bay can otherwise prevent each other from reversing out.
- Evidence: tests/journeys.test.ts exercises simultaneous tunnel arrivals on all four shores. tests/roadNetwork.test.ts covers a local blocker, pedestrian clearance, lane release, competing deliveries and frame interpolation. tests/archipelago.test.ts drives two live passenger trips with the world clock.
- Status: agent's call, pending owner
- Outcome: All 163 tests passed, including the simulated two-player bus crossing and return taxi. This was a local host replay. Browser frame rate was not measured. The underwater portion uses elapsed travel time. Surface arrival depends on the receiving lane.
- Source: src/world/city/roadFleet.ts, roadNetwork.ts, islandRoads.ts, freight.ts, traffic.ts, simulation.ts, src/world/world.ts, src/server.ts, web/src/isometric/stream.ts and links.ts

### D-136
- Date: 22 December 2026
- Area: Crossing continuity, street depth and live traffic checks
- Context: D-135 shares the traffic simulation on land. The passage still had separate moving scenery, and street layers could put pedestrians, illumination or a shop in front of closer objects. The browser round trip showed long pickup queues. A vehicle body check caught contacts beyond the reach of the straight lane test.
- Decision: Use a continuous distance along a submerged route with graded ends. Draw both shores, vehicle, glass and sea in the same isometric projection as the street. Order street sprites by their ground positions and separate raised decks. Use the directed pickup search on island avenues. Reserve space across loading streets, give turning trucks room to clear adjacent lanes and distribute receiving streets across city blocks.
- Alternatives considered: A separate underwater cutscene, changing the camera scale, fading foreground buildings, lowering traffic density or checking only one lane at a time.
- Why: A map change must preserve movement. A queue or a nearby crossing can affect the swept path of a long truck even when the next lane looks clear.
- Evidence: tests/tunnel.test.ts, tests/avenueQueue.test.ts, tests/roadNetwork.test.ts and two isolated Chromium clients using scripts/two-player-fps.mjs --rain --islands --bundle --sampled.
- Status: agent's call, pending owner
- Outcome: Both players completed the bus trip to Westhaven and returned in separate taxis. Across 1,344 street samples there were no estimated vehicle contacts. The two windows averaged 59.6 FPS during the rainy crossing. The plaza and the return still had frames over 400 ms. The later loading-street and idle routing changes were checked with a separate 930-second host replay. Idle drivers account for queued traffic and other planned turns. All 16 regional suppliers delivered and nine long waits were still open. Long queues remain. No deployment.
- Source: src/world/city/tunnel.ts, traffic.ts, roadNetwork.ts, ridePlanner.ts, freight.ts, archipelago.ts, web/src/isometric/stream.ts, glassRoad.ts, marine.ts, projection.ts, metropolis.ts, scripts/island-playtest.mjs and traffic-observer.mjs

### D-137
- Date: 24 December 2026
- Area: Delivery vehicle artwork, orientation and road lighting
- Context: One small body made suppliers difficult to distinguish. A bus had two similar ends. Delivery vehicles and island traffic bypassed local street lighting.
- Decision: Extend D-074, D-075, D-110, D-115, D-119, D-131 and D-134. Share projected headings and road lights across local vehicles, regional drivers and passengers. Give buses a windshield, mirrors and separate rear engine vents. Draw a chiller, a rounded bakery body, a barrel truck and a curtain truck with different company signs. Fit the larger painted bodies to existing lane footprints.
- Alternatives considered: Flip every bus, scale up one painted box or attach fixed screen-facing lights.
- Why: Vehicle motion and the projected front need to agree on bends. A distinct rear helps reveal direction at small scales. Emission follows the shared clock.
- Evidence: tests/journeys.test.ts and node scripts/truck-check.mjs in Chromium. The check uses Pixi sprites for four headings on Liwasan and Westhaven by day and at night.
- Status: agent's call, pending owner
- Outcome: All 256 truck orientations passed the clipping and content checks. The day and night test passed on both maps. Review of the preview sheets confirmed four cargo designs.
- Source: src/world/city/archipelago.ts, vehicleLighting.ts, vehicleScale.ts, web/src/isometric/deliveryTruck.ts, vehicleInk.ts, vehicleKit.ts, motorArt.ts, roadLamps.ts, actors.ts, links.ts, journeyView.ts and metropolis.ts

### D-138
- Date: 24 December 2026
- Area: Junction queues, rendering and continuous performance verification
- Context: D-136 measured short intervals and the forecast changed during the return. Queued turns could miss repeated greens. Drivers left too little room for trucks.
- Decision: Extend D-124, D-128, D-129, D-132 and D-134 through D-136. Hold new conflicting traffic on green for a waiting turn once its exit is available. Let committed drivers clear and compatible turns proceed. Reserve truck swing space on loading streets. Reuse lane demand within a tick and share city snapshots while keeping passenger overlays private. Prepare glass and wet paving on approach, pool road sprites, hide offscreen props and share GPU pages for procedural frames.
- Alternatives considered: Allow forced movement through an occupied intersection, reduce population or resolution, or exclude transfers from frame measurements.
- Why: Queue priority requires downstream space. Reusing data and textures avoids repeated work. Short samples missed stalls on the full trip.
- Evidence: tests/avenueQueue.test.ts, a separate 930-second host replay and node --expose-gc scripts/two-player-fps.mjs --islands --bundle --rain with two visible 1280 by 800 Chromium clients on Intel UHD. The isolated forecast stays rainy at 20:30 while the simulation runs normally.
- Status: agent's call, pending owner
- Outcome: Both players walked, zoomed, reached Westhaven by bus and returned to Liwasan in separate taxis. Uncapped means were 48.2 and 48.5 FPS over 479 seconds. Worst gaps reached 1.79 seconds. Of 75 waits over 90 simulated seconds, three were still open. There were 18 unloading events and no estimated street contacts or reverse movements in 951 samples. Stable 60 FPS and queue clearance remain open.
- Source: src/server.ts, src/world/city/traffic.ts, roadFleet.ts, web/src/isometric/renderer.ts, spritePages.ts, glassRoad.ts, marine.ts, metropolis.ts, scripts/two-player-fps.mjs, island-playtest.mjs, storm.mjs, storm-host.mjs, test-browser.mjs, traffic-observer.mjs and docs/city-visual-spec.md

### D-139
- Date: 28 December 2026
- Area: World and member recovery, local hosting and production guidance
- Context: A browser reload could send a new join for a known member. Restarting the local host reset the clock. Reconstructing the ground from a single forecast lost accumulated precipitation.
- Decision: Extend D-004, D-094, D-102, D-109 and D-123. Save the last reached place and tile per local identity plus the city clock, snowpack and road water on port 8080. Retain accumulation across forecasts. Preserve the shared UTC calendar. Save every five seconds while connected, at final disconnect and on orderly shutdown. Recheck access, map and occupancy on return. Follow D-001, D-002, D-007 and D-016 for the proposed same-origin Worker, WebSocket and SQLite-backed Durable Object.
- Alternatives considered: Browser coordinates, the requested destination, a stored movement history or publishing the local test server.
- Why: The host verifies each player's progress and owns the shared ground state. A local file suits this two-player test. Hosted enrollment, quotas and recovery require separate validation.
- Evidence: tests/checkpoint.test.ts, the local host and the recovery and release procedures in docs/production.md.
- Status: agent's call, pending owner
- Outcome: The local restart tests cover separate tiles, retained winter conditions, return to an island, blocked positions and missing keys. Live NPC simulation and passenger trips restart with the host. The guide describes the remaining hosted implementation and operational checks. No deployment, database provisioning, DNS changes or spending.
- Source: src/world/checkpoint.ts, world.ts, city/climate.ts, city/simulation.ts, city/frame.ts, src/server.ts, src/registrationFile.ts, scripts/dev.mjs, web/src/main.ts, web/src/isometric/atmosphere.ts, metropolis.ts and docs/production.md

### D-140
- Date: 28 December 2026
- Area: Closed Cloudflare adapter, passkeys and pilot storage
- Context: The owner confirmed an active domain and Workers Free and requested local preparation without deployment. D-139 recorded the need to replace the test identity and loopback production connection.
- Decision: Follow D-001, D-002, D-004, D-007, D-008, D-016, D-020, D-026, D-030, D-041, D-050, D-059, D-091, D-094, D-109, D-123 and D-139. Keep the Node demo separate. Use a same-origin Worker and one named SQLite-backed PilotWorld with hibernating sockets. Share validation, filtered packets and world rules. Require a verified passkey and an expiring single-use invitation at enrollment. Store opaque session and recovery digests. Support a second passkey and revoke prior keys and sessions on recovery. Keep chat, public routes, previews and admission closed by default.
- Alternatives considered: Exposing Node, accepting a URL identity, a second database or keeping an always-running simulation during idle periods.
- Why: One authoritative host can serialize account and game transactions, rebuild connections on wake and avoid writing animation frames. No paid service or external credentials are needed for local verification.
- Evidence: scripts/test-worker.mjs, tests/realtime.test.ts, tests/checkpoint.test.ts and docs/production.md.
- Status: agent's call, pending owner
- Outcome: Local-only integration. Proposed pilot defaults include a twelve-connection maximum, a seven-day session, two recovery codes and a thirty-second active checkpoint. Live traffic and trips remain transient. Free plan load, safety coverage and release approval remain separate gates. No Cloudflare resources or DNS changes authorized.
- Source: wrangler.jsonc, worker/, src/realtime.ts, src/world/, scripts/invites.mjs, web/src/account.ts and web/src/main.ts

### D-141
- Date: 28 December 2026
- Area: Local Worker capacity and two-player replication
- Context: The owner requested a rainy night load test within Workers Free, preserving graphics, residents and vehicles without deployment. D-140 left sustained capacity unverified. Simulated movement could schedule several durable alarms per second.
- Decision: Extend D-001, D-002, D-004, D-020, D-026, D-091, D-123 and D-138 through D-140. Separate activity from persistent deadlines. Use the active street timer or a transient indoor timer for movement. Share lane and crossing lookups. Bound Worker catch-up per callback. Send exact changes against each participating socket's last shared city frame and a complete frame after a gap. Retain full private views and original rendering. Check for abandoned compact-stream connections.
- Alternatives considered: Persist each movement deadline, drop traffic, reduce rendering quality, extrapolate a stalled frame rate or assume the whole account quota is available.
- Why: Free usage depends on active time, incoming traffic and database work. Stream continuity and passenger privacy must survive skipped updates. Local performance and edge limits require separate evidence.
- Evidence: npm test, npm run test:worker, npm run bench:worker, npm run bench:sockets and the 700-tick comparison in docs/worker-capacity.md.
- Status: agent's call, pending owner
- Outcome: The original full payload digest matched. Both receivers reconstructed every compared frame with 58.5% fewer bytes. All 432 activity deadlines in the replay were transient. A two-hour shared instance uses an estimated 7.1% of daily duration. Stable 60 FPS, deployed memory, CPU and quota availability remain unverified. Admission stayed closed. No deployment, DNS change or fee.
- Source: worker/index.ts, worker/live.ts, src/realtime.ts, src/world/world.ts, src/world/city/traffic.ts, streetClock.ts, wire.ts, web/src/main.ts, tests/realtime.test.ts, tests/wire.test.ts, scripts/city-cost.mjs, worker-fixture.mjs, worker-sockets.mjs, worker-storm.mjs, two-player-fps.mjs, test-worker.mjs, package.json, docs/production.md and docs/worker-capacity.md

### D-142
- Date: 29 December 2026
- Area: Simulation timing and two-client rendering
- Context: The owner requested smooth 60 FPS with two players in a rainy city at night, keeping every resident, vehicle and visual effect. D-141 measured long update gaps and simulation time falling behind the wall clock.
- Decision: Extend D-001, D-002, D-004, D-020, D-026, D-091, D-123, D-128, D-132, D-133, D-135, D-138 and D-140 through D-141. Keep a phase-aligned 100 ms street timer, process at most two missed steps per callback, and interpolate confirmed poses using simulation time. Use numeric walkability, shared traffic lookups, depth-ordered strips and padded light and snow atlases. Measure the complete interval including boarding.
- Alternatives considered: Slow the physics loop, skip traffic, lower image resolution, cap the second client, extrapolate through red lights or discard frames during waits.
- Why: Irregular callbacks and repeated sorting, lookup and geometry work interrupt playback. Fixed steps preserve turn and braking order. A high renderer frame rate alone cannot prove the city is moving.
- Evidence: The 700-tick replay preserved the original message digest and both compact receivers reconstructed every snapshot. Numeric path tests check every cell. The test procedure and results are in docs/worker-capacity.md.
- Status: agent's call, pending owner
- Outcome: Both clients walked, zoomed and boarded the same moving bus. Long frames and server gaps remain. Stable 60 FPS is unverified. All tests used local resources with no changes to admission or hosting.
- Source: src/world/map.ts, walkGrid.ts, city/streetClock.ts, city/traffic.ts, worker/live.ts, web/src/main.ts, web/src/isometric/actors.ts, atlas.ts, journeyView.ts, links.ts, renderer.ts, stream.ts, streetLayer.ts, tests/playback.test.ts, streetLayer.test.ts, streetSchedule.test.ts, walkGrid.test.ts, scripts/two-player-fps.mjs and docs/worker-capacity.md

### D-143
- Date: 29 December 2026
- Area: Five-island efficiency and Workers Free planning
- Context: The owner asked whether 100 or more daily visitors, including the possibility of continuous play, can share the five islands at zero cost. The supplied estimates assumed a different scaffold with per-tick SQLite writes.
- Decision: Extend D-001, D-002, D-004, D-020, D-026, D-091, D-123 and D-138 through D-142. Keep the shared SQLite object and existing pilot cap. Use traffic-aware application heartbeats, validate every action, sweep only sessions due for review, write seat changes individually and reuse common public packets within a place. Reuse pedestrian schedules and numeric island walkability. Model distinct visitors, peak simultaneous connections, active duration, actions and other account usage separately.
- Alternatives considered: Write each citizen on a rotating schedule, reconstruct live incidents from elapsed time, split five continuously active hosts, increase the connection cap or use a paid fallback.
- Why: Unobserved timers, inbound actions and indexed mutations have different costs. A real traffic encounter depends on earlier interactions. Removing duplicate work retains these interactions and keeps the server authoritative.
- Evidence: npm run budget:free, npm run bench:islands, npm run test:worker, npm run bench:sockets, npm run bench:worker, the two-receiver replay and regression tests. See docs/worker-capacity.md for modeled reserves and observed results.
- Status: agent's call, pending owner
- Outcome: One hundred synthetic members rotated in cohorts of ten across five islands. The local Worker accepted 120 movement commands with 241 SQL reads. Short daily visits can fit the stated scenario. A continuously active object exceeds the proposed 85% duration threshold and 100 simultaneous players exceed pilot capacity. No deployment, DNS change, paid service or change to the admission limit.
- Source: src/world/pilot.ts, seatChanges.ts, city/archipelago.ts, city/traffic.ts, city/trafficRoutes.ts, city/roadFleet.ts, src/realtime.ts, worker/live.ts, worker/game.ts, web/src/main.ts, scripts/freeBudget.ts, free-budget.mjs, island-load.mjs, tests/freeBudget.test.ts, tests/realtime.test.ts, tests/walkGrid.test.ts, package.json, docs/production.md and docs/worker-capacity.md

### D-144
- Date: 29 December 2026
- Area: Input, regional traffic, sleeping districts, weather and free-plan admission
- Context: The owner requested all five follow-ups from D-143, retaining full gameplay and graphics, with a goal of 100 concurrent players across five islands all day on Workers Free. Deployment was excluded.
- Decision: Extend D-001, D-002, D-004, D-020, D-026, D-091, D-123, D-138 through D-143. Reserve up to sixteen legal steps per held direction, finish the in-flight step on release and retain existing movement speed. Negotiate exact regional deltas and share only public place data. In empty outer districts let free drivers finish their loop and park, keeping passenger trips, freight and through traffic active. Derive reference weather on demand and retain actual street accumulation. Track daily object usage locally in SQLite KV, pause new joins conservatively and keep logout available. Retain the default of twelve connections with an explicit configuration setting for load tests. Keep validating session ownership and expiry on each message and idle check. Version the SQLite schema independently from the class migration and revoke sessions atomically on bans, reducing the live check to a single indexed session lookup.
- Alternatives considered: Switch to unvalidated client movement, jump traffic forward by wall time, allow every connection by default, count browser frames as requests or spend paid resources.
- Why: Incoming intentions, repeated public state, idle district work and duration have different costs. Preserving an ordered shared simulation and private passenger overlays is essential. A hypothetical workload cannot prove live account headroom.
- Evidence: Local Worker tests, two-browser rainy-night measurement, targeted input, privacy, weather, stream, quota and parking tests, and the five-island simulation in docs/worker-capacity.md.
- Status: agent's call, pending owner
- Outcome: The 210-test suite passed. With 100 synthetic members on clear routes across five islands, both publication modes accepted 200 requests. Scoped updates cut bytes by 58.3% while p95 step time remained over 100 ms. Two authenticated sockets boarded the same moving bus. The two-browser run timed out at boarding. Stable 60 FPS and sustained 100-player hosted operation remain unverified. No deployment, subscription, DNS change or increase to default capacity.
- Source: src/protocol.ts, src/realtime.ts, src/world/freeQuota.ts, movement.ts, world.ts, city/climate.ts, frame.ts, wire.ts, roadFleet.ts, roadNetwork.ts, web/src/main.ts, worker/budget.ts, accounts.ts, game.ts, http.ts, index.ts, live.ts, schema.ts, tests/scale.test.ts, tests/freeBudget.test.ts, scripts/freeBudget.ts, free-budget.mjs, island-load.mjs, worker-fixture.mjs, test-worker.mjs, worker-sockets.mjs, two-player-fps.mjs, docs/worker-capacity.md and docs/production.md

### D-145
- Date: 29 December 2026
- Area: Island and district sleep, arrival preparation, idle shutdown and playback
- Context: The owner requested that unvisited districts and islands sleep, a solo round trip revive the previous city, and the empty game fully hibernate. Tests should cover two players and 100 simulated players without reducing world detail or deploying.
- Decision: Extend D-001, D-002, D-003, D-004, D-020, D-026, D-091, D-096, D-123, D-130 and D-138 through D-144. Supersede the D-144 empty-island parking rule. Derive one shared active region from connected observers, rides, entrances and validated same-island camera hints. Prepare the next shore before the camera changes charts. Suspend unobserved local work in memory, retaining active road corridors, passenger dispatch and scheduled regional services. Keep one clock and the D-139 durable recovery boundary. Stop recurring work after the last disconnect and exclude idle gaps from the estimated active time. Interpolate nearby and tracked cars without allocating offscreen display points for the whole city.
- Alternatives considered: Keep all five islands ticking, simulate each in a separate object, replay missed traffic on wake, or persist every actor pose.
- Why: Reusing live actors preserves local continuity without per-tick writes. Adjacent districts and shared intersections must still be safe and responsive. The shared object can sleep once recurring work stops. Cloudflare controls actual hibernation and duration.
- Evidence: The local simulation suite, Worker lifecycle and bus tests, two uncapped browser sessions and five-island synthetic movement runs are documented in docs/worker-capacity.md.
- Status: agent's call, pending owner
- Outcome: The solo return retained the same residents. Both sockets saw the same moving bus and the idle sample recorded zero ticks and storage operations. The final browser run averaged 47.2 and 46.9 FPS. All 200 clear route intentions were accepted, but p95 step time exceeded 100 ms. Stable 60 FPS and sustained free-tier capacity remain unverified. No deployment or change to the hosted pilot limit.
- Source: src/protocol.ts, src/realtime.ts, src/server.ts, src/world/world.ts, src/world/freeQuota.ts, src/world/city/activity.ts, archipelago.ts, freight.ts, households.ts, navigation.ts, parking.ts, roadFleet.ts, roadNetwork.ts, simulation.ts, traffic.ts, worker/budget.ts, index.ts, live.ts, web/src/main.ts, web/src/isometric/actors.ts, projection.ts, renderer.ts, stream.ts, tests/archipelago.test.ts, playback.test.ts, scale.test.ts, sleep.test.ts, scripts/island-load.mjs, worker-sockets.mjs, worker-storm.mjs, docs/production.md and docs/worker-capacity.md

### D-146
- Date: 31 December 2026
- Area: Invited player accounts, character creation, save recovery and simulation stalls
- Context: The owner asked to let players sign up, sign in, create a character and keep progress, and to pursue stable 60 FPS for a full rainy-night city with two players and a 100-player simulation. Deployment was excluded.
- Decision: Extend D-001 through D-004, D-007, D-008, D-020, D-026, D-087, D-091, D-094, D-096 and D-138 through D-145. Supersede the four-preset local-only restriction of D-036 for invited accounts. Bind an optional public character name and nine validated appearance choices to the registration challenge and commit them with the invite and verified credential. Keep old presets readable. Persist edits in the account row and retain D-139 return points. Run a persistent, loopback-only pilot with two temporary invites on port 5173. Keep the existing fictional demo as a separate mode. Index turn reservations and crosswalks, negotiate ordered per-socket roster updates, skip unchanged menus and offscreen paint, draw only occupied rain cells and handle irregular timing between confirmed street snapshots.
- Alternatives considered: Anonymous device saves, open registration, rewriting every player on outfit changes, reducing traffic density, extrapolating unconfirmed vehicle movement, and lowering rendering resolution.
- Why: A verified account can recover its own progress after local storage or browser changes as long as the server database survives. Private baselines and ordered updates save bandwidth. Indexed collision rules preserve the full vehicle model. A playback buffer can soften short gaps without guessing the next signal or turn.
- Evidence: See docs/worker-capacity.md for commands, timing distributions and limits. The paired street replays matched for 440 steps. Two passkey users saw the same saved appearance and shared bus. A separate restart test recovered a session, account, character and return tile from disk.
- Status: agent's call, pending owner
- Outcome: All 200 clear-route actions were accepted for 100 simulated players, with 81.45 ms p95 and 270.68 ms maximum step time. Both uncapped browsers completed the rainy-night walk, zoom and bus checks at continuous averages of 42.7 and 42.3 FPS. Stable 60 FPS and elimination of long stalls remain open. No deployment, external account provisioning, new fee or increase in the pilot connection ceiling.
- Source: src/world/character.ts, src/world/world.ts, src/world/city/traffic.ts, src/presenceWire.ts, src/realtime.ts, worker/accounts.ts, game.ts, live.ts, schema.ts, web/src/account.ts, characterEditor.ts, main.ts, web/src/isometric/atmosphere.ts, dolls.ts, rainMesh.ts, renderer.ts, stream.ts, wardrobe.ts, tests/character.test.ts, playback.test.ts, rainMesh.test.ts, scripts/local-accounts.mjs, local-runtime.mjs, island-load.mjs, test-local-accounts.mjs, test-worker.mjs, two-player-fps.mjs, worker-fixture.mjs, docs/help-local.md, production.md and worker-capacity.md

### D-147
- Date: 31 December 2026
- Area: Café employment, personal progression, apartment furnishings and game HUD
- Context: The owner asked for seven connected activities, including an interactive two-player barista shift and a new HUD. Keep testing local, preserve Workers Free headroom and exclude deployment.
- Decision: Extend D-001 through D-004, D-007, D-008, D-020, D-026, D-044, D-085, D-087, D-091, D-094, D-108, D-109, D-113, D-123 and D-139 through D-146. Keep housing, keys and park tickets free. Add private fictional coins, an inventory, a barista job, NPC orders, cooperative shifts, a home store with furnishing slots, and career ranks with achievements. Kape has two stations and one shared ticket. Both workers can help at either station. Use the host clock, server decisions and one atomic save per completed ticket. Preserve private data per receiver and keep unfinished orders transient. Give the HUD a portrait, wallet, XP bar, pixel icons, action dock and keyboard-accessible journal.
- Alternatives considered: A passive shift timer, duplicate orders per worker, unrestricted furniture placement, a persistent row per ingredient, a second database and continuously simulating a customer queue in an empty café.
- Why: The same order lets two players coordinate pastry and espresso work. Solo players can finish with cashier help. Bounded personal records, derived achievements, designated room positions and on-demand tickets keep pathfinding and persistence simple. Job and shop coins cannot be bought, transferred or cashed out.
- Evidence: See docs/worker-capacity.md for local browser, Worker, persistence and budget checks. Two invited players completed one order. A purchase and room change survived reload, and a separate restart restored a wallet and bag. The 225 automated tests passed.
- Status: agent's call, pending owner
- Outcome: The local game connects earning and furnishing. Continuous 24-hour activity approaches the daily duration limit even with few players. New admission still pauses at 70% pressure. No deployment, new fee or increase to the pilot connection ceiling.
- Source: src/world/living.ts, kape.ts, world.ts, src/presenceWire.ts, realtime.ts, protocol.ts, server.ts, worker/game.ts, live.ts, web/index.html, web/src/day.css, lifeUI.ts, counter.ts, pixelGoods.ts, cafe.ts, main.ts, web/src/isometric/dolls.ts, interiorControls.ts, suiteArt.ts, tests/living.test.ts, scripts/test-life.mjs, test-local-accounts.mjs, free-budget.mjs, docs/help-local.md and worker-capacity.md
