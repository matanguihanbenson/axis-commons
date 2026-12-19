# Phase 0 — Local proof

Source: docs/technical-plan.md and docs/playtest.md section 1. Proposed, unbuilt.

## Scope

- Two isolated browser profiles, test identities, one tile map, walking, seats, coffee, table chat, wave, mutual Orbit and reconnect.
- Prove one visit locally. Use a blank test database. Keep the network off production.

## Numbered tasks (match agents/tasks.md)

1. T-001 Write this spec and acceptance checks.
2. T-002 Set up isolated dev store with two fictional members.
3. T-003 Build tile map with walking, seats, coffee, table chat, wave.
4. T-004 Implement seat reservation transaction and 30 second hold.
5. T-005 Implement drink order and delivery.
6. T-006 Implement table chat restricted to seated participants.
7. T-007 Implement wave emote.
8. T-008 Implement mutual Orbit request lifecycle.
9. T-009 Implement reconnect handling.
10. T-010 Run local playtest checks.
11. T-011 Security audit of auth and sessions.
12. T-012 Help text for controls.
13. T-013 Review Phase 0 diff.

## Acceptance checks (docs/playtest.md section 1)

- Enter separately and find the cafe. Both see each other's saved avatars. The observer sees the correct number of people. A fresh visit alone offers a solo activity.
- Click the same chair simultaneously. One seat, one winner. The other member sees an available alternative. Switching tabs or retrying never duplicates a person.
- Sit together, order and exchange a sentence. Both see the drinks arrive. Only seated participants receive the message. The observer's connection receives no table text.
- Choose Cheers together and retry. One stamp each. Reloading restores the earned stamp and its visibility setting.
- Invite to Orbit, accept and reconnect. Both see one mutual relationship. A separate declined request disappears without a rejection notification.
- Disconnect during coffee. Within 30 seconds of disconnect detection, an eligible member can reclaim the seat. After expiry, another person can take it. A previous occupant cannot displace them.

First milestone: run this sequence twice without editing the database, refreshing a stuck screen or explaining the controls.

## Out of scope for the pilot

- Real sign-in, privacy options, safety and moderation, quiet table, stamp visibility settings beyond First Round, mutual plans, member profile. (README 2 Private pilot)
- Park bench, Nook, cooperative game, Cinema proof, multiple instances, friend routing. (README 4 Closed beta)
- Public profiles, Inner Orbit, direct messages, Shared Orbit, richer achievements, seasonal items, more places, public enrollment. (README 4 Wider community)
- One-sided public follower counts, generic public likes on every object, user-generated public worlds, large-scale voice in public plazas, virtual land ownership, cryptocurrency or tradable tokens, dating or matchmaking, complex combat or economy simulation, native mobile apps, unlimited room sizes. (original-draft 5.6)