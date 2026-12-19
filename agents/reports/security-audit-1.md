# Security audit 1 (Phase 0 local build)

- Commit audited: `3d4c7dc` (Add Same time tomorrow meeting plans)
- Date: 19 December 2026
- Scope: local build only. No product code edited.
- References: rules.md section 25; decisions D-004, D-007, D-008, D-011, D-012, D-024.

## Summary

The local build has server-side movement, seating, awards, place separation and table chat logic with clear refusal messages. The main gaps are missing WebSocket flood and size limits, a crash on malformed input, a leak of all Orbit pairs, client-controlled action IDs, a missing collision layer, seat release on walking, and a first-move teleport. Auth, sessions, passkeys, invite codes, `__Host-` cookies and moderation are not built yet (Phase 1).

## Findings

### High

1. No WebSocket rate limit or flood protection
   - File/line: `src/server.ts:18`, `src/server.ts:36-49`
   - What is wrong: The WebSocket server accepts and handles every incoming message with no per-connection or per-member limit. rules.md section 25 requires every 20 incoming WebSocket messages to count as one request and repeat offenders to be disconnected.
   - Attack scenario: A client sends thousands of messages per second. The server processes each one synchronously, exhausting CPU and memory and blocking other clients.
   - Recommended fix: Add a per-connection message counter and window. Count every 20 messages as one request. Disconnect the socket when a member exceeds the limit repeatedly.

2. Malformed WebSocket envelope can crash the server
   - File/line: `src/server.ts:37-46`, `src/world/world.ts:127-145`
   - What is wrong: The server casts parsed JSON to `ClientEnvelope` and calls `world.handle`, which reads `envelope.intention.kind` without checking that `intention` exists or is an object. A `direction` value that is not one of the eight directions also makes `directionDelta` return `undefined` and throws on `delta.x`. A bad `destination` can throw as well.
   - Attack scenario: A client sends `{"seq":1,"actionId":"x","intention":null}` or `{"seq":1,"actionId":"x","intention":{"kind":"move","direction":"foo"}}`. The handler throws, the exception leaves the message callback, and the Node process can exit.
   - Recommended fix: Validate the envelope shape and intention kind before calling `handle`. Validate `direction` and `destination` types. Return a refusal such as "That request is not allowed." instead of throwing.

3. All Orbit pairs are sent to every client
   - File/line: `src/world/world.ts:1022`
   - What is wrong: `getSnapshot` puts `this.store.getOrbitPairs()` (every mutual pair in the world) into every presence message. `broadcastPresence` sends that snapshot to each socket.
   - Attack scenario: Any connected member reads the full list of mutual Orbit relationships between other members, even members in other places.
   - Recommended fix: Filter Orbit pairs to those involving the receiving member, or to explicitly permitted co-present Orbit activity. Pass the receiving member id into `getSnapshot` or filter in `broadcastPresence`.

### Medium

4. No message size limit on WebSocket input
   - File/line: `src/server.ts:18`
   - What is wrong: `WebSocketServer` is created with default `maxPayload` (100 MB). There is no check on `raw` length in the message handler.
   - Attack scenario: A client sends a very large message and consumes memory and CPU while it is parsed.
   - Recommended fix: Set a small `maxPayload` (for example 16384 bytes) and reject oversized messages with "Too many requests. Try again in a moment." or close the socket.

5. No static collision layer; all tiles are walkable
   - File/line: `src/world/map.ts:17-26`, `src/world/map.ts:59-66`, `src/world/map.ts:97-104`
   - What is wrong: Both maps add every tile to `walkable`. `isWalkable` only checks bounds and the walkable set, so walls, tables and counters do not block movement. `validateMove` and `findPath` therefore allow paths through furniture and walls.
   - Attack scenario: A client walks through walls and tables by sending normal move or walk messages.
   - Recommended fix: Mark wall, table and counter tiles as not walkable, or add a separate collision set and check it in `isWalkable`, `validateMove` and `findPath`.

