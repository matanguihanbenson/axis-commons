import { halls } from "./city/station.js";
import { createCafeMap, createTownSquareMap } from "./map.js";
import { createTestMembers, InMemoryStore, type MemberRecord } from "./store.js";
import { World } from "./world.js";

export function createTestWorld(now=()=>Date.now(),seatHoldMs=30_000,buildStageMs?:number) {
  return createWorld(createTestMembers(),now,seatHoldMs,buildStageMs);
}

export function createWorld(
  members: MemberRecord[],
  now: () => number = () => Date.now(),
  seatHoldMs = 30_000,
  buildStageMs?: number
): {
  world: World;
  store: InMemoryStore;
  map: ReturnType<typeof createCafeMap>;
} {
  const cafeMap = createCafeMap();
  const townSquareMap = createTownSquareMap();
  const maps = new Map([
    [townSquareMap.id, townSquareMap],
    [cafeMap.id, cafeMap], ...halls()
  ]);
  const seats = [...cafeMap.seats.values()].map((seat) => ({
    id: seat.id,
    tableId: seat.tableId,
    position: { ...seat.position },
    occupant: null,
    heldFor: null,
    heldUntil: null
  }));
  const store = new InMemoryStore(members, seats);
  const world = new World(store, maps, now, seatHoldMs, buildStageMs);
  return { world, store, map: cafeMap };
}
