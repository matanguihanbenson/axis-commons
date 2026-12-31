export type Direction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "up-left"
  | "up-right"
  | "down-left"
  | "down-right";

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
  | import("./world/living.js").ShopIntent
  | import("./world/living.js").DecorIntent
  | import("./world/kape.js").ShiftIntent
  | import("./world/city/archipelago.js").TravelIntent
  | import("./world/city/properties.js").BuildingIntent
  | import("./world/city/decks.js").MotorIntent
  | { kind: "join"; memberId: string }
  | { kind: "move"; direction: Direction; mapRevision?: string }
  | { kind: "walk"; destination: Point; mapRevision?: string }
  | { kind: "setAvatar"; avatar: string }
  | { kind: "planMeeting"; memberId: string; slot: string }
  | { kind: "acceptPlan"; memberId: string }
  | { kind: "declinePlan"; memberId: string }
  | { kind: "cancelPlan"; memberId: string }
  | { kind: "stride"; direction: Direction; mapRevision: string; single: boolean }
  | { kind: "stop"; finishStep?: boolean }
  | { kind: "survey"; place:string; point:Point|null }
  | { kind: "wave" }
  | { kind: "enterRail"; station:string }
  | { kind: "loadCard" }
  | { kind: "hail"; mode:"taxi"|"bus"; target:Point }
  | { kind: "ride"; line:string }
  | { kind: "cancelRide" }
  | { kind: "reportIncident"; callId:string }
  | { kind: "greet"; actorId:string }
  | { kind: "buy"; stallId: string }
  | { kind: "claimSeat"; seatId: string }
  | { kind: "claimLot"; lotId: string }
  | { kind: "chooseBlueprint"; lotId: string; blueprintId: string }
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
