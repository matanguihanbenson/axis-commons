# Liwasan pixel city · 20 December 2026

This local build relies on D-051, D-068, D-082 through D-086 and the updates D-087 through D-090. All new decisions are pending owner review. No deployment or new service fees.

## Try it

Run `npm run dev`. Open the printed local URL with `?member=ana` and `?member=ben` in separate windows. For the current session, a separate preview and world on loopback ports 5175 and 8085 keep the earlier connected preview available.

- Click a citizen, wave or select a storefront. Visit Liwasan Mall to change outfits and try a round at the arcade. Use **Walk to** for a landmark, then press **E** or choose the action. The twelve stalls share a four-ticket allowance per player.
- Use **Calls** to watch street events and **Next call** to cycle through them. A cyclist or bag thief has to meet a pedestrian before a report. An upstream vehicle has to be available. Follow a cab or an ambulance to its second stop. Press **Escape** or × to return.
- Follow the station tracks, visit the fair or cross the inlet. The camera follows your character. The plus and minus controls change the scale.

## What changed

The earlier painted artwork and linear sampling lost the original pixel edges. This version uses nearest-neighbor textures, hard alpha silhouettes and fixed-resolution frames. The two original bases supply all walking animations. Clothing, work gear, skin tones, hair and accessories are assembled by identity. The [asset record](../../web/public/assets/city/README.md) includes the built-in image generation prompts for the five new sheets.

The v5 map has six avenues and two cross streets. Both axes carry two-way traffic. Each junction has timed signals and waits for vehicles already inside to clear. Off-screen traffic continues to run. The station bus enters its bay for an actual commuter.

## Checks

- 85 tests cover movement and recovery, purchases, wardrobe variety, dispatch, rider continuity, two-axis intersections, the terminal, bridges and market access.
- Seven multiplayer checks cover independent joins, seating races, private chat, Cheers, Orbit, reconnects and house construction.
- The isolated browser script runs at 1280 × 800 and 360 × 720. It verifies a ground click, keyboard tap, stall arrival and purchase. Desktop adds a street call, a fountain wish and Kape entry and exit. Captures go to `dist/checks`.
- The web build and decision log are checked separately.

## Boundaries

The two clients share player movements, jobs, outfits, purchases and café rules through the local server. Street calls, passing residents, lighting, mini-games and exploration state are per browser. The eight routes repeat. The city has boundaries, cars stay on their street, and Kape is the only indoor scene. Some landmarks offer a short outdoor action or information. The browser tests use emulated viewport sizes and do not establish frame rates on physical devices.
