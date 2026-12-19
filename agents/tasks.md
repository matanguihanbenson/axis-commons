# Tasks

## Phase 0 — Local proof (from README.md section 4 and docs/playtest.md section 1)

- [x] T-001 (spec) Write the Phase 0 local proof spec and acceptance checks. See agents/specs/phase-0-pilot.md.
- [x] T-002 (data) Set up an isolated development store with two fictional members. Exclude the test login path from hosted builds. (technical-plan Local first)
- [x] T-003 (ui) Build one tile map with walking, seats, coffee, table chat, wave. (README 4 Local proof)
- [x] T-004 (data) Implement seat reservation: in one transaction check distance, availability, restrictions and duplicate action ID, then claim the seat. Unique seat key and unique seated-member constraint. (technical-plan 3)
- [x] T-005 (ui) Implement drink order and delivery. Repeated orders cannot create a second claim or duplicate stamp. (technical-plan 3)
- [x] T-006 (ui) Implement table chat restricted to seated participants. Label the audience in the composer. (README 3, technical-plan 4.3)
- [x] T-007 (ui) Implement wave emote. (README 4)
- [x] T-008 (data) Implement mutual Orbit request lifecycle: invite, accept, decline, remove. (README 4, original-draft 6.3)
- [x] T-009 (ui) Implement reconnect handling: restore seat when still valid; 30 second hold after disconnect. (technical-plan 3, playtest 1)
- [x] T-010 (test) Run the local playtest checks in docs/playtest.md section 1 with two isolated browser profiles and a third observer. (playtest 1)
- [x] T-011 (security-audit) Review auth and session handling for the local build: passkeys, __Host- cookie, CSRF, WebSocket checks. (technical-plan 4.1, 4.2)
- [x] T-012 (docs) Write help text for controls, seating, ordering, Orbit and safety actions. (original-draft 13.3)
- [ ] T-013 (review) Review the Phase 0 diff since the last review. Never edit. (agents/README.md)

## Phase 1 — Private pilot (planned, not started)

- [ ] T-014 (spec) Write the private pilot spec from README section 4 and playtest section 2.
- [ ] T-015 (ui) Build privacy options, safety and moderation UI, quiet table, stamp, mutual plans, small member profile. (README 2)
- [ ] T-016 (data) Implement quiet focus session with shared timer and late join. (README 3, technical-plan 3)
- [x] T-017 (data) Implement "Same time tomorrow?" meeting flow. (README 3)
- [ ] T-018 (test) Test 2, 6 and 12 concurrent clients locally. (playtest 2)

## Phase 0 — World server and playtest tasks

- [x] T-019 (world-server) Define the protocol between browser and Durable Object: movement intent, seat claim, activity actions. (technical-plan 3, 7.2)
- [ ] T-020 (world-server) Implement movement validation and instance lifecycle with comfort capacity. (technical-plan 3, original-draft 7.3, 7.4)
- [x] T-021 (world-server) Implement seat transaction and 30 second seat hold after disconnect. (technical-plan 3)
- [x] T-022 (world-server) Implement activity state and award idempotency, including Cheers stamp exactly once. (README 3, technical-plan 3)
- [x] T-023 (playtest) Run Phase 0 playtest checks and record agents/reports/playtest-1.md. (playtest 1)
- [ ] T-024 (playtest) Call a stop condition if one is hit and record it. (playtest 3)
## Homes and town NPCs (planned, not started)

- [x] T-025 (spec) Write the homes and town NPCs spec and acceptance checks. See agents/specs/homes-and-npcs.md.
- [x] T-026 (data) Implement lot data, claim, one per player, release on leave or pilot end. (agents/specs/homes-and-npcs.md 1)
- [x] T-027 (ui) Render empty and claimed lots in the town square. (agents/specs/homes-and-npcs.md 1)
- [x] T-028 (data) Implement three house blueprints: Cottage, Townhouse, Shop-house, with footprint and cost. (agents/specs/homes-and-npcs.md 2)
- [x] T-029 (ui) Blueprint picker for a claimed lot. (agents/specs/homes-and-npcs.md 2)
- [x] T-030 (world-server) Server-owned build timer and five stages with a single alarm. (agents/specs/homes-and-npcs.md 3)
- [x] T-031 (ui) Render build stages and late-joiner state. (agents/specs/homes-and-npcs.md 3)
- [ ] T-032 (data) Implement the NPC job data system. (agents/specs/homes-and-npcs.md 4)
- [ ] T-033 (ui) Render and animate NPCs from job data. (agents/specs/homes-and-npcs.md 4)
- [ ] T-034 (world-server) Gate NPC simulation to places with a player present. (agents/specs/homes-and-npcs.md 4)
- [ ] T-035 (ui) NPC interactions: talk, order, watch work. (agents/specs/homes-and-npcs.md 5)
- [ ] T-036 (data) Multi-place data files and door travel. (agents/specs/homes-and-npcs.md 6)
- [ ] T-037 (world-server) Cars and trucks as route-following NPCs. (agents/specs/homes-and-npcs.md 6)
- [ ] T-038 (test) Run the homes and NPCs acceptance checks. (agents/specs/homes-and-npcs.md 8)
