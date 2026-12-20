# Local proof controls

Walking: press Tab until the world canvas is focused, then hold an arrow key or WASD to keep walking. The keys follow screen directions in the isometric town. Release a key to finish the tile you are on. Press Space or use Stop to halt. A short key press still completes one tile. Walking follows a relaxed pace of about 0.9 m/s, and diagonal steps take longer than straight steps. Click or tap a walkable tile to choose a path. The 48 × 48 town has four long streets, four commons and thirteen shops. Roads block walking except at marked crossings. Walk through the cafe doorway at the central plaza to enter the cafe interior. Other shop doors are closed for now.

Avatar: everyone currently uses the same animated female base walk-cycle sprite. A local preview appears at the town-square spawn immediately; after joining, movement follows server-accepted positions and paths. Character selection and customization are deferred; the male base is kept in the organized assets for later.

Traffic: taxis and ambulances use the imported directional movement spritesheets on two opposing lanes along all four avenues. Cars stay clear of the yellow center marking, use different speeds, and slow for people on marked crossings. Traffic remains decorative and does not affect player collision or movement. Reduced-motion mode freezes the cars. The touch joystick uses the same paced movement as the keyboard.

Sitting and standing: click a chair next to you to sit. Click your own seat to stand up. A held seat is reserved for 30 seconds after you disconnect.

Town NPCs: the town is staffed by NPCs who follow short repeating loops. In the cafe, the barista pulls coffee with a puff of steam, the waiter carries a cup from the counter to a table and sets it down, and the cashier stands at the till. In the town square, the taxi driver drives the taxi route, construction workers swing hammers at build sites, and the architect and engineer walk up to a claimed lot and look at a plan. NPCs only move where a player is present and pause when a place is empty, so the pilot stays cheap. Everyone in the place sees the same NPC at the same tile and step; a late joiner gets the current NPC state at once.
1. Walk up to the cafe to see the barista, waiter and cashier at work.
2. Walk around the town square to see the taxi driver, construction workers, architect and engineer.
3. NPCs never walk through walls, tables or counters, and only the taxi driver stands on the road, inside the car.
4. NPCs use the same tiles and step timing as players.

Homes: build a house on an empty corner lot in the town square.
1. Stand next to an empty corner lot and open Menu.
2. Pick the lot in the Lot list and press Claim lot. Each player can claim one lot. The first valid claim wins; a second claim on the same lot is refused with "That lot is no longer available."
3. After claiming, the blueprint picker shows Cottage, Townhouse and Shop-house, each with a pixel preview and a name line. Press Build this on the style you want.
4. The server builds the house for one hour in five 12-minute stages: foundation, frame, walls, roof and finishing. The lot shows the current stage and the minutes left. A late joiner sees the current stage and the time left at once.
5. When the build finishes, the stage art is replaced by the finished house in the chosen style, with the owner's name. The house is shared public space.
6. If a player does not visit for 14 days, their lot becomes empty again. All lots become empty when the pilot ends.

Ordering and Cheers: while seated, use the order drink control. After both people at a table have ordered and chosen Cheers, each earns one first-round stamp. Choosing Cheers again does not add a second stamp.

Table chat: messages sent at a table reach only the people seated at that table. An observer who is not seated does not receive table text.

Wave: use the wave control to send a short greeting to nearby people. A person alone sees a solo activity prompt.

Orbit: use the invite control to invite another person. They can accept or decline. Accepting creates one mutual relationship for both. A declined request disappears and sends no rejection notice.

Plans: after two mutual Orbit members share a table, use Same time tomorrow? to propose a morning, afternoon or evening slot. The partner can accept or decline. An accepted plan appears in the Plans area for both and can be cancelled by either side.

Reconnect: if you disconnect and return within 30 seconds, you can reclaim your seat. After that, another person can take it and you cannot displace them. Earned stamps are restored on reconnect.
Controls on phones and full screen: the game fills the screen. Use the Menu button in the top-left corner to open the controls drawer; use Close or Escape to return to the game. Use the Full screen button in the top-right corner where the browser supports it. On touch devices, a virtual joystick appears in the bottom-left safe area; drag it to steer in any of eight directions and release to stop. Tap a walkable tile to walk there. The joystick does not block taps outside its circle. All actions remain in the controls drawer, with 44px targets. Chat input opens the on-screen keyboard; the layout stays fixed to the viewport.
