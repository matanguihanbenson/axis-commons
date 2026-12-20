import type { ClientEnvelope, Direction, Point, ServerResult } from "../protocol.js";
import { isWalkable, manhattan, findPath, getExit } from "./map.js";
import type { TileMap } from "./map.js";
import type { HouseRecord, LotRecord, WorldStore } from "./store.js";
import {
  completedWalkSteps,
  elapsedWalkStepMs,
  totalWalkDurationMs,
  walkStepDurationMs
} from "./movement.js";
import {
  BUILD_STAGES,
  BUILD_STAGE_MS,
  LOT_RELEASE_MS,
  LOT_SPECS,
  findBlueprint,
  findLot,
  isNextToLot,
  stageRemainingMs
} from "./homes.js";
import {
  NPC_JOBS,
  stepDurationMs,
  isNpcStepWalkable,
  type NpcState
} from "./npcs.js";

const SEAT_HOLD_MS = 30_000;
const FIRST_ROUND_STAMP = "first-round";

function ok(data?: unknown): ServerResult {
  return { ok: true, data };
}

function fail(message: string, code = "refused"): ServerResult {
  return { ok: false, code, message };
}

function directionDelta(direction: Direction): Point {
  switch (direction) {
    case "up":
      return { x: 0, y: -1 };
    case "down":
      return { x: 0, y: 1 };
    case "left":
      return { x: -1, y: 0 };
    case "right":
      return { x: 1, y: 0 };
    case "up-left":
      return { x: -1, y: -1 };
    case "up-right":
      return { x: 1, y: -1 };
    case "down-left":
      return { x: -1, y: 1 };
    case "down-right":
      return { x: 1, y: 1 };
  }
}

export interface MoveValidation {
  ok: boolean;
  message?: string;
}

export function validateMove(
  map: TileMap,
  current: Point,
  next: Point,
  lastMoveAt: number | undefined,
  now: number,
  occupied: Set<string>,
  previousStepDurationMs?: number
): MoveValidation {
  if (!isWalkable(map, next)) {
    return { ok: false, message: "That move is not allowed." };
  }
  const dx = Math.abs(next.x - current.x);
  const dy = Math.abs(next.y - current.y);
  if (Math.max(dx, dy) !== 1 || (dx === 0 && dy === 0)) {
    return { ok: false, message: "That move is not allowed." };
  }
  const diagonal = dx === 1 && dy === 1;
  if (diagonal) {
    const sideA = `${current.x + (next.x - current.x)},${current.y}`;
    const sideB = `${current.x},${current.y + (next.y - current.y)}`;
    if (
      occupied.has(sideA) ||
      occupied.has(sideB) ||
      !isWalkable(map, { x: current.x + (next.x - current.x), y: current.y }) ||
      !isWalkable(map, { x: current.x, y: current.y + (next.y - current.y) })
    ) {
      return { ok: false, message: "That move is not allowed." };
    }
  }
  if (occupied.has(`${next.x},${next.y}`)) {
    return { ok: false, message: "That move is not allowed." };
  }
  if (lastMoveAt !== undefined) {
    const elapsed = now - lastMoveAt;
    if (elapsed < (previousStepDurationMs ?? walkStepDurationMs(current, next))) {
      return { ok: false, message: "That move is not allowed." };
    }
  }
  return { ok: true };
}

export class World {
  private readonly lastMoveAt = new Map<string, number>();
  private readonly lastMoveDurationMs = new Map<string, number>();
  private readonly activePaths = new Map<string, {
    start: Point;
    waypoints: Point[];
    startedAt: number;
    stepDurationsMs: number[];
  }>();
  private readonly sharedTables = new Set<string>();
  private readonly proposedThisVisit = new Set<string>();
  private readonly meetingRequests = new Map<string, { from: string; to: string; slot: string }>();
  private readonly meetingPlans = new Map<string, { id: string; members: [string, string]; slot: string }>();
  private readonly cheers = new Map<string, Set<string>>();
  private readonly connected = new Set<string>();
  private messageCounter = 0;

  private readonly maps: Map<string, TileMap>;
  private readonly defaultPlaceId: string;
  private readonly memberPlace = new Map<string, string>();
  private readonly npcs = new Map<string, NpcState>();

  constructor(
    private readonly store: WorldStore,
    mapsOrMap: Map<string, TileMap> | TileMap,
    private readonly now: () => number = () => Date.now(),
    private readonly seatHoldMs: number = 30_000,
    private readonly buildStageMs: number = BUILD_STAGE_MS
  ) {
    if (mapsOrMap instanceof Map) {
      this.maps = mapsOrMap;
    } else {
      this.maps = new Map([[mapsOrMap.id, mapsOrMap]]);
    }
    this.defaultPlaceId = this.maps.keys().next().value as string;
    this.initNpcs();
  }

  private initNpcs(): void {
    const stored = this.store.listNpcs();
    const storedById = new Map(stored.map((n) => [n.id, n]));
    for (const job of NPC_JOBS) {
      const s = storedById.get(job.id);
      if (s) {
        this.npcs.set(job.id, {
          id: s.id,
          jobId: s.jobId,
          placeId: s.placeId,
          loopIndex: s.loopIndex,
          stepStartedAt: s.stepStartedAt,
          position: { x: s.positionX, y: s.positionY },
          pausedAt: s.pausedAt
        });
      } else {
        const firstWalk = job.steps.find((st) => st.kind === "walk" && st.tile);
        const pos = firstWalk?.tile ? { ...firstWalk.tile } : { x: 0, y: 0 };
        const state: NpcState = {
          id: job.id,
          jobId: job.id,
          placeId: job.placeId,
          loopIndex: 0,
          stepStartedAt: this.now(),
          position: pos,
          pausedAt: null
        };
        this.npcs.set(job.id, state);
        this.persistNpc(state);
      }
    }
  }

  private persistNpc(state: NpcState): void {
    this.store.saveNpc({
      id: state.id,
      jobId: state.jobId,
      placeId: state.placeId,
      loopIndex: state.loopIndex,
      stepStartedAt: state.stepStartedAt,
      positionX: state.position.x,
      positionY: state.position.y,
      pausedAt: state.pausedAt
    });
  }

