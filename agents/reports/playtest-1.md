# Playtest 1

- Date: 19 December 2026
- Base commit: e953d07
- Command: `npm run playtest:local`

Automated local playtest over real WebSocket connections with three clients: Ana, Ben, and an observer. The local server runs with `SEAT_HOLD_MS=100`.

| # | Check | Result | Note |
|---|-------|--------|------|
| 1 | Enter separately and find the cafe | Pass | Both clients saw each other; observer saw 3 people; solo activity returned ok. |
| 2 | Click the same chair simultaneously | Pass | One claim won, the other was refused; an alternative seat was taken; retry did not duplicate. |
| 3 | Sit together, order and exchange a sentence | Pass | Both drinks were delivered; seated clients received chat; observer received no table text. |
| 4 | Choose Cheers together and retry | Pass | Both earned the stamp once; retry was refused; reconnect restored the stamp. |
| 5 | Invite to Orbit, accept and reconnect | Pass | Mutual relationship survived reconnect; declined request disappeared without a notification. |
| 6 | Disconnect during coffee | Pass | Seat was reclaimed inside the hold, taken after expiry, and the previous occupant could not displace. |

All 6 checks passed. Core tests: 28 passed, including eight-direction, pathfinding, avatar, two-place movement, and meeting plans. `npm run check:decisions`: 35 entries.