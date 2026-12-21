# Weather and commutes · 21 December 2026

This local build relies on D-051, D-068, D-082 through D-100 and the new proposals D-102 through D-104. D-102 supersedes the accelerated four-minute calendar in D-101. The proposals await owner review. No deployment, paid tools or external weather service were used.

## How to see the changes

Open [Ana](http://127.0.0.1:5173/?member=ana) and [Ben](http://127.0.0.1:5173/?member=ben) in separate windows on the same local server.

- Choose **Calls → Watch a driver**. The camera follows an existing owner in traffic. **Next driver** and **Back to me** let you switch views. Try **Walk to → Hotel parking** or **Garden house** to see the entrances from the street.
- Choose **Walk to → West General Hospital** or **East General Hospital**. A bicycle collision on a serviceable street generates an incident. Open **Calls** and use **Report now** or let a witness report it. A crew leaves a hospital bay, a medic attends on foot and the patient rides to an emergency department. The ambulance parks after handoff.
- A fresh world starts at 08:00 in March. At one game hour per active minute, drizzle starts two minutes later and heavier rain starts four minutes after launch. Both players see the same time and weather. Midnight advances the month. Winter runs from December to February, spring from March to May, summer from June to August and autumn from September to November.

## What is simulated

The year runs for 288 active minutes. A temperature curve and a repeating forecast determine what falls. Water and snow accumulate, drain and thaw. The streets retain up to 28 mm of water equivalent as snow. Grip affects acceleration, braking, turning and the space between vehicles. Walkers slow on wet or snowy ground. The water balance is common to the city. Scenery blocks provide puddle patterns, snow masks and changing foliage. Tire spray follows speed. The effects approximate driving conditions without a fluid solver, per-street drainage or an external live forecast. Reduced motion keeps the ground effects and disables particles.

The city has 308 roaming citizens and 256 additional private drivers. Their cars have eight shapes and forty body and paint combinations. 168 drivers have workplaces on another avenue. The fleet has 628 vehicles including parked vehicles and four on-call ambulances. The 217 entrances include the hospital bays. Private and underground parking operate at the entrances. Underground floors and hospital interiors cannot be explored. Finished player houses have an automatic owner-operated door. Private driving is for residents. Players travel by taxi, bus and rail.

Drivers follow walkable paths from the building to the garage. A departing car waits for a safe merge. Cars turning across the opposite lane reserve the driveway. An earlier version waited for oncoming traffic even when parking on the near side. A queue then blocked other journeys. The revised rule protects crossing vehicles without holding up a near-side turn. Congestion and long pickup waits remain possible. There is one winding rail line for all 25 districts and no express route.

## Verification

The 109 automated tests passed, including the calendar, melt and drainage, grip, a private round trip, two hospital approaches, street clearance and rail coverage. The local socket playtest passed all ten checks, including the shared bus that had timed out on a previous run, seats, privacy, reconnection and a house build. The last changes to driver walking and the follow camera are covered by the automated and browser checks respectively. The browser uses an isolated test world, with a test-only clock for seasonal screenshots. The live game uses server time. Phone checks use a small Chromium viewport. Physical phone performance and larger groups remain unverified.
