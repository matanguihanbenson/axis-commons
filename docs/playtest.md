# Axis Commons · First playtest

[Product draft](../README.md) · [Technical plan](technical-plan.md) · Proposed checks · No results recorded

**Question** — Can two people find each other, share an activity and choose to meet here again?

Use the first section locally with synthetic accounts. The remaining sections describe a future owner-approved, staffed pilot. Nothing here authorizes deployment or invitations.

## 1. Prove one visit locally

Use two isolated browser profiles and a third observer. Start with a blank test database. Keep the network off production.

| Check | Expected result |
| --- | --- |
| Town scale and exploration | The 72 × 72 town follows the avatar. Walk from the central fountain to the station, waterfront and home lots without blank edges. |
| Explore | Walk across the inlet, inspect the station, make a wish, play the arcade and change outfits. Check zoom and Escape. |
| Park market | Across several visits try all twelve stalls, spend tickets and verify that the other player's bag stays unchanged. Refuse a fifth purchase. |
| Vehicle jobs | Use Calls. Check that the rider or incident appears before dispatch. Follow a medic and patient to the clinic, a cab and rider to drop-off, a theft report and a commuter boarding at the terminal. Look for outlines, clipping and reversals. |
| Keyboard navigation | Tab focuses the world. Arrow keys and WASD move in the direction shown on screen, holding a key repeats at walking pace, and releasing completes only the current tile. Space stops. Inputs remain usable in text fields and the controls drawer. |
| Isometric town scene | 2:1 ground diamonds align; shop roofs are visible; the character, cars, road divider and curb read at a consistent scale. Traffic faces its travel direction, stays clear of the center marking and yields at a crossing. Reduced-motion mode freezes ambient traffic. |
| Enter separately and find the café | Both see each other's saved avatars. The observer sees the correct number of people. A fresh visit alone offers a solo activity. |
| Click the same chair simultaneously | One seat, one winner. The other member sees an available alternative. Switching tabs or retrying never duplicates a person. |
| Sit together, order and exchange a sentence | Both see the drinks arrive. Only seated participants receive the message. The observer's connection receives no table text. |
| Choose Cheers together and retry | One stamp each. Reloading restores the earned stamp and its visibility setting. |
| Invite to Orbit, accept and reconnect | Both see one mutual relationship. A separate declined request disappears without a rejection notification. |
| Disconnect during coffee | Within 30 seconds of disconnect detection, an eligible member can reclaim the seat. After expiry, another person can take it. A previous occupant cannot displace them. |

**First milestone** — Run this sequence twice without editing the database, refreshing a stuck screen or explaining the controls. Fix confusion or lost state before adding the next feature.

## 2. Qualify the private pilot

| Area | Must demonstrate |
| --- | --- |
| Access | Invites cannot be reused. A member can sign out, recover access and revoke an old session. Anonymous visitors cannot access member data. Development login is absent. A member cannot invoke staff operations. |
| Safety | Test mute, block, leave, report after leaving, evidence access, restriction, appeal and audit. Block during an active table and pending plan. Check both clients and server deliveries. No hidden location, blocked message or join action leaks. |
| Quiet table | Join midway, lose a connection, change host, return after the deadline. All clients agree on the end, even after sleep or an alarm retry. |
| Meeting | Test acceptance, cancellation, crossed requests, two time zones, expiry, full table, hidden presence and removal from Orbit. No chair is held for an absent person. |
| Accessibility | Complete entry, seating, ordering, Orbit and all safety actions with keyboard alone, then touch. Verify screen reader labels, larger text, reduced motion, muted sound and narrow screens. |
| Capacity | Test 2, 6 and 12 concurrent clients locally. The 13th receives a clear full notice. Simulate a lost network, duplicate input, blocked paths, restart and simultaneous joins. A second hosted instance must never open automatically. |
| Failure | Simulate rejected writes, a closed room and quota errors locally. No false success, retry loop or automatic upgrade. Verify that a static help route and immediate local leave still work. |
| Operations | Test a restore using synthetic data. Review the moderator schedule, fallback reporting contact, incident response, retention rules and account headroom. Confirm a named person can close admissions. |

For a separately approved hosted test, start with two people. Increase only after reviewing each run. Measure p95 time from seat selection to confirmation, action failures, reconnect results, raw incoming messages, object duration, Worker CPU and rows read and written. Try a provisional target of **under 500 ms p95 for seating** on intended networks across at least 50 attempts. Record network and device conditions. A local pass cannot establish hosted latency.

## 3. Test the second visit

Invite up to six pairs who already have a reason to spend a break together. Offer several staffed opening windows over seven days. Explain the rules and safety controls. Then give each pair the same prompt.

> You have a short break together. Find a comfortable place to spend it. Leave whenever you like.

Do not demonstrate Cheers, Orbit or **Same time tomorrow?** Observe what each pair discovers. Offer help on request and note where it was needed. Leave follow-up visits to the participants. Exclude staff, test accounts, disconnected retries and organizer-directed repeats.

| Pilot signal | Working threshold for six pairs | A useful question if it falls short |
| --- | --- | --- |
| Both seated together within two minutes of entering the world, without help | At least five pairs | Was the other person, door or free chair hard to find? |
| Both finish a shared ritual, either Cheers or a focus session together | At least four pairs | Did the activity make sense and fit their available time? |
| Same pair shares a table and completes a ritual on another day within seven days | At least two pairs | Did they have overlapping time and a reason to meet here? |

Count a repeat whether or not the pair used the meeting feature. Separately tally accepted plans and how many led to shared visits. Ask returning pairs what brought them back. Ask non-returning pairs what they did instead. A small sample guides the next design decision. It cannot establish a reliable retention rate.

**Stop conditions.** Pause the pilot if safety controls fail, unauthorized data reaches a client, an award or seat is duplicated, required storage fails, moderation coverage ends or quota headroom becomes unsafe. Keep reporting and help available through the agreed fallback.

## 4. Record the decision

**Local scripted run, 20 December 2026:** `npm run playtest:local` passed all 7 checks. This verifies the local two-player flows in the script; it does not replace an owner-led visual and keyboard playtest. The build relies on D-065 through D-070.

| Run detail | Observation |
| --- | --- |
| Date, build, environment, devices and networks | 20 December 2026; local Node server and browser clients; no production network |
| Pairs invited, entered, seated, completed and returned | Pending |
| Accepted plans and completed meetings | Pending |
| Latency, errors and recovery | Pending |
| Worker, object and SQL usage including other projects | Pending |
| Safety issues and response time, without chat content | Pending |
| Most common reason to return or stay away | Pending |
| Decision and owner — improve arrival, improve the activity, retest or explore one new place | Pending |