  private isPlaceActive(placeId: string): boolean {
    return this.store.listMembers().some((m) => {
      if (!this.connected.has(m.id)) return false;
      return this.currentPlaceId(m.id) === placeId;
    });
  }

  private tickNpcs(now: number): boolean {
    let changed = false;
    for (const state of this.npcs.values()) {
      const job = NPC_JOBS.find((j) => j.id === state.jobId);
      if (!job) continue;
      const active = this.isPlaceActive(state.placeId);
      if (!active) {
        if (state.pausedAt === null) {
          state.pausedAt = now;
          this.persistNpc(state);
        }
        continue;
      }
      if (state.pausedAt !== null) {
        state.stepStartedAt += now - state.pausedAt;
        state.pausedAt = null;
        this.persistNpc(state);
      }
      const steps = job.steps;
      if (steps.length === 0) continue;
      // advance while step complete
      let guard = 0;
      while (guard < steps.length + 1) {
        guard += 1;
        const step = steps[state.loopIndex % steps.length];
        const map = this.maps.get(state.placeId);
        // skip blocked walk targets
        if (step.kind === "walk" && step.tile && map && !isNpcStepWalkable(step, map)) {
          state.loopIndex = (state.loopIndex + 1) % steps.length;
          state.stepStartedAt = now;
          changed = true;
          this.persistNpc(state);
          continue;
        }
        const from = state.position;
        const dur = stepDurationMs(step, from);
        if (now < state.stepStartedAt + dur) break;
        // complete step: update position if walk
        if (step.kind === "walk" && step.tile) {
          state.position = { ...step.tile };
        }
        state.loopIndex = (state.loopIndex + 1) % steps.length;
        state.stepStartedAt = state.stepStartedAt + dur;
        if (state.stepStartedAt > now) state.stepStartedAt = now;
        changed = true;
        this.persistNpc(state);
      }
    }
    return changed;
  }

  private get map(): TileMap {
    return this.maps.get(this.defaultPlaceId)!;
  }

  private currentMap(memberId: string): TileMap {
    const placeId = this.memberPlace.get(memberId) ?? this.defaultPlaceId;
    return this.maps.get(placeId) ?? this.maps.get(this.defaultPlaceId)!;
  }

  private currentPlaceId(memberId: string): string {
    return this.memberPlace.get(memberId) ?? this.defaultPlaceId;
  }

