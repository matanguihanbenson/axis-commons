# Local proof controls

## Play with a saved account

1. Stop the Node and Vite demo with Ctrl+C in its terminal if it is running. From the project root, run `npm run play` in a private terminal. The bundled game, Worker, WebSocket and SQLite storage run on this PC. The launcher prints two private single-use invites. Unused invites expire after 24 hours or when the launcher exits.
2. Open [http://localhost:5173](http://localhost:5173) on this PC. Keep using this hostname for your passkey. For a second player, use a separate browser profile with its own cookies and the other invite. A second tab using the same account replaces its first game connection.
3. Choose **Sign up with an invite**. Choose your look, a unique username and an optional public character name. Without a character name, other players see the username. Use fictional names. Paste one invite and approve the passkey prompt. Store both recovery codes privately before entering town.
4. Open **Menu** and find **Account**. Use **Edit character** to change your look, **Add another passkey** to register a spare, or **Sign out** on a shared computer. To return, select **Sign in with a passkey**. If you lose all keys, choose **Recover account** and enter one recovery code. Save the replacement codes. Previous keys, sessions and codes expire.
5. Keep `.local/accounts` private and intact. Restart with `npm run play` and sign in to the same account. Existing players do not need a new invitation. These local accounts and saves stay on this PC. They are separate from the fictional demo profiles and from any future online pilot.

The server saves confirmed appearance changes and game progress automatically. It checkpoints completed movement about every 30 seconds during active play and on disconnect. A crash can lose the most recent steps. A trip in progress resumes from a safe return point.

## Your first Kape shift

1. Join Liwasan with two different accounts or use the [demo profiles](#explore-together). Each player chooses **Jobs → Walk to Kape → Clock in**. You can also press **J** while focused on the world or click the café counter. Stand up first if seated.
2. Wait for a regular to approach, check their name, then choose **Take order**. The same ticket appears for both workers. One can choose the pastry while the other starts the espresso. Both workers can use either station. If you play solo the cashier takes care of the pastry.
3. Choose **Stop shot** after at least one second. Aim for 1.8 to 3.9 seconds for a golden shot. Add the highlighted ingredients in order and serve the named customer. You can correct a wrong choice without losing your work.
4. Each worker who helped and is still on shift gets **120 coins and 20 XP**. Earn 25 extra coins each for teamwork, 30 for a golden shot and 20 for finishing within a minute of arrival. You can take longer and still get paid. Choose **Clock out** when done. An unfinished order clears when the last worker leaves or the host restarts.
5. Open your balance or **Wallet** to check recent activity, promotion progress and five achievements. Promotions at 60, 160 and 360 XP unlock more recipes. The café has eight regulars. Their orders reflect personal preferences, breakfast time and the weather.

### Decorate your apartment

Start with 2,500 fictional coins. **Shop** opens the Habi Home catalog. Select a piece and confirm its price to buy it once. **Bag** lists your items and where they are placed. Coins stay on your profile and have no cash value. Market tickets and the visit-only market bag are separate.

Exit the café. On the street choose **Bag → Find a nearby apartment**. In the lobby use **Leasing desk → Get key** for a free apartment. Take the **Elevator** to your marked floor, **Unlock** your unit and choose **Decorate**. Select a piece, then a compatible spot. When you replace something, it stays in your bag. **Pack away** removes a placed item. The layout belongs to you and follows you if you change apartments.

The host saves completed orders, purchases and placements immediately. Account mode uses local SQLite. The demo keeps these items and earnings in `.local/life.json`. The two modes have separate profiles. To run the isolated two-player browser check with test accounts, use `npm run test:life`.

## Explore together

Start `npm run dev` from the project root. Open [Ana](http://127.0.0.1:5173/?member=ana) and [Ben](http://127.0.0.1:5173/?member=ben) in separate windows. Keep using port 5173. Client edits reload there. A successful server rebuild restarts the in-memory game on 8080. The local test world uses fictional profiles. Open the upper-right city map with **M** and your phone with **P**. Refreshing starts a new visit. The host restores saved cars and room keys after a restart.

Click or tap the ground. Dots trace the accepted route and a ring marks the destination. Pick a new destination while walking to change course at the next tile. The server routes around buildings and sends you over marked crossings. Tapping a blocked spot looks for nearby open ground.

Tap an arrow or WASD for one step. Hold to keep walking. Keys follow the screen. Press Space to finish the current step and stop. Close the controls with Escape to focus the world again. Drag the joystick on a touchscreen.

Zoom with + or −. Select any storefront, tree, lamp or landmark to walk over. Use the displayed action or press E. You can play at the arcade, change outfits at the mall, light up the stage, make a wish or water flowers. Click a resident to talk or wave back. Kape has an indoor café and an Exit café button. Other businesses offer outdoor interactions.

## Market and traffic

Click a stall canopy. Once you arrive, select **Buy** or press E to spend one free park ticket. Each visit starts with four. Open **Menu → Market bag** to see your items. They stay private for the visit and have no real-world value.

Choose **Menu → City news** to follow a taxi request, theft, bicycle accident or bus journey. Choose **Next call** to switch, **Report now** during an incident. Escape or × returns the view to your character. Both players see the same residents, incidents and vehicles. A quiet street can have no calls. Cars yield near marked crossings. They cannot hit your character. Reduced motion limits decorative effects while journeys continue.

## Ride together

Press **P** or select **Phone**, choose **Taxi** or **Bus**, search for a place, select it, then choose **Book taxi** or **Call a bus**. The driver comes to your current street. If you're inside a park, in a pedestrian area or on a crossing, your character automatically walks to a nearby safe curb. The driver waits for you there. You can close the phone and select **Track** to see the driver again. Cancel while waiting. Boarding and the final walk from the drop-off happen automatically.

Open **City map** in the upper right or press **M**. The overview shows all 25 districts and the rail line. Click or tap to pin a destination. The blue dot is you, yellow is the driver, P is the meeting point and the red flag is the destination. **Local view** follows your trip. The place search also works with the keyboard. Drivers cannot stop inside parks, in driveways or on pedestrian crossings, and a trip too short for a safe drive may be declined. Long trips in traffic can take several minutes. No money or park tickets are required.

- Liwasan Central is west of the park, across the boulevard beyond Market Street. Choose **Phone → Rail** or click the station sign. Inside, choose **Load +5 free** to walk to the counter. Choose your destination and **Tap card · 1 credit** to walk to the turnstile. You can also click the counter and gate directly. Your Skycard starts empty. A load adds five credits when you have fewer than five. After tapping, follow your character in the numbered lift and onto the platform. The train boards you automatically when its doors open. You take the lift down to the hall at the other end. At your destination, choose **Exit station**. Trains serve 32 stations on a continuous loop. The gate picks the quicker direction for your destination. Use the departure station selector above the route list to change where you board. Most stops are 16 seconds apart. The northern express link between North Cape and North Gardens takes 80 seconds. The time beside each line shows seconds until boarding, measured from now. If you miss a train while walking, you wait for the next one.
- Players near the same curb can share a bus toward a common destination. Cancelling a platform wait refunds your train fare.
- Taxis serve one booking each. Find the signed taxi rank on the south edge of the park. Traffic and demand affect pickup times. Police and ambulances respond to incidents.

For the parks, choose **Phone → Rail → Liwasan Central → Orchard End**. After leaving the station, follow the path west to Canopy Zoo or east to Orchard Fair. Select either entrance arch to choose an attraction. A taxi or bus can also take you to either park.

The clock below the location shows the time, light, month, season and weather. One active minute is one game hour. Each game day represents one month. Winter runs from December through February, spring from March through May, summer from June through August and autumn from September through November. A full cycle takes 4 hours 48 minutes of active play. A fresh world starts in March at 08:00. Look for drizzle at 10:00 and rain at noon. Snow builds up over time and melts as conditions warm. Reduced motion suppresses falling particles and tire spray.

Choose **Phone → Taxi → West General Hospital** or **East General Hospital** to find the emergency bays. If a bike collision appears in **Menu → City news**, choose **Report now** or wait for a witness. Ambulances stay parked between jobs. A crew collects the patient and takes them to a receiving ward.

Use **Menu → City news → Watch a driver** to follow a private car. Choose **Next driver** to switch cars or **Back to me** to return. Look for **P ↓** near apartments and hotels. Residents walk to their cars, drive to work and return. Select a private car to check its model and destination. Its driver owns the car. You can still book taxis, buses and trains through **Phone**. At a finished player home the garage door opens when the owner approaches and closes when they leave.

The town clock pauses while everyone is away. Disconnecting while waiting releases that booking. A reconnect during the trip restores your ride or places you at the destination if the vehicle has already arrived.

The town staff and café workers share a server clock. Jobs pause in empty places. People at the clinic, stalls and station wear distinct outfits. The café has a barista, cashier and waiter.

## Meet at a table

Stand next to a chair and click it, or use Menu and select the seat. Click your own seat or choose Stand up to leave. A held seat is reserved for 30 seconds after disconnecting.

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
Choose **Menu → Full screen** where the browser supports it. Close the menu with Close or Escape. Touch players can drag the joystick in eight directions and release it to stop. Open the menu for social and home controls.

## Drive and park

1. In town choose **My car**, pick a hotel or apartment entrance and choose **Enter B1**. You can also click the blue P sign. Press **E** at the building door to visit its lobby.
2. At the B1 lift, choose a model and paint. **Claim free car** gives the current test profile one vehicle. The only save file for this feature is `.local/cars.json` on the local game host. It holds the model and a parking address for each owner. The isolated test world uses separate in-memory records.
3. Click your car or choose **Get in** to walk to its door. Choose a connected destination, then **Drive**. The car waits for a gap, climbs the ramp and follows the selected route. You can cancel while waiting in B1.
4. Use **W/S** or the up and down arrows to change speed. **Space** brakes for up to 4.5 seconds. Change speed to release it early. **A/D** or left and right reroute at the next available junction toward an open garage in that direction. The destination changes on the driving panel. Touch controls do the same. Lane assist handles signals, pedestrians and traffic queues.
5. At the next B1, pick an open number. After 45 seconds without input the host parks for you. **Get out**, walk to the lift and press **E**, or use the lift button to walk there. Select **Lobby** or your floor in the elevator. **Street exit** returns to the sidewalk by the ramp.
6. To return later, open **My car** in town and choose **Find my car**. A host restart restores the saved parking location. A drive in progress is not saved mid-road.

The browser test `npm run check:browser -- --garage` exercises the full trip. Append `--phone` for a 360-pixel viewport. Run `npm run playtest:local -- --cars` to check shared parking and the moving car with two independent socket clients.


## Apartments and hotels

- Click the building or press **E** by its door. Search for **My apartment** or **My hotel** on your phone to book a trip to a saved address. Without a key, the nearest property of each kind is listed.
- After parking, get out and choose **Elevator** in B1. Pick **Lobby** to get a key. If you already have a key here, a star marks your floor and you can go straight there.
- At **Leasing desk** or **Reception**, choose a vacant unit and select **Get key**. Apartments have five residential floors, hotels have seven guest floors and each floor has four numbered doors. One free apartment and one hotel stay can be active per profile. Keys last until you return them at the original desk. Confirming a return makes the room available to others.
- Take the elevator, walk to the door marked **Your key** and press **E**, click it, or use **Unlock**. Walk around the room, switch the lamps or change clothes. Choose **Hallway** and use the elevator to return to the lobby or B1.
- Lobbies and corridors are shared. Room entry requires the matching local profile's key. Like the car records, keys are saved only on the local host in `.local/room-keys.json`. The two browser test profiles are selectable by name and are intended for local testing.

## Neighbors

Apartment residents occupy real units. Drivers leave a reserved car in B1, walk to the lift and head to their own floor. Pedestrians enter through the lobby. The same people can appear on both screens in a shared hallway. Their windows light only while they are home and awake after dusk. Player room activity stays private.

## Pearl Beach

Press **P**, search for **Pearl Beach**, then choose a taxi or bus. Your driver stops at a nearby curb and you walk the remaining distance automatically. The white-sand shoreline runs the length of the south coast. Follow the promenade to the food carts or walk along the surf. Select a beach umbrella and choose **Watch the waves**. Press **M** to see the beach and train stations.

Trains, taxis and buses run day and night while the local world is active. Transit depots are open vehicle bays. Use the phone for a street pickup, or enter a station with your Skycard. Watch the doors slide or swing open when the vehicle stops.

## City lights

Streetlights and illuminated windows start fading in at 17:12 and reach full strength at 18:30 on the city clock. They fade out from 05:48 to 07:00. The market, fountain, train cabins, station, headlamps and tail lamps light up after sunset. Rain adds reflections beneath the streetlights. Both players use the same clock.

Run `npm run playtest:local -- --rooms` for the two-player room checks. The isolated browser tests support `--rides`, `--building`, `--garage`, `--coast` and `--night` after `npm run check:browser --`. The nighttime check samples evening weather without changing the running city's time.