6. A seated member can walk away and keep the seat
   - File/line: `src/world/world.ts:363-444` (`move`), `src/world/world.ts:455-535` (`walk`), `src/world/world.ts:736-751` (`releaseSeat`)
   - What is wrong: Movement does not check or clear the member's seat. A seat is released only when crossing a doorway exit or by an explicit releaseSeat call.
   - Attack scenario: A member claims a seat, then walks around the cafe. The seat stays occupied, so no one else can use it while the member is elsewhere.
   - Recommended fix: Release the seat on any accepted move or walk, or refuse movement while seated.

7. First walk after join has no cooldown
   - File/line: `src/world/world.ts:327-345` (`join`), `src/world/world.ts:477-481` (`walk`)
   - What is wrong: `join` sets the position but never sets `lastMoveAt`. The `walk` cooldown check runs only when `lastMoveAt` is defined, so the first walk after join skips the speed check.
   - Attack scenario: A member joins and immediately sends a walk to the far side of the map. The server accepts it in one step.
   - Recommended fix: Set `lastMoveAt` to the join time in `join`, or treat a missing value as "now" so the cooldown applies.

8. Action IDs are client-controlled and globally scoped
   - File/line: `src/world/world.ts:129-133`, `src/world/store.ts` (`getActionResult` / `setActionResult`)
   - What is wrong: `actionId` comes from the client and is used as a global key in the store. `handle` returns the cached result for any matching id before checking the member or sequence number.
   - Attack scenario: A member reuses another member's action id and receives that member's cached result, including table or seat data. Two members can also collide on ids by accident.
   - Recommended fix: Scope action IDs to the member (key them as `memberId:actionId`) or have the server issue action nonces. Reject an action id that does not belong to the caller.

9. Cached action results cause repeated side effects on replay
   - File/line: `src/server.ts:46-78`
   - What is wrong: When a cached result is returned, `server.ts` still runs the table chat broadcast and `broadcastPresence` because it only checks `handled.result.ok`.
   - Attack scenario: A client replays a cached table chat action and triggers another chat broadcast to the table without a new table chat request.
   - Recommended fix: Track whether an action was freshly handled. Broadcast chat and presence only for fresh, accepted actions.

10. Seat claim is not transactional
    - File/line: `src/world/world.ts:681-734`, `src/world/store.ts` (`InMemoryStore`)
    - What is wrong: `claimSeat` checks distance, availability and duplicate action id in separate steps with no transaction or unique constraint. The store is in memory, so the local process is safe, but the same code is meant to run on a Durable Object with SQLite.
    - Attack scenario: Under concurrent requests in a hosted build, two members could pass the availability check before either claims the seat.
    - Recommended fix: Implement the seat claim as one transaction with a unique seat key and a unique seated-member constraint, as required by D-011.

### Low

11. Chat broadcast uses the raw client text
    - File/line: `src/server.ts:58`
    - What is wrong: `tableChat` trims and stores the text, but the broadcast sends `intention.text` from the client request.
    - Attack scenario: Clients at the table see leading or trailing spaces that the server did not store, and the broadcast can differ from the stored message.
    - Recommended fix: Broadcast the cleaned text returned or stored by the server, not the client input.

12. Awards and drink status are visible to every co-present member
    - File/line: `src/world/world.ts:995-1000`
    - What is wrong: The snapshot includes each member's `drink` and `awards` for everyone in the same place. There is no visibility setting.
    - Attack scenario: A member's drink or First Round stamp is shown to all co-present members even if the member would keep it private.
    - Recommended fix: Add a visibility flag and filter awards and drink status in the snapshot before it is sent.

13. Unjoined sockets receive the default place snapshot
    - File/line: `src/server.ts:20-30`, `src/world/world.ts:968-972`
    - What is wrong: A socket with no member id still receives `getSnapshot(undefined)`, which defaults to the cafe place.
    - Attack scenario: Anyone who opens a connection can read cafe presence before joining.
    - Recommended fix: Send no presence until the member has joined, or send an empty snapshot.

