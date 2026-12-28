import type { Point } from "../protocol.js";

export interface MemberRecord {
  id: string;
  displayName: string;
  avatar?: string;
}

export interface SeatRecord {
  id: string;
  tableId: string;
  position: Point;
  occupant: string | null;
  heldFor: string | null;
  heldUntil: number | null;
}

export interface DrinkRecord {
  memberId: string;
  tableId: string;
  status: "ordered" | "delivered";
}

export interface TableMessage {
  id: string;
  tableId: string;
  memberId: string;
  text: string;
  audience: string;
  createdAt: number;
}

export interface OrbitRequest {
  from: string;
  to: string;
}

export interface LotRecord {
  id: string;
  owner: string | null;
  houseId: string | null;
  claimedAt: number | null;
}

export interface NpcStoreRecord {
  id: string;
  jobId: string;
  placeId: string;
  loopIndex: number;
  stepStartedAt: number;
  positionX: number;
  positionY: number;
  pausedAt: number | null;
}

export interface HouseRecord {
  id: string;
  lotId: string;
  ownerId: string;
  styleId: string | null;
  state: "awaiting-blueprint" | "building" | "finished";
  stage: number;
  stageStartedAt: number | null;
  startedAt: number | null;
  finishedAt: number | null;
}

export const LOT_HOUSE_SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS lots (
  id TEXT PRIMARY KEY,
  ownerId TEXT,
  houseId TEXT,
  claimedAt INTEGER
);
CREATE TABLE IF NOT EXISTS houses (
  id TEXT PRIMARY KEY,
  lotId TEXT NOT NULL UNIQUE,
  ownerId TEXT NOT NULL,
  styleId TEXT,
  state TEXT NOT NULL,
  stage INTEGER NOT NULL,
  stageStartedAt INTEGER,
  startedAt INTEGER,
  finishedAt INTEGER
);
CREATE TABLE IF NOT EXISTS member_visits (
  memberId TEXT PRIMARY KEY,
  lastVisitAt INTEGER NOT NULL
);
`;

export interface WorldStore {
  getMember(id: string): MemberRecord | undefined;
  listMembers(): MemberRecord[];
  getPosition(memberId: string): Point | undefined;
  setPosition(memberId: string, position: Point): void;
  clearPosition(memberId: string): void;
  getAvatar(memberId: string): string | undefined;
  setAvatar(memberId: string, avatar: string): void;
  getSeat(seatId: string): SeatRecord | undefined;
  listSeats(): SeatRecord[];
  saveSeat(seat: SeatRecord): void;
  getMemberSeat(memberId: string): string | undefined;
  setMemberSeat(memberId: string, seatId: string | null): void;
  getDrink(memberId: string): DrinkRecord | undefined;
  saveDrink(drink: DrinkRecord): void;
  clearDrink(memberId: string): void;
  hasAward(memberId: string, stamp: string): boolean;
  addAward(memberId: string, stamp: string): void;
  listAwards(memberId: string): string[];
  getOrbitRequests(): OrbitRequest[];
  addOrbitRequest(request: OrbitRequest): void;
  removeOrbitRequest(from: string, to: string): void;
  hasOrbitPair(a: string, b: string): boolean;
  getOrbitPairs(): Array<[string, string]>;
  addOrbitPair(a: string, b: string): void;
  removeOrbitPair(a: string, b: string): void;
  getTableMessages(tableId: string): TableMessage[];
  addTableMessage(message: TableMessage): void;
  getLot(lotId: string): LotRecord | undefined;
  listLots(): LotRecord[];
  saveLot(lot: LotRecord): void;
  getHouse(houseId: string): HouseRecord | undefined;
  listHouses(): HouseRecord[];
  saveHouse(house: HouseRecord): void;
  deleteHouse(houseId: string): void;
  getNpc(id: string): NpcStoreRecord | undefined;
  listNpcs(): NpcStoreRecord[];
  saveNpc(npc: NpcStoreRecord): void;
  clearLotsAndHouses(): void;
  getMemberLastVisit(memberId: string): number | undefined;
  setMemberLastVisit(memberId: string, at: number): void;
  getActionResult(actionId: string): import("../protocol.js").ServerResult | undefined;
  setActionResult(actionId: string, result: import("../protocol.js").ServerResult): void;
  getLastSeq(memberId: string): number | undefined;
  setLastSeq(memberId: string, seq: number): void;
}

export class InMemoryStore implements WorldStore {
  private members = new Map<string, MemberRecord>();
  private positions = new Map<string, Point>();
  private seats = new Map<string, SeatRecord>();
  private memberSeats = new Map<string, string>();
  private drinks = new Map<string, DrinkRecord>();
  private awards = new Map<string, Set<string>>();
  private orbitRequests: OrbitRequest[] = [];
  private orbitPairs = new Set<string>();
  private tableMessages = new Map<string, TableMessage[]>();
  private actionResults = new Map<string, import("../protocol.js").ServerResult>();
  private lastSeq = new Map<string, number>();
  private lots = new Map<string, LotRecord>();
  private houses = new Map<string, HouseRecord>();
  private npcs = new Map<string, NpcStoreRecord>();
  private memberVisits = new Map<string, number>();

  constructor(members: MemberRecord[], seats: SeatRecord[]) {
    for (const member of members) {
      this.members.set(member.id, member);
    }
    for (const seat of seats) {
      this.seats.set(seat.id, { ...seat });
    }
  }

  addMember(member:MemberRecord) {
    this.members.set(member.id,member);
  }

  getMember(id: string): MemberRecord | undefined {
    return this.members.get(id);
  }

  listMembers(): MemberRecord[] {
    return [...this.members.values()];
  }

  getPosition(memberId: string): Point | undefined {
    const point = this.positions.get(memberId);
    return point ? { ...point } : undefined;
  }

  setPosition(memberId: string, position: Point): void {
    this.positions.set(memberId, { ...position });
  }

  clearPosition(memberId: string): void {
    this.positions.delete(memberId);
  }

  getAvatar(memberId: string): string | undefined {
    return this.members.get(memberId)?.avatar;
  }

  setAvatar(memberId: string, avatar: string): void {
    const member = this.members.get(memberId);
    if (member) {
      member.avatar = avatar;
    }
  }

  getSeat(seatId: string): SeatRecord | undefined {
    const seat = this.seats.get(seatId);
    return seat ? { ...seat, position: { ...seat.position } } : undefined;
  }

  listSeats(): SeatRecord[] {
    return [...this.seats.values()].map((seat) => ({
      ...seat,
      position: { ...seat.position }
    }));
  }

  saveSeat(seat: SeatRecord): void {
    this.seats.set(seat.id, {
      ...seat,
      position: { ...seat.position }
    });
  }

  getMemberSeat(memberId: string): string | undefined {
    return this.memberSeats.get(memberId);
  }

  setMemberSeat(memberId: string, seatId: string | null): void {
    if (seatId === null) {
      this.memberSeats.delete(memberId);
    } else {
      this.memberSeats.set(memberId, seatId);
    }
  }

  getDrink(memberId: string): DrinkRecord | undefined {
    const drink = this.drinks.get(memberId);
    return drink ? { ...drink } : undefined;
  }

  saveDrink(drink: DrinkRecord): void {
    this.drinks.set(drink.memberId, { ...drink });
  }

  clearDrink(memberId: string): void {
    this.drinks.delete(memberId);
  }

  hasAward(memberId: string, stamp: string): boolean {
    return this.awards.get(memberId)?.has(stamp) ?? false;
  }

  addAward(memberId: string, stamp: string): void {
    if (!this.awards.has(memberId)) {
      this.awards.set(memberId, new Set());
    }
    this.awards.get(memberId)!.add(stamp);
  }

  listAwards(memberId: string): string[] {
    return [...(this.awards.get(memberId) ?? [])];
  }

  getOrbitRequests(): OrbitRequest[] {
    return this.orbitRequests.map((request) => ({ ...request }));
  }

  addOrbitRequest(request: OrbitRequest): void {
    this.orbitRequests.push({ ...request });
  }

  removeOrbitRequest(from: string, to: string): void {
    this.orbitRequests = this.orbitRequests.filter(
      (request) => !(request.from === from && request.to === to)
    );
  }

  private pairKey(a: string, b: string): string {
    return [a, b].sort().join("\u0000");
  }

  hasOrbitPair(a: string, b: string): boolean {
    return this.orbitPairs.has(this.pairKey(a, b));
  }

  addOrbitPair(a: string, b: string): void {
    this.orbitPairs.add(this.pairKey(a, b));
  }

  removeOrbitPair(a: string, b: string): void {
    this.orbitPairs.delete(this.pairKey(a, b));
  }

  getOrbitPairs(): Array<[string, string]> {
    return [...this.orbitPairs].map((key) => {
      const [a, b] = key.split("\u0000");
      return [a, b] as [string, string];
    });
  }

  getTableMessages(tableId: string): TableMessage[] {
    return (this.tableMessages.get(tableId) ?? []).map((message) => ({
      ...message
    }));
  }

  addTableMessage(message: TableMessage): void {
    const list = this.tableMessages.get(message.tableId) ?? [];
    list.push({ ...message });
    this.tableMessages.set(message.tableId, list);
  }

  getActionResult(actionId: string): import("../protocol.js").ServerResult | undefined {
    const result = this.actionResults.get(actionId);
    return result ? { ...result, data: result.data } : undefined;
  }

  setActionResult(actionId: string, result: import("../protocol.js").ServerResult): void {
    this.actionResults.set(actionId, { ...result });
    if (this.actionResults.size > 1024) this.actionResults.delete(this.actionResults.keys().next().value!);
  }

  getLastSeq(memberId: string): number | undefined {
    return this.lastSeq.get(memberId);
  }

  setLastSeq(memberId: string, seq: number): void {
    this.lastSeq.set(memberId, seq);
  }

  getLot(lotId: string): LotRecord | undefined {
    const lot = this.lots.get(lotId);
    return lot ? { ...lot } : undefined;
  }

  listLots(): LotRecord[] {
    return [...this.lots.values()].map((lot) => ({ ...lot }));
  }

  saveLot(lot: LotRecord): void {
    this.lots.set(lot.id, { ...lot });
  }

  getHouse(houseId: string): HouseRecord | undefined {
    const house = this.houses.get(houseId);
    return house ? { ...house } : undefined;
  }

  listHouses(): HouseRecord[] {
    return [...this.houses.values()].map((house) => ({ ...house }));
  }

  saveHouse(house: HouseRecord): void {
    this.houses.set(house.id, { ...house });
  }

  deleteHouse(houseId: string): void {
    this.houses.delete(houseId);
  }

  getNpc(id: string): NpcStoreRecord | undefined {
    const npc = this.npcs.get(id);
    return npc ? { ...npc } : undefined;
  }

  listNpcs(): NpcStoreRecord[] {
    return [...this.npcs.values()].map((npc) => ({ ...npc }));
  }

  saveNpc(npc: NpcStoreRecord): void {
    this.npcs.set(npc.id, { ...npc });
  }

  clearLotsAndHouses(): void {
    this.lots.clear();
    this.houses.clear();
  }

  getMemberLastVisit(memberId: string): number | undefined {
    return this.memberVisits.get(memberId);
  }

  setMemberLastVisit(memberId: string, at: number): void {
    this.memberVisits.set(memberId, at);
  }
}

export function createTestMembers(): MemberRecord[] {
  return [
    { id: "ana", displayName: "Ana" },
    { id: "ben", displayName: "Ben" },
    { id: "observer", displayName: "Observer" }
  ];
}

export function createTestSeats(mapSeats: Iterable<SeatRecord>): SeatRecord[] {
  return [...mapSeats].map((seat) => ({ ...seat, position: { ...seat.position } }));
}
