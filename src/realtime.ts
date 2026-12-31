import type {CityWire} from "./world/city/wire.js";
import {actions} from "./world/kape.js";
import type { World } from "./world/world.js";
import type { ClientEnvelope } from "./protocol.js";
import { travelModes, type Mode } from "./world/city/archipelago.js";
import { isDirection, isPoint } from "./world/validation.js";

const ALLOWED_INTENTIONS = new Set([
  "join","motor","building","voyage","registerCraft","ticket",
  "move", "stride", "survey", "purchase", "furnish", "shift",
  "walk",
  "setAvatar",
  "planMeeting",
  "acceptPlan",
  "declinePlan",
  "cancelPlan",
  "stop",
  "wave",
  "buy", "enterRail", "loadCard", "ride", "hail", "cancelRide", "reportIncident", "greet",
  "claimSeat",
  "claimLot",
  "chooseBlueprint",
  "releaseSeat",
  "orderDrink",
  "chooseCheers",
  "tableChat",
  "orbitInvite",
  "orbitAccept",
  "orbitDecline",
  "orbitRemove",
  "reconnect"
]);

export function isEnvelope(value: unknown): value is ClientEnvelope {
  if (!value || typeof value !== "object") {
    return false;
  }
  const envelope = value as Record<string, unknown>;
  if (typeof envelope.seq !== "number" || !Number.isSafeInteger(envelope.seq) || envelope.seq < 0) {
    return false;
  }
  if (typeof envelope.actionId !== "string" || !envelope.actionId || envelope.actionId.length > 160) {
    return false;
  }
  if (!envelope.intention || typeof envelope.intention !== "object") {
    return false;
  }
  const intention = envelope.intention as Record<string, unknown>;
  if (typeof intention.kind !== "string" || !ALLOWED_INTENTIONS.has(intention.kind)) {
    return false;
  }
  switch (intention.kind) {
    case "purchase": case "furnish":
      return typeof intention.item==="string" && intention.item.length<=32 && Number.isSafeInteger(intention.version)
        && (intention.kind==="purchase" || Number.isInteger(intention.slot));
    case "shift":
      return actions.some(a=>a===intention.action) &&
        (intention.action==="join" || intention.action==="leave" ||
          typeof intention.ticket==="string" && intention.ticket.length<=48) &&
        (intention.choice===undefined || typeof intention.choice==="string" && intention.choice.length<=32) &&
        (intention.step===undefined || Number.isSafeInteger(intention.step));
    case "survey": return typeof intention.place==="string" &&
      (intention.point===null || isPoint(intention.point));
    case "join":
    case "reconnect":
    case "orbitInvite":
    case "orbitAccept":
    case "orbitDecline":
    case "orbitRemove":
    case "acceptPlan":
    case "declinePlan":
    case "cancelPlan":
      return typeof intention.memberId === "string";
    case "planMeeting": return typeof intention.memberId==="string" &&
      typeof intention.slot==="string" && ["morning","afternoon","evening"].includes(intention.slot);
    case "building": return typeof intention.action==="string" &&
      ["enter","lift","claim","release","unlock","exit","lights"].includes(intention.action) &&
      (intention.building===undefined || typeof intention.building==="string") &&
      (intention.value===undefined || Number.isInteger(intention.value));
    case "motor": return typeof intention.command==="string" &&
      ["enter","street","register","board","out","drive","park","faster","slower","brake","left","right","cancel"].includes(intention.command) &&
      (intention.target===undefined || typeof intention.target==="string") &&
      (intention.value===undefined || Number.isInteger(intention.value));
    case "ticket": return typeof intention.to==="string";
    case "registerCraft": return travelModes.includes(intention.mode as Mode);
    case "voyage": return travelModes.includes(intention.mode as Mode) && typeof intention.to==="string" && isPoint(intention.target);
    case "enterRail": return typeof intention.station==="string";
    case "loadCard": return true;
    case "hail": return (intention.mode==="taxi" || intention.mode==="bus") && isPoint(intention.target);
    case "ride": return typeof intention.line==="string";
    case "reportIncident": return typeof intention.callId==="string";
    case "greet": return typeof intention.actorId==="string";
    case "buy":
      return typeof intention.stallId === "string";
    case "stop": return intention.finishStep===undefined || typeof intention.finishStep==="boolean";
    case "stride": return isDirection(intention.direction) && typeof intention.mapRevision==="string" &&
      typeof intention.single==="boolean";
    case "move":
      if (!isDirection(intention.direction)) {
        return false;
      }
      return intention.mapRevision === undefined || typeof intention.mapRevision === "string";
    case "walk":
      if (!isPoint(intention.destination)) {
        return false;
      }
      return intention.mapRevision === undefined || typeof intention.mapRevision === "string";
    case "setAvatar":
      return typeof intention.avatar === "string";
    case "tableChat":
      return typeof intention.text === "string";
    case "claimSeat":
      return typeof intention.seatId === "string";
    case "claimLot":
      return typeof intention.lotId === "string";
    case "chooseBlueprint":
      return typeof intention.lotId === "string" && typeof intention.blueprintId === "string";
    default:
      return true;
  }
}

