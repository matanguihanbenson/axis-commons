export type Direction = "up" | "down" | "left" | "right";

export interface Point {
  x: number;
  y: number;
}

export interface ClientEnvelope {
  seq: number;
  actionId: string;
  intention: Intention;
}

export type Intention =
  | { kind: "join"; memberId: string }
  | { kind: "move"; direction: Direction }
  | { kind: "wave" }
  | { kind: "claimSeat"; seatId: string }
  | { kind: "releaseSeat" }
  | { kind: "orderDrink" }
  | { kind: "chooseCheers" }
  | { kind: "tableChat"; text: string }
  | { kind: "orbitInvite"; memberId: string }
  | { kind: "orbitAccept"; memberId: string }
  | { kind: "orbitDecline"; memberId: string }
  | { kind: "orbitRemove"; memberId: string }
  | { kind: "reconnect"; memberId: string };

export interface ServerResult {
  ok: boolean;
  code?: string;
  message?: string;
  data?: unknown;
}