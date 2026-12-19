# Homes and town NPCs

Source: docs/original-draft.txt sections 5.6 and 6.1, docs/technical-plan.md, agents/specs/phase-0-pilot.md, DECISIONS.md D-017, D-037, D-038, D-043. Proposed, unbuilt.

## Scope

- Empty lots in the town square become buildable sites.
- A player claims one lot and picks a house style from a small set of blueprints.
- A server-owned timer builds the house in one hour, in five visible stages.
- NPC crews (architect, engineers, construction workers) build it, visible to other players in realtime.
- The same NPC machinery serves the cafe (barista, waiter, server, cashier).
- Places can be added later as data files; only the place a player stands in is simulated and drawn.

## 1. Lots

- The town square already has empty lots drawn on the map (D-043). A lot is a fixed set of walkable tiles marked as a build site in the map data.
- A player claims a lot by standing next to it and using the "Claim lot" action. The server checks the lot is free and that the player has no other lot.
- One lot per player. A player with a lot cannot claim a second.
- An empty lot looks like bare ground with a faint outline and a "Claim lot" prompt.
- A claimed lot shows the owner's name and a build site marker. It no longer offers "Claim lot".
- If a player leaves the pilot, their lot is released and returns to empty after 14 days without a visit. This matches the retention window in rules.md section 14.
- When the pilot ends, all lots return to empty. Lots are not owned property. See original-draft 5.6.

## 2. House blueprints

- Three house styles to start: Cottage, Townhouse, and Shop-house.
- Each blueprint is a named record with a footprint (width and height in tiles) and a cost.
- Cost in the pilot: free. See decision D-044. The pilot is ₱0 with no payments, and original-draft 5.6 excludes economy simulation. Charging in-world coins would need earning and spending rules that are out of scope.
- The chosen style is stored as a blueprint id on the house record in SQLite (house.styleId). The lot record stores the owner and the house id.

## 3. Build stages, server-owned

- Total build time: one hour. Five stages: foundation, frame, walls, roof, finishing.
- Each stage lasts 12 minutes. The server holds the stage start time and advances on a single alarm.
- Stage 1, foundation: a flat slab appears on the lot. Two construction workers carry materials to the site. One engineer checks the ground.
- Stage 2, frame: a wooden frame rises. Two construction workers lift beams. The architect measures and marks.
- Stage 3, walls: wall panels fill in. Construction workers carry panels. The engineer fixes them in place.
- Stage 4, roof: the roof is placed. A crane lifts roof parts. Two construction workers guide them.
- Stage 5, finishing: doors, windows and paint appear. The architect does a final check. Workers tidy the site.
- The timer runs on the server. Every player in the square sees the same stage at the same moment.
- The build continues while nobody is watching. The server alarm fires on time.
- A late joiner receives the current stage and the time left in it when they enter the square.
- If the server restarts, the house state (stage and stage start time) is read from SQLite and the build resumes. No stage is skipped or repeated.

## 4. NPC crew

- NPCs use one general system. A job is data: role name, home place, what it carries, where it walks, what it says, and what it does on a loop.
- The same machinery runs cafe NPCs with different data. Roles: barista, waiter, server, cashier.
- Cafe NPCs take orders, carry trays, serve at tables, and work the counter.
- A player can still take a seat and order. An NPC never blocks a seat or an order.
- NPCs stay cheap in two ways:
  - Only places with at least one player present are simulated.
  - Only visible actions are sent to players in that place.
- An empty place has no NPCs running and sends nothing.

## 5. Interactions

- A player can talk to an NPC, order from an NPC, and watch an NPC work.
- An NPC can never take real money. An NPC can never unlock real features.
- Refusal lines follow the plain style in rules.md section 25. Examples:
  - "I cannot take money."
  - "That is not something I can do."
  - "I can only help with orders here."

## 6. Multi-place world later

- Places are added as data files. A zoo, an amusement park, and another city each become a new place file without changing the core.
- Travel between places uses doors: a bus stop, a train station, or a road edge.
- Cars and trucks are NPCs that follow a route between places.
- The current zone model is the starting point: town square and cafe. See D-038.
- Only the place a player stands in is simulated and drawn. Other places send nothing.

## 7. Conflicts to settle

### D-044 Lot cost

- Option A, free: matches the ₱0 pilot and keeps economy simulation out of scope. Trade-off: no spending loop.
- Option B, in-world coins with no real value: adds a small earning and spending loop. Trade-off: needs coin balance and earning rules not in the pilot.
- Recommendation: Option A, free. Reason: the pilot has no payments and original-draft 5.6 excludes economy simulation. Needs benny's yes.

### D-045 How many houses at once

- Decision: only the empty lots already drawn in the town square. One house per lot. No new lots are created during the pilot. The maximum number of houses equals the number of lots in the map data.

### D-046 Two players want the last lot

- Decision: the first valid claim wins. The server transaction checks availability and duplicate action ID. The loser sees "That lot is no longer available." and can pick another lot.

### D-047 Is a built house private, shared, or public space

- Decision: a built house is shared public space during the pilot. Any player in the town square can see it and enter its doorway. There is no owner-only control in the pilot.

## 8. Acceptance checks

- A player claims a free lot. A second player sees it claimed and cannot claim it.
- A player with one lot cannot claim a second.
- A player picks a blueprint. The style is stored and shown to a late joiner.
- After 12 minutes the stage advances. Both players in the square see the new stage at the same moment.
- A player who joins at minute 30 sees the current stage and the time left.
- After a server restart the build resumes from the stored stage and time.
- A cafe NPC takes an order, carries a tray, and serves at a table. A seated player can still order.
- An NPC runs only in a place with a player present. An empty place sends no NPC actions.
- A player travels through a door to another place. Only that place is simulated and drawn.