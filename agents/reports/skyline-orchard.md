# Skyline and Orchard End · 20 December 2026

The local prototype uses D-051, D-068, D-082 through D-097 and the proposals in D-098, D-099, D-100 and D-101. The new decisions await owner review. The build uses the existing free local toolchain. No deployment, external weather data or paid assets were needed.

## A two-player trip

Open [Ana](http://127.0.0.1:5173/?member=ana) and [Ben](http://127.0.0.1:5173/?member=ben) in separate windows. Keep both on the same game server.

1. Choose **Ride → Train**. Leave **From Liwasan Central** selected and choose **Orchard End · Zoo & fair**. Walk through the doors.
2. Each player loads a free Skycard if needed and taps at the gate. Board the same departure to stay together. The train stops at South Quay and then Orchard End. It takes about 32 seconds from the start of boarding at Central.
3. Exit the station. **Walk to → Canopy Zoo** leads west. Select the arch or a habitat and use the viewing action. **Walk to → Orchard Fair** leads east to the Ferris wheel, carousel, arcade and playground.
4. From Liwasan Park, try a taxi to Canopy Zoo or a shared bus to Orchard Fair. These services turn from Plaza Avenue onto the connecting boulevard, then turn onto Palm Avenue. Pick the park entrance in **Walk to** for the last few blocks.

## Changes

- The old 288 × 288 square gained a 72-tile strip on its eastern and southern sides. That adds 46,656 tiles and nine districts, for 129,600 tiles in 25 districts. There are 1,475 building footprints. The renderer retains nearby blocks and creates rail spans as the camera approaches.
- The 27 stations form one continuous line with two directions, thirteen trains, curved connections and a shared timetable. The server associates each passenger with a particular train. The farthest trip takes 26 hops or 6 minutes 56 seconds plus the initial wait. There is no express service.
- The server simulates 504 road vehicles and 308 mobile residents. Local services keep coverage on their avenues. Other drivers plan turns to actual addresses. Dispatch can divert a vehicle from a cross street. To shorten pickup times, drivers start closer together near the original shopping district and dispatch can change an available driver’s destination until they commit to a turn. The route planner uses the rectangular grid and the approach side of each curb. It does not reroute around congestion. Player rides have listed stops. Traffic may cause long waits.
- The platform clock, animal poses, daylight and weather follow city time. A day lasts four active minutes. The four-season weather sequence repeats after 16 minutes. Snow, raindrops, leaves and petals respect reduced motion. Weather is visual and has no effect on route availability. Animals animate inside their enclosures. The Ferris wheel offers a viewing action.
- Client scenery streams by viewport. The server still simulates the entire city and sends full town frames to the two local clients. Larger groups and physical phone performance remain unverified.

## Verification

The browser check originally navigated to the zoo when the market moved in the menu. It now looks up the stall by name. A second check found the station wait drifting under load. The live host now samples train dwell windows using elapsed time and caps physical catch-up to avoid accumulating a backlog. The street simulation can slow on an overloaded host. The clock pauses for an empty city and live ticks account for up to 30 seconds after a stall.

All 104 automated tests passed. They cover every ordered station pair, route continuity, shared train travel across a bend, turning into both destination curbs, intersection clearance, a delayed host, walking to exhibits and the seasonal cycle.

The first two-player socket run passed all ten checks, including a shared bus from Liwasan Park to West Station, co-presence, privacy, seating, reconnection and construction. Chromium reached South Quay by train, walked to Orchard Fair, visited the pandas, and passed desktop and phone-sized input and market checks. Visual review found that nearby animals faded with scenery. The renderer now draws the pen behind its visitor at full opacity and puts evening lights on a separate layer. The client production build and the 101-entry decision check passed.

After the pickup and lighting changes, the isolated Chromium check passed again. It sampled spring sunrise, summer rain, autumn sunset and winter snow at the fair with a test-only clock for visuals. Boarding and travel used the server clock. On the repeat socket run both clients saw the same world but their shared bus timed out before boarding. The next fleet revision needs to check this route again.