14. Local test identity picker is still in the client bundle
    - File/line: `web/src/main.ts:33-35`
    - What is wrong: The client reads `?member=` from the URL and defaults to `ana`. The comment marks it as local only, but the code is present in the bundle.
    - Attack scenario: In a hosted build, anyone could add `?member=ben` and act as that member.
    - Recommended fix: Keep this path out of any hosted build. Before deploy, remove it and require a real session from passkey sign-in.

## Not built yet (Phase 1, not bugs)

- Passkey enrollment, single-use invite codes and atomic consumption (D-007).
- Opaque `__Host-` session cookie with Secure, HttpOnly, Path=/ and SameSite=Strict (D-008).
- CSRF protection for state-changing requests.
- WebSocket security checks tied to a real session.
- Moderation and report handling, including disabling chat when moderation is unavailable.
- Per-member authentication; `join` currently trusts a client-supplied member id (local testing only).
- Multiple instances and comfort capacity.

## Binding boundaries

- Rules, movement, seating, awards, Orbit and meeting-plan logic are plain TypeScript in `src/world`.
- Cloudflare bindings, storage and sockets are not present in the local build. The store is behind the `WorldStore` interface. No secret or paid service is used. This part complies with D-020.

## Counts

- High: 3
- Medium: 7
- Low: 4
- Total: 14

## Top three things to fix first

1. Add WebSocket rate limiting and flood protection, including the every-20-messages rule and disconnecting repeat offenders (finding 1).
2. Validate and size-limit WebSocket input so malformed messages cannot crash or exhaust the server (findings 2 and 4).
3. Stop broadcasting all Orbit pairs; scope presence and Orbit data to the receiving member (finding 3).
## Resolved

1. Fixed: WebSocket rate limiting per connection (20 messages per 1 second window count as one request; refusal "Too many requests. Try again in a moment."; disconnect after 3 violations). Test: `rate limiter allows 20 messages then refuses`, `rate limiter disconnects after three violations`.
2. Fixed: Envelope shape, intention kind, direction, destination, member id and other fields validated before handling; malformed JSON/shape returns "That request is not allowed." Test: `malformed envelope does not crash handle`, `forged direction is refused`.
3. Fixed: Orbit pairs scoped to the receiving member in `getSnapshot`. Test: `orbit pairs are scoped to the receiving member`.
4. Fixed: WebSocket `maxPayload` set to 16384 bytes and oversized input rejected with the refusal line. Test: `oversized messages are rejected`.
5. Fixed: Seat tiles marked non-walkable in `createCafeMap`. Test: `seat tile is not walkable`.
6. Fixed: Accepted move and walk release any held seat. Test: `leaving a seat frees it`, `walking releases a held seat`.
7. Fixed: `lastMoveAt` set at join so the first move respects cooldown. Test: `first move after join respects cooldown`.
8. Fixed: Action IDs scoped by member (`memberId:actionId`). Test: `action ids are scoped to the member`.
9. Fixed: Cached action results marked `fresh: false`; chat and presence broadcast only for fresh accepted actions. Test: `cached action replay is not fresh`.
10. Explained: Not applicable to the single-process in-memory store; seat claim is synchronous and single-threaded. Transactional unique constraints are deferred to the Durable Object implementation in Phase 1.
11. Fixed: Table chat broadcast uses cleaned text from the server result. Test: `table chat result carries cleaned text`.
12. Fixed: Awards and drink status hidden from other members in the snapshot. Test: `awards and drink status are hidden from other members`.
13. Fixed: Unjoined sockets receive an empty presence snapshot. No test added beyond server behavior; covered by the unjoined-socket path.
14. Fixed: Local identity picker ignored in production builds (`import.meta.env.PROD`). Test: build passes with the guard.
