# Skycard, street services and the wider region · 20 December 2026

This local build relies on D-068, D-082 through D-093 and the changes in D-094, D-095, D-096 and D-097. The new decisions are pending owner review. The work uses the existing free toolchain with no deployment or paid services.

## Start and play

Use `npm run dev` and keep the two bookmarks for [Ana](http://127.0.0.1:5173/?member=ana) and [Ben](http://127.0.0.1:5173/?member=ben). A successful server rebuild resets in-memory visits and cards on the local game server at port 8080.

- **Ride → Train → Liwasan Central → South Quay** walks to the ticket hall. Choose **Load +5 free** and **Tap card · 1 credit**. Wait on the platform, ride and choose **Exit station** in the destination hall. The counter, gate and street exit are also clickable.
- Choose **Ride → Bus** together for a shared pickup or **Ride → Taxi** for an individual cab. Watch westbound buses pull into the Station Row terminal and taxis pause at the rank on the park's south side.
- **Walk to** lists the new districts. Select a mobile resident and **Find apartment** to walk to the entrance of their building.

## Implementation

The 288 × 288 region has sixteen districts. The renderer prepares nearby 8 × 8 blocks before they enter the viewport and drops distant ones. Paths and collisions use a complete map. The three original rail stops have entrance buildings and shared interiors. Commuters visit the counter when needed and keep their identity through the gate and journey. Card balances are private. Cancelling or disconnecting before boarding restores the fare.

The town has 143 mobile residents and 340 vehicles. Each resident has a unit in an apartment building. A trip home ends with time spent indoors. Vehicles start at staggered positions in a running service. At the end of a road they pause in a land depot and rejoin the opposite lane with the same identity. Buses and ambulances use frame-specific wheel alignment. Crossing checks include the vehicle's full length and the queue beyond the stripes.

## Scope

The rail line serves the western part of the original district. Other districts are reachable on foot, with regional bus links on the east-west corridor. Road vehicles stay on their assigned street. Turnarounds happen inside covered depots. Apartment entrances are reachable and units are simulated. Apartment interiors are outside this build. The region is finite. Collision data, textures and the simulation remain loaded and town updates still send full frames. Measure bandwidth and physical-device performance before expanding beyond local play.

## Verification

The client build and decision check passed. All 96 automated tests passed, covering reachable homes, pickup points and district centers, viewport margins, release of distant blocks, terminal and rank stops, queue clearance, NPC card reuse, payment checks, refunds and reconnection. A regression test caught a bus creeping over the crossing margin as it stopped. The fix keeps the stop line active until the far side is clear. An additional 150-second traffic simulation exposed short stops on the stripes after signal changes. Signals now protect the upstream crossing and wait for committed traffic. Drivers wait inside their depot for a safe space beyond the first crossing. The test also checks for conflicting vehicles inside the junctions. It caught a bus leaving a short depot approach on red. The depot now waits for its signal before releasing that vehicle.

In a separate seven-minute simulation of traffic without riders or pedestrians, all 340 vehicles reached a depot. At 100 ms intervals there were zero observed junction conflicts and zero vehicles yielding at under 0.03 tiles per second across the crossing margin. These measurements cover the tested traffic pattern. They do not guarantee every combination of player movement and dispatch.

Chromium passed the desktop station trip, cross-district walk into Orchard End and phone-sized control and purchase checks. The local socket playtest passed 10 of 10 checks, including matching city updates and a shared bus trip for Ana and Ben. Running the simulation, browser and socket suites concurrently had caused timeouts on this machine. The successful runs were sequential. Both local player links returned HTTP 200.