  private findAvailableSpawn(
    map: TileMap,
    placeId: string,
    memberId: string,
    origin: Point = map.spawn
  ): Point | undefined {
    const occupied = new Set<string>();
    for (const member of this.store.listMembers()) {
      if (member.id === memberId || this.currentPlaceId(member.id) !== placeId) {
        continue;
      }
      const position = this.store.getPosition(member.id);
      if (position) {
        occupied.add(`${position.x},${position.y}`);
      }
    }
    for (const npc of this.npcs.values()) {
      if (npc.placeId !== placeId) continue;
      occupied.add(`${npc.position.x},${npc.position.y}`);
    }

    const queue: Point[] = [{ ...origin }];
    const visited = new Set<string>();
    const directions = [
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 }
    ];
    while (queue.length > 0) {
      const candidate = queue.shift()!;
      const candidateKey = `${candidate.x},${candidate.y}`;
      if (visited.has(candidateKey)) {
        continue;
      }
      visited.add(candidateKey);
      if (isWalkable(map, candidate) && !occupied.has(candidateKey)) {
        return candidate;
      }
      for (const direction of directions) {
        const next = { x: candidate.x + direction.x, y: candidate.y + direction.y };
        const nextKey = `${next.x},${next.y}`;
        if (
          next.x >= 0 && next.y >= 0 &&
          next.x < map.width && next.y < map.height &&
          !visited.has(nextKey)
        ) {
          queue.push(next);
        }
      }
    }
    return undefined;
  }

  handle(
    memberId: string | null,
    envelope: ClientEnvelope
  ): { memberId: string | null; result: ServerResult; fresh: boolean } {
    if (
      !envelope ||
      typeof envelope !== "object" ||
      typeof envelope.seq !== "number" ||
      !Number.isFinite(envelope.seq) ||
      typeof envelope.actionId !== "string" ||
      !envelope.intention ||
      typeof envelope.intention !== "object" ||
      typeof (envelope.intention as { kind?: unknown }).kind !== "string"
    ) {
      return { memberId, result: fail("That request is not allowed."), fresh: false };
    }

    const actionKey = `${memberId ?? "anonymous"}:${envelope.actionId}`;
    const duplicate = this.store.getActionResult(actionKey);
    if (duplicate) {
      return { memberId, result: duplicate, fresh: false };
    }

    if (
      memberId !== null &&
      envelope.intention.kind !== "join" &&
      envelope.intention.kind !== "reconnect"
    ) {
      const lastSeq = this.store.getLastSeq(memberId);
      if (lastSeq !== undefined && envelope.seq <= lastSeq) {
        const result = fail("That request is out of order.");
        this.store.setActionResult(actionKey, result);
        return { memberId, result, fresh: true };
      }
    }

    let activeMember = memberId;
    let result: ServerResult;

    switch (envelope.intention.kind) {
      case "join": {
        activeMember = envelope.intention.memberId;
        result = this.join(activeMember);
        break;
      }
      case "move": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.move(
            activeMember,
            envelope.intention.direction,
            envelope.intention.mapRevision
          );
        }
        break;
      }
      case "walk": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.walk(
            activeMember,
            envelope.intention.destination,
            envelope.intention.mapRevision
          );
        }
        break;
      }
      case "stop": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.stop(activeMember);
        }
        break;
      }
      case "planMeeting": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.proposePlan(activeMember, envelope.intention.memberId, envelope.intention.slot);
        }
        break;
      }
      case "acceptPlan": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.acceptPlan(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "declinePlan": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.declinePlan(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "cancelPlan": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.cancelPlan(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "setAvatar": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.setAvatar(activeMember, envelope.intention.avatar);
        }
        break;
      }
      case "wave": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.wave(activeMember);
        }
        break;
      }
      case "claimSeat": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.claimSeat(activeMember, envelope.intention.seatId);
        }
        break;
      }
      case "claimLot": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.claimLot(activeMember, envelope.intention.lotId);
        }
        break;
      }
      case "chooseBlueprint": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.chooseBlueprint(
            activeMember,
            envelope.intention.lotId,
            envelope.intention.blueprintId
          );
        }
        break;
      }
      case "releaseSeat": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.releaseSeat(activeMember);
        }
        break;
      }
      case "orderDrink": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.orderDrink(activeMember);
        }
        break;
      }
      case "chooseCheers": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.chooseCheers(activeMember);
        }
        break;
      }
      case "tableChat": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.tableChat(activeMember, envelope.intention.text);
        }
        break;
      }
      case "orbitInvite": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.orbitInvite(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "orbitAccept": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.orbitAccept(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "orbitDecline": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.orbitDecline(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "orbitRemove": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = this.orbitRemove(activeMember, envelope.intention.memberId);
        }
        break;
      }
      case "reconnect": {
        activeMember = envelope.intention.memberId;
        result = this.reconnect(activeMember);
        break;
      }
      default: {
        result = fail("Unknown intention.");
      }
    }

    if (activeMember !== null) {
      this.store.setMemberLastVisit(activeMember, this.now());
    }
    if (result.ok && activeMember !== null) {
      this.store.setLastSeq(activeMember, envelope.seq);
    }
    this.store.setActionResult(actionKey, result);
    return { memberId: activeMember, result, fresh: true };
  }

  join(memberId: string, placeId?: string): ServerResult {
    if (typeof memberId !== "string" || memberId.length === 0) {
      return fail("That request is not allowed.");
    }
    const member = this.store.getMember(memberId);
    if (!member) {
      return fail("Unknown member.");
    }
    const spawnPlaceId = placeId && this.maps.has(placeId) ? placeId : this.defaultPlaceId;
    const map = this.maps.get(spawnPlaceId)!;
    const spawn = this.findAvailableSpawn(map, spawnPlaceId, memberId);
    if (!spawn) {
      return fail("No open start tile is available in this place. Try again later.");
    }
    this.releaseExpiredLots(this.now());
    this.store.setMemberLastVisit(memberId, this.now());
    this.memberPlace.set(memberId, spawnPlaceId);
    this.store.setPosition(memberId, spawn);
    for (const key of [...this.proposedThisVisit]) {
      if (key.includes(memberId)) {
        this.proposedThisVisit.delete(key);
      }
    }
    for (const key of [...this.sharedTables]) {
      if (key.includes(memberId)) {
        this.sharedTables.delete(key);
      }
    }
    this.connected.add(memberId);
    const initialStepDuration = walkStepDurationMs({ x: 0, y: 0 }, { x: 1, y: 1 });
    this.lastMoveAt.set(memberId, this.now() - initialStepDuration);
    this.lastMoveDurationMs.set(memberId, initialStepDuration);
    return ok({
      memberId,
      place: spawnPlaceId,
      position: this.store.getPosition(memberId),
      map: spawnPlaceId,
      revision: map.revision,
      avatar: this.store.getAvatar(memberId)
    });
  }

  private validateMapRevision(mapRevision?: string): boolean {
    if (mapRevision === undefined) {
      return true;
    }
    return mapRevision === this.map.revision;
  }

  move(
    memberId: string,
    direction: Direction,
    mapRevision?: string,
    now = this.now()
  ): ServerResult {
    const placeId = this.currentPlaceId(memberId);
    const map = this.currentMap(memberId);
    if (mapRevision !== undefined && mapRevision !== map.revision) {
      return fail("That move is not allowed.");
    }
    const position = this.store.getPosition(memberId);
    if (!position) {
      return fail("Join first.");
    }
    const allowedDirections = [
      "up", "down", "left", "right", "up-left", "up-right", "down-left", "down-right"
    ];
    if (!allowedDirections.includes(direction as string)) {
      return fail("That move is not allowed.");
    }
    const delta = directionDelta(direction as Direction);
    const next = { x: position.x + delta.x, y: position.y + delta.y };

    const occupied = new Set<string>();
    for (const member of this.store.listMembers()) {
      if (member.id === memberId) {
        continue;
      }
      if (this.currentPlaceId(member.id) !== placeId) {
        continue;
      }
      const otherPosition = this.store.getPosition(member.id);
      if (otherPosition) {
        occupied.add(`${otherPosition.x},${otherPosition.y}`);
      }
    }
    for (const npc of this.npcs.values()) {
      if (npc.placeId !== placeId) continue;
      occupied.add(`${npc.position.x},${npc.position.y}`);
    }

    const validation = validateMove(
      map,
      position,
      next,
      this.lastMoveAt.get(memberId),
      now,
      occupied,
      this.lastMoveDurationMs.get(memberId)
    );
    if (!validation.ok) {
      return fail(validation.message ?? "That move is not allowed.");
    }

    const stepDurationMs = walkStepDurationMs(position, next);
    const exit = getExit(map, next);
    const nextMap = exit ? this.maps.get(exit.to)! : undefined;
    const arrival = exit && nextMap
      ? this.findAvailableSpawn(nextMap, exit.to, memberId, exit.toTile)
      : undefined;
    if (exit && !arrival) {
      return fail("The other place has no open arrival tile. Stay here and try again later.");
    }

    const seatBeforeMove = this.store.getMemberSeat(memberId);
    if (seatBeforeMove !== undefined) {
      this.releaseSeat(memberId);
    }
    if (exit) {
      this.memberPlace.set(memberId, exit.to);
      this.store.setPosition(memberId, arrival!);
      this.lastMoveAt.set(memberId, now);
      this.lastMoveDurationMs.set(memberId, stepDurationMs);
      this.activePaths.delete(memberId);
      return ok({
        place: exit.to,
        position: arrival!,
        map: exit.to,
        revision: nextMap!.revision,
        path: [],
        startedAt: now,
        stepMs: stepDurationMs,
        stepDurationsMs: [stepDurationMs]
      });
    }

    this.store.setPosition(memberId, next);
    this.lastMoveAt.set(memberId, now);
    this.lastMoveDurationMs.set(memberId, stepDurationMs);
    this.activePaths.set(memberId, {
      start: position,
      waypoints: [next],
      startedAt: now,
      stepDurationsMs: [stepDurationMs]
    });
    return ok({
      place: placeId,
      position: next,
      map: placeId,
      revision: map.revision,
      path: [next],
      startedAt: now,
      stepMs: stepDurationMs,
      stepDurationsMs: [stepDurationMs]
    });
  }

  walk(
    memberId: string,
    destination: Point,
    mapRevision?: string,
    now = this.now()
  ): ServerResult {
    const placeId = this.currentPlaceId(memberId);
    const map = this.currentMap(memberId);
    if (mapRevision !== undefined && mapRevision !== map.revision) {
      return fail("That move is not allowed.");
    }
    const position = this.store.getPosition(memberId);
    if (!position) {
      return fail("Join first.");
    }
    if (
      !destination ||
      typeof destination !== "object" ||
      typeof (destination as Point).x !== "number" ||
      typeof (destination as Point).y !== "number" ||
      !Number.isFinite((destination as Point).x) ||
      !Number.isFinite((destination as Point).y)
    ) {
      return fail("That move is not allowed.");
    }

    const occupied = new Set<string>();
    for (const member of this.store.listMembers()) {
      if (member.id === memberId) {
        continue;
      }
      if (this.currentPlaceId(member.id) !== placeId) {
        continue;
      }
      const otherPosition = this.store.getPosition(member.id);
      if (otherPosition) {
        occupied.add(`${otherPosition.x},${otherPosition.y}`);
      }
    }

    const path = findPath(map, position, destination, occupied);
    if (path === null) {
      return fail("That move is not allowed.");
    }

    const steps = path.length;
    const stepDurationsMs: number[] = [];
    let previous = position;
    for (const waypoint of path) {
      stepDurationsMs.push(walkStepDurationMs(previous, waypoint));
      previous = waypoint;
    }
    const totalDurationMs = totalWalkDurationMs(stepDurationsMs);
    const activePath = this.activePaths.get(memberId);
    const lastMoveAt = this.lastMoveAt.get(memberId);
    if (activePath) {
      const completed = completedWalkSteps(activePath.stepDurationsMs, now - activePath.startedAt);
      if (completed < activePath.waypoints.length) {
        return fail("Finish the current walk before choosing another destination.");
      }
      this.activePaths.delete(memberId);
    }
    const previousStepDuration = this.lastMoveDurationMs.get(memberId) ?? stepDurationsMs[0];
    if (steps > 0 && lastMoveAt !== undefined && now - lastMoveAt < previousStepDuration) {
      return fail("That move is not allowed.");
    }

    const finalPosition = steps === 0 ? position : path[steps - 1];
    const exit = steps > 0 ? getExit(map, finalPosition) : undefined;
    let finalPlace = placeId;
    let finalMap = map;
    let finalPos = finalPosition;
    if (exit) {
      finalPlace = exit.to;
      finalMap = this.maps.get(exit.to)!;
      const arrival = this.findAvailableSpawn(finalMap, exit.to, memberId, exit.toTile);
      if (!arrival) {
        return fail("The other place has no open arrival tile. Stay here and try again later.");
      }
      finalPos = arrival;
    }

    const seatBeforeWalk = this.store.getMemberSeat(memberId);
    if (seatBeforeWalk !== undefined) {
      this.releaseSeat(memberId);
    }
    this.store.setPosition(memberId, finalPos);
    this.lastMoveAt.set(memberId, now);
    if (steps > 0) {
      this.lastMoveDurationMs.set(memberId, stepDurationsMs[0]);
    }
    if (steps > 0 && !exit) {
      this.activePaths.set(memberId, {
        start: position,
        waypoints: path,
        startedAt: now,
        stepDurationsMs
      });
    } else {
      this.activePaths.delete(memberId);
    }

    return ok({
      place: finalPlace,
      position: finalPos,
      map: finalPlace,
      revision: finalMap.revision,
      destination: finalPos,
      path: exit ? [] : path,
      startedAt: now,
      stepMs: steps > 0 ? Math.round(totalDurationMs / steps) : 0,
      stepDurationsMs
    });
  }

  stop(memberId: string, now = this.now()): ServerResult {
    const position = this.store.getPosition(memberId);
    if (!position) {
      return fail("Join first.");
    }

    const activePath = this.activePaths.get(memberId);
    if (activePath) {
      const elapsed = Math.max(0, now - activePath.startedAt);
      const completedSteps = completedWalkSteps(activePath.stepDurationsMs, elapsed);
      const stoppedPosition =
        completedSteps === 0
          ? activePath.start
          : activePath.waypoints[completedSteps - 1];
      this.store.setPosition(memberId, stoppedPosition);
      this.activePaths.delete(memberId);
      const lastStepStartedAt = activePath.startedAt +
        elapsedWalkStepMs(activePath.stepDurationsMs, Math.max(0, completedSteps - 1));
      this.lastMoveAt.set(memberId, lastStepStartedAt);
      this.lastMoveDurationMs.set(
        memberId,
        activePath.stepDurationsMs[Math.max(0, completedSteps - 1)] ?? activePath.stepDurationsMs[0]
      );
      const nextMoveAt =
        this.lastMoveAt.get(memberId)! + this.lastMoveDurationMs.get(memberId)!;
      return ok({ position: stoppedPosition, nextMoveAt });
    }

    this.activePaths.delete(memberId);
    const nextMoveAt = (this.lastMoveAt.get(memberId) ?? now) +
      (this.lastMoveDurationMs.get(memberId) ?? 0);
    return ok({ position, nextMoveAt });
  }

  setAvatar(memberId: string, avatar: string): ServerResult {
    const member = this.store.getMember(memberId);
    if (!member) {
      return fail("Join first.");
    }
    const allowed = ["avatar0", "avatar1", "avatar2", "avatar3", "male-base"];
    if (!allowed.includes(avatar)) {
      return fail("That avatar is not available.");
    }
    this.store.setAvatar(memberId, avatar);
    return ok({ avatar });
  }

  private pairKey(a: string, b: string): string {
    return [a, b].sort().join(" ");
  }

  private orbitMutual(a: string, b: string): boolean {
    return this.store.hasOrbitPair(a, b);
  }

  getPlansForMember(memberId: string): Array<{ id: string; with: string; slot: string }> {
    const result: Array<{ id: string; with: string; slot: string }> = [];
    for (const [key, plan] of this.meetingPlans.entries()) {
      if (plan.members.includes(memberId)) {
        const other = plan.members[0] === memberId ? plan.members[1] : plan.members[0];
        result.push({ id: plan.id, with: other, slot: plan.slot });
      }
    }
    return result;
  }

  getPlanRequestsForMember(memberId: string): Array<{ from: string; to: string; slot: string }> {
    const result: Array<{ from: string; to: string; slot: string }> = [];
    for (const request of this.meetingRequests.values()) {
      if (request.to === memberId || request.from === memberId) {
        result.push({ ...request });
      }
    }
    return result;
  }

  proposePlan(from: string, to: string, slot: string): ServerResult {
    if (typeof to !== "string" || typeof slot !== "string") {
      return fail("That request is not allowed.");
    }
    if (from === to) {
      return fail("You can only plan with an Orbit member you just sat with.");
    }
    if (!this.store.getMember(to)) {
      return fail("Unknown member.");
    }
    if (!this.orbitMutual(from, to)) {
      return fail("You can only plan with an Orbit member you just sat with.");
    }
    const key = this.pairKey(from, to);
    if (!this.sharedTables.has(key)) {
      return fail("You can only plan with an Orbit member you just sat with.");
    }
    if (this.proposedThisVisit.has(key)) {
      return fail("You already proposed a plan this visit.");
    }
    if (this.meetingRequests.has(key)) {
      return fail("A plan request is already pending.");
    }
    if (this.meetingPlans.has(key)) {
      return fail("You already have a plan with this member.");
    }
    const allowedSlots = ["morning", "afternoon", "evening"];
    if (!allowedSlots.includes(slot)) {
      return fail("That time slot is not available.");
    }
    this.meetingRequests.set(key, { from, to, slot });
    this.proposedThisVisit.add(key);
    return ok({ status: "proposed", slot });
  }

  acceptPlan(accepter: string, proposer: string): ServerResult {
    if (typeof proposer !== "string") {
      return fail("That request is not allowed.");
    }
    const key = this.pairKey(accepter, proposer);
    const request = this.meetingRequests.get(key);
    if (!request || request.from !== proposer || request.to !== accepter) {
      return fail("No pending plan request.");
    }
    this.meetingPlans.set(key, {
      id: `plan-${this.messageCounter + 1}`,
      members: [request.from, request.to],
      slot: request.slot
    });
    this.messageCounter += 1;
    this.meetingRequests.delete(key);
    return ok({ status: "planned", slot: request.slot });
  }

  declinePlan(decliner: string, proposer: string): ServerResult {
    if (typeof proposer !== "string") {
      return fail("That request is not allowed.");
    }
    const key = this.pairKey(decliner, proposer);
    const request = this.meetingRequests.get(key);
    if (!request || request.from !== proposer || request.to !== decliner) {
      return fail("No pending plan request.");
    }
    this.meetingRequests.delete(key);
    return ok({ status: "declined" });
  }

  cancelPlan(member: string, other: string): ServerResult {
    if (typeof other !== "string") {
      return fail("That request is not allowed.");
    }
    const key = this.pairKey(member, other);
    if (!this.meetingPlans.has(key)) {
      return fail("No plan to cancel.");
    }
    this.meetingPlans.delete(key);
    return ok({ status: "cancelled" });
  }

  wave(memberId: string): ServerResult {
    if (!this.store.getPosition(memberId)) {
      return fail("Join first.");
    }
    return ok({ emote: "wave" });
  }

  claimSeat(memberId: string, seatId: string, now = this.now()): ServerResult {
    if (this.currentPlaceId(memberId) !== "cafe-corner") {
      return fail("That is not available here.");
    }
    const member = this.store.getMember(memberId);
    const position = this.store.getPosition(memberId);
    const seat = this.store.getSeat(seatId);
    if (!member || !position || !seat) {
      return fail("That seat is no longer available.");
    }

    if (
      seat.heldFor !== null &&
      seat.heldFor !== memberId &&
      seat.heldUntil !== null &&
      now < seat.heldUntil
    ) {
      return fail("That seat is no longer available.");
    }

    if (seat.occupant !== null && seat.occupant !== memberId) {
      return fail("That seat is no longer available.");
    }

    if (manhattan(position, seat.position) > 1) {
      return fail("That seat is no longer available.");
    }

    const alreadySeatedElsewhere = this.store
      .listSeats()
      .some((seat) => seat.occupant === memberId && seat.id !== seatId);
    if (alreadySeatedElsewhere) {
      return fail("That seat is no longer available.");
    }

    const previousSeatId = this.store.getMemberSeat(memberId);
    if (previousSeatId !== undefined && previousSeatId !== seatId) {
      const previousSeat = this.store.getSeat(previousSeatId);
      if (previousSeat) {
        previousSeat.occupant = null;
        previousSeat.heldFor = null;
        previousSeat.heldUntil = null;
        this.store.saveSeat(previousSeat);
      }
      this.store.setMemberSeat(memberId, null);
    }

    seat.occupant = memberId;
    seat.heldFor = null;
    seat.heldUntil = null;
    this.store.saveSeat(seat);
    this.store.setMemberSeat(memberId, seatId);

    for (const otherSeat of this.store.listSeats()) {
      if (otherSeat.tableId === seat.tableId && otherSeat.occupant && otherSeat.occupant !== memberId) {
        this.sharedTables.add(this.pairKey(memberId, otherSeat.occupant));
      }
    }

    return ok({ seatId, tableId: seat.tableId });
  }

  releaseSeat(memberId: string): ServerResult {
    const seatId = this.store.getMemberSeat(memberId);
    if (seatId === undefined) {
      return ok({ released: false });
    }
    const seat = this.store.getSeat(seatId);
    if (seat) {
      seat.occupant = null;
      seat.heldFor = null;
      seat.heldUntil = null;
      this.store.saveSeat(seat);
    }
    this.store.setMemberSeat(memberId, null);
    return ok({ released: true, seatId });
  }

  disconnect(memberId: string, now = this.now()): void {
    const seatId = this.store.getMemberSeat(memberId);
    if (seatId !== undefined) {
      const seat = this.store.getSeat(seatId);
      if (seat) {
        seat.occupant = null;
        seat.heldFor = memberId;
        seat.heldUntil = now + this.seatHoldMs;
        this.store.saveSeat(seat);
      }
      this.store.setMemberSeat(memberId, null);
    }
    this.connected.delete(memberId);
    this.activePaths.delete(memberId);
  }

  orderDrink(memberId: string): ServerResult {
    if (this.currentPlaceId(memberId) !== "cafe-corner") {
      return fail("That is not available here.");
    }
    const seatId = this.store.getMemberSeat(memberId);
    if (seatId === undefined) {
      return fail("Sit at a table first.");
    }
    const seat = this.store.getSeat(seatId);
    if (!seat) {
      return fail("Sit at a table first.");
    }
    this.store.saveDrink({
      memberId,
      tableId: seat.tableId,
      status: "delivered"
    });
    return ok({ tableId: seat.tableId, status: "delivered" });
  }

  chooseCheers(memberId: string): ServerResult {
    if (this.currentPlaceId(memberId) !== "cafe-corner") {
      return fail("That is not available here.");
    }
    const seatId = this.store.getMemberSeat(memberId);
    if (seatId === undefined) {
      return fail("Sit at a table first.");
    }
    const seat = this.store.getSeat(seatId);
    if (!seat) {
      return fail("Sit at a table first.");
    }
    const tableId = seat.tableId;
    const drink = this.store.getDrink(memberId);
    if (!drink || drink.status !== "delivered" || drink.tableId !== tableId) {
      return fail("Order a drink first.");
    }

    if (this.store.hasAward(memberId, FIRST_ROUND_STAMP)) {
      return fail("You already have that stamp.");
    }

    if (!this.cheers.has(tableId)) {
      this.cheers.set(tableId, new Set());
    }
    this.cheers.get(tableId)!.add(memberId);

    const eligible: string[] = [];
    for (const candidateSeat of this.store.listSeats()) {
      if (candidateSeat.tableId !== tableId || candidateSeat.occupant === null) {
        continue;
      }
      const occupant = candidateSeat.occupant;
      const candidateDrink = this.store.getDrink(occupant);
      if (
        candidateDrink?.status === "delivered" &&
        candidateDrink.tableId === tableId &&
        this.cheers.get(tableId)?.has(occupant)
      ) {
        eligible.push(occupant);
      }
    }

    const distinct = [...new Set(eligible)];
    if (distinct.length >= 2) {
      for (const occupant of distinct) {
        if (!this.store.hasAward(occupant, FIRST_ROUND_STAMP)) {
          this.store.addAward(occupant, FIRST_ROUND_STAMP);
        }
      }
      return ok({ awarded: true, stamp: FIRST_ROUND_STAMP });
    }

    return ok({ awarded: false });
  }

  tableChat(memberId: string, text: string): ServerResult {
    if (typeof text !== "string") {
      return fail("That request is not allowed.");
    }
    if (this.currentPlaceId(memberId) !== "cafe-corner") {
      return fail("That is not available here.");
    }
    const seatId = this.store.getMemberSeat(memberId);
    if (seatId === undefined) {
      return fail("Sit at a table to chat.");
    }
    const seat = this.store.getSeat(seatId);
    if (!seat) {
      return fail("Sit at a table to chat.");
    }
    const cleanText = text.trim();
    if (cleanText.length === 0 || cleanText.length > 280) {
      return fail("Message must be 1 to 280 characters.");
    }
    this.messageCounter += 1;
    this.store.addTableMessage({
      id: `msg-${this.messageCounter}`,
      tableId: seat.tableId,
      memberId,
      text: cleanText,
      audience: `Table ${seat.tableId} participants`,
      createdAt: this.now()
    });
    return ok({ tableId: seat.tableId, text: cleanText });
  }

  getVisibleChat(memberId: string): ReturnType<WorldStore["getTableMessages"]> {
    const seatId = this.store.getMemberSeat(memberId);
    if (seatId === undefined) {
      return [];
    }
    const seat = this.store.getSeat(seatId);
    if (!seat) {
      return [];
    }
    return this.store.getTableMessages(seat.tableId);
  }

  orbitInvite(from: string, to: string): ServerResult {
    if (typeof to !== "string") {
      return fail("That request is not allowed.");
    }
    if (from === to) {
      return fail("Cannot invite yourself.");
    }
    if (!this.store.getMember(to)) {
      return fail("Unknown member.");
    }
    if (this.store.hasOrbitPair(from, to)) {
      return ok({ status: "already-mutual" });
    }
    const pending = this.store
      .getOrbitRequests()
      .some(
        (request) =>
          (request.from === from && request.to === to) ||
          (request.from === to && request.to === from)
      );
    if (pending) {
      return ok({ status: "pending" });
    }
    this.store.addOrbitRequest({ from, to });
    return ok({ status: "invited" });
  }

  orbitAccept(accepter: string, requester: string): ServerResult {
    if (typeof requester !== "string") {
      return fail("That request is not allowed.");
    }
    const request = this.store
      .getOrbitRequests()
      .find((item) => item.from === requester && item.to === accepter);
    if (!request) {
      return fail("No pending invitation.");
    }
    this.store.removeOrbitRequest(requester, accepter);
    this.store.addOrbitPair(requester, accepter);
    return ok({ status: "mutual" });
  }

  orbitDecline(decliner: string, requester: string): ServerResult {
    if (typeof requester !== "string") {
      return fail("That request is not allowed.");
    }
    const request = this.store
      .getOrbitRequests()
      .find((item) => item.from === requester && item.to === decliner);
    if (!request) {
      return fail("No pending invitation.");
    }
    this.store.removeOrbitRequest(requester, decliner);
    return ok({ status: "declined" });
  }

  orbitRemove(member: string, other: string): ServerResult {
    if (typeof other !== "string") {
      return fail("That request is not allowed.");
    }
    this.store.removeOrbitPair(member, other);
    return ok({ status: "removed" });
  }

  reconnect(memberId: string): ServerResult {
    if (typeof memberId !== "string" || memberId.length === 0) {
      return fail("That request is not allowed.");
    }
    const member = this.store.getMember(memberId);
    if (!member) {
      return fail("Unknown member.");
    }
    const placeId = this.memberPlace.get(memberId) ?? this.defaultPlaceId;
    const map = this.maps.get(placeId)!;
    this.releaseExpiredLots(this.now());
    this.store.setMemberLastVisit(memberId, this.now());
    this.memberPlace.set(memberId, placeId);
    if (!this.store.getPosition(memberId)) {
      this.store.setPosition(memberId, { ...map.spawn });
    }
    this.connected.add(memberId);
    return ok({
      memberId,
      place: placeId,
      position: this.store.getPosition(memberId),
      map: placeId,
      revision: map.revision,
      avatar: this.store.getAvatar(memberId),
      seatId: this.store.getMemberSeat(memberId),
      awards: this.store.listAwards(memberId)
    });
  }

  claimLot(memberId: string, lotId: string, now = this.now()): ServerResult {
    if (this.currentPlaceId(memberId) !== "town-square") {
      return fail("That is not available here.");
    }
    const member = this.store.getMember(memberId);
    const position = this.store.getPosition(memberId);
    if (!member || !position) {
      return fail("Join first.");
    }
    this.releaseExpiredLots(now);
    const spec = findLot(lotId);
    if (!spec) {
      return fail("That lot is no longer available.");
    }
    if (this.store.listLots().some((lot) => lot.owner === memberId)) {
      return fail("You already have a lot.");
    }
    const existing = this.store.getLot(spec.id);
    if (existing?.owner) {
      return fail("That lot is no longer available.");
    }
    if (!isNextToLot(spec, position)) {
      return fail("Stand next to the lot to claim it.");
    }

    const houseId = `house-${spec.id}`;
    const lot: LotRecord = existing ?? {
      id: spec.id,
      owner: null,
      houseId: null,
      claimedAt: null
    };
    lot.owner = memberId;
    lot.houseId = houseId;
    lot.claimedAt = now;
    const house: HouseRecord = {
      id: houseId,
      lotId: spec.id,
      ownerId: memberId,
      styleId: null,
      state: "awaiting-blueprint",
      stage: 0,
      stageStartedAt: null,
      startedAt: null,
      finishedAt: null
    };
    this.store.saveLot(lot);
    this.store.saveHouse(house);
    return ok({ lotId: lot.id, houseId, owner: memberId, state: house.state });
  }

  chooseBlueprint(
    memberId: string,
    lotId: string,
    blueprintId: string,
    now = this.now()
  ): ServerResult {
    if (this.currentPlaceId(memberId) !== "town-square") {
      return fail("That is not available here.");
    }
    const lot = this.store.getLot(lotId);
    if (!lot || lot.owner !== memberId || !lot.houseId) {
      return fail("That lot is no longer available.");
    }
    const house = this.store.getHouse(lot.houseId);
    if (!house || house.ownerId !== memberId) {
      return fail("That lot is no longer available.");
    }
    const blueprint = findBlueprint(blueprintId);
    if (!blueprint) {
      return fail("That blueprint is not available.");
    }
    if (house.state !== "awaiting-blueprint") {
      return fail("That build has already started.");
    }
    house.styleId = blueprint.id;
    house.state = "building";
    house.stage = 0;
    house.stageStartedAt = now;
    house.startedAt = now;
    house.finishedAt = null;
    this.store.saveHouse(house);
    return ok({
      lotId: lot.id,
      blueprintId: blueprint.id,
      stage: BUILD_STAGES[0],
      stageIndex: 0,
      stageStartedAt: now,
      stageEndsAt: now + this.buildStageMs,
      serverNow: now
    });
  }

  private releaseLot(lotId: string): boolean {
    const lot = this.store.getLot(lotId);
    if (!lot || lot.owner === null) {
      return false;
    }
    if (lot.houseId) {
      this.store.deleteHouse(lot.houseId);
    }
    lot.owner = null;
    lot.houseId = null;
    lot.claimedAt = null;
    this.store.saveLot(lot);
    return true;
  }

  releaseExpiredLots(now = this.now()): boolean {
    let changed = false;
    for (const lot of this.store.listLots()) {
      if (!lot.owner) {
        continue;
      }
      const lastVisit = this.store.getMemberLastVisit(lot.owner);
      if (lastVisit === undefined || now - lastVisit >= LOT_RELEASE_MS) {
        changed = this.releaseLot(lot.id) || changed;
      }
    }
    return changed;
  }

  releaseAllLots(): ServerResult {
    let released = 0;
    for (const lot of this.store.listLots()) {
      if (this.releaseLot(lot.id)) {
        released += 1;
      }
    }
    this.store.clearLotsAndHouses();
    return ok({ released });
  }

  nextAlarmAt(now = this.now()): number | null {
    const deadlines: number[] = [];
    for (const house of this.store.listHouses()) {
      if (house.state === "building" && house.stage < BUILD_STAGES.length && house.stageStartedAt !== null) {
        deadlines.push(house.stageStartedAt + this.buildStageMs);
      }
    }
    for (const lot of this.store.listLots()) {
      if (!lot.owner) {
        continue;
      }
      const lastVisit = this.store.getMemberLastVisit(lot.owner);
      deadlines.push((lastVisit ?? now) + LOT_RELEASE_MS);
    }
    if (deadlines.length === 0) {
      return null;
    }
    return Math.min(...deadlines);
  }

  runAlarm(now = this.now()): boolean {
    let changed = this.releaseExpiredLots(now);
    for (const house of this.store.listHouses()) {
      if (house.state !== "building" || house.stageStartedAt === null) {
        continue;
      }
      let stage = house.stage;
      let stageStartedAt = house.stageStartedAt;
      while (stage < BUILD_STAGES.length && now >= stageStartedAt + this.buildStageMs) {
        stage += 1;
        stageStartedAt += this.buildStageMs;
      }
      if (stage !== house.stage) {
        house.stage = stage;
        house.stageStartedAt = stageStartedAt;
        if (stage >= BUILD_STAGES.length) {
          house.state = "finished";
          house.finishedAt = stageStartedAt;
        }
        this.store.saveHouse(house);
        changed = true;
      }
    }
    this.tickNpcs(now);
    return changed;
  }

  private snapshotHouse(house: HouseRecord, now: number): Record<string, unknown> {
    const finished = house.state === "finished" || house.stage >= BUILD_STAGES.length;
    const stageName = finished ? "finished" : BUILD_STAGES[house.stage];
    const stageEndsAt =
      house.state === "building" && house.stageStartedAt !== null
        ? house.stageStartedAt + this.buildStageMs
        : null;
    return {
      id: house.id,
      lotId: house.lotId,
      ownerId: house.ownerId,
      styleId: house.styleId,
      state: finished ? "finished" : house.state,
      stage: finished ? BUILD_STAGES.length : house.stage,
      stageName,
      stageStartedAt: house.stageStartedAt,
      stageEndsAt,
      remainingMs: stageEndsAt === null ? 0 : stageRemainingMs(house.stageStartedAt!, house.stage, now, this.buildStageMs),
      startedAt: house.startedAt,
      finishedAt: house.finishedAt
    };
  }

  private snapshotLots(now: number): Array<Record<string, unknown>> {
    return LOT_SPECS.map((spec) => {
      const lot = this.store.getLot(spec.id);
      const house = lot?.houseId ? this.store.getHouse(lot.houseId) : undefined;
      return {
        id: spec.id,
        name: spec.name,
        owner: lot?.owner ?? null,
        ownerName: lot?.owner ? this.store.getMember(lot.owner)?.displayName ?? lot.owner : null,
        houseId: lot?.houseId ?? null,
        house: house ? this.snapshotHouse(house, now) : null
      };
    });
  }

  private snapshotNpcs(placeId: string, now: number): Array<Record<string, unknown>> {
    if (!this.isPlaceActive(placeId)) return [];
    this.tickNpcs(now);
    const result: Array<Record<string, unknown>> = [];
    for (const state of this.npcs.values()) {
      if (state.placeId !== placeId) continue;
      const job = NPC_JOBS.find((j) => j.id === state.jobId);
      if (!job) continue;
      const step = job.steps[state.loopIndex % job.steps.length];
      result.push({
        id: state.id,
        jobId: state.jobId,
        role: job.role,
        sprite: job.sprite,
        placeId: state.placeId,
        position: { ...state.position },
        loopIndex: state.loopIndex,
        stepIndex: state.loopIndex,
        step,
        action: step?.action ?? null,
        stepStartedAt: state.stepStartedAt,
        paused: state.pausedAt !== null
      });
    }
    return result;
  }

  isConnected(memberId: string): boolean {
    return this.connected.has(memberId);
  }

  getPlace(memberId: string): string {
    return this.currentPlaceId(memberId);
  }

  getSnapshot(placeId?: string, forMemberId?: string): {
    place: string;
    revision: string;
    members: Array<{
      id: string;
      displayName: string;
      avatar?: string;
      position: Point | undefined;
      seatId: string | undefined;
      drink: ReturnType<WorldStore["getDrink"]>;
      awards: string[];
      path?: Point[];
      pathStart?: Point;
      pathStartedAt?: number;
      stepMs?: number;
      stepDurationsMs?: number[];
    }>;
    orbitPairs: Array<[string, string]>;
    lots: Array<Record<string, unknown>>;
    npcs: Array<Record<string, unknown>>;
    serverNow: number;
  } {
    const targetPlace = placeId ?? this.defaultPlaceId;
    const targetMap = this.maps.get(targetPlace)!;
    const now = this.now();
    this.runAlarm(now);
    return {
      place: targetPlace,
      revision: targetMap.revision,
      members: this.store
        .listMembers()
        .filter((member) => this.currentPlaceId(member.id) === targetPlace)
        .map((member) => {
          const activePath = this.activePaths.get(member.id);
          let path: Point[] | undefined;
          let pathStart: Point | undefined;
          let pathStartedAt: number | undefined;
          let stepMs: number | undefined;
          let stepDurationsMs: number[] | undefined;
          if (activePath) {
            const elapsed = this.now() - activePath.startedAt;
            const completed = completedWalkSteps(activePath.stepDurationsMs, elapsed);
            if (completed >= activePath.waypoints.length) {
              this.activePaths.delete(member.id);
            } else {
              path = activePath.waypoints;
              pathStart = { ...activePath.start };
              pathStartedAt = activePath.startedAt;
              stepDurationsMs = [...activePath.stepDurationsMs];
              stepMs = activePath.stepDurationsMs.length > 0
                ? Math.round(totalWalkDurationMs(activePath.stepDurationsMs) / activePath.stepDurationsMs.length)
                : undefined;
            }
          }
          return {
            id: member.id,
            displayName: member.displayName,
            avatar: this.store.getAvatar(member.id),
            position: this.store.getPosition(member.id),
            seatId: this.store.getMemberSeat(member.id),
            drink: member.id === forMemberId ? this.store.getDrink(member.id) : undefined,
            awards: member.id === forMemberId ? this.store.listAwards(member.id) : [],
            path,
            pathStart,
            pathStartedAt,
            stepMs,
            stepDurationsMs
          };
        }),
      orbitPairs:
        forMemberId === undefined
          ? []
          : this.store.getOrbitPairs().filter((pair) => pair.includes(forMemberId)),
      lots: targetPlace === "town-square" ? this.snapshotLots(now) : [],
      npcs: this.snapshotNpcs(targetPlace, now),
      serverNow: now
    };
  }

  getMembersAtTable(tableId: string): string[] {
    return this.store
      .listSeats()
      .filter((seat) => seat.tableId === tableId && seat.occupant !== null)
      .map((seat) => seat.occupant as string);
  }
}
