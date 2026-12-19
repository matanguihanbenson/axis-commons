import { createCafeMap } from "./map.js";
import { createTestMembers, InMemoryStore } from "./store.js";
import { World } from "./world.js";

export function createTestWorld(now: () => number = () => Date.now(), seatHoldMs = 30_000): {
  world: World;
  store: InMemoryStore;
  map: ReturnType<typeof createCafeMap>;
} {
  const map = createCafeMap();
  const seats = [...map.seats.values()].map((seat) => ({
    id: seat.id,
    tableId: seat.tableId,
    position: { ...seat.position },
    occupant: null,
    heldFor: null,
    heldUntil: null
  }));
  const store = new InMemoryStore(createTestMembers(), seats);
  const world = new World(store, map, now, seatHoldMs);
  return { world, store, map };
}