export function cityPackets(world:World) {
  // Snapshot a street once per tick. Per-passenger overlays and remote
  // visibility filtering must never mutate another passenger's snapshot.
  let packet:string|undefined,city:ReturnType<typeof world.cityFrame>|undefined;
  const halls=new Map<string,ReturnType<typeof world.hallFrame>>();
  const serialized=new Map<string,string>();
  const islands=new Map<string,ReturnType<typeof world.cityFrame>>();
  const hallAt=(place:string)=>{
    if(!halls.has(place)) halls.set(place,world.hallFrame(place));
    return halls.get(place);
  };
  return (memberId:string, socket:{send(payload:string):void}, wire?:CityWire)=>{
    const place=world.getPlace(memberId);
    const journey=world.roadView(memberId);
    if(journey) {
      wire?.forget(socket);
      // Only the passenger receives their camera track. A traveler
      // approaching another shore needs traffic, not its member roster.
      if(journey.place==="town-square") {
        const frame={...(city??=world.cityFrame())};
        if(place!==journey.place) {
          frame.riders=frame.riders.filter(r=>r.npc);
          frame.drivers=frame.drivers?.map(d=>({...d,id:""}));
          frame.waves=[];
        }
        socket.send(JSON.stringify({...frame,journey}));
      } else {
        const hall=hallAt(journey.place);
        if(hall) socket.send(JSON.stringify({...hall,journey}));
      }
    } else if (place==="town-square") {
      city??=world.cityFrame();
      socket.send(wire?wire.packet(socket,city):(packet??=JSON.stringify(city)));
    } else {
      const hall=hallAt(place);
      if(wire?.regional && hall?.motors) {
        let island=islands.get(place);
        if(!island) {
          island={...hall,type:"city",cars:[],riders:[],calls:[],waves:[]};
          islands.set(place,island);
        }
        socket.send(wire.packet(socket,island));
        return;
      }
      wire?.forget(socket);
      if(hall) {
        let payload=serialized.get(place);
        if(!payload) {
          payload=JSON.stringify(hall);
          serialized.set(place,payload);
        }
        socket.send(payload);
      }
    }
  };
}

export function presence(world:World,memberId:string,batch?:ReturnType<World["snapshotBatch"]>,
  wire?:import("./presenceWire.js").PresenceWire,socket?:object) {
  const snapshot=batch?batch(memberId):world.getSnapshot(world.getPlace(memberId),memberId);
  const plans = world.getPlansForMember(memberId);
  const planRequests = world.getPlanRequestsForMember(memberId);
  if(wire && socket) return wire.packet(socket,memberId,{...snapshot,plans,planRequests});
  return JSON.stringify({ type: "presence", ...snapshot, plans, planRequests });
}
