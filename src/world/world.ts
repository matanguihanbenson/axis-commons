import {passengers} from "./city/islandLinks.js";
import {Activity} from "./city/activity.js";
import {allowedLook} from "./character.js";
import {itinerary,main} from "./city/voyage.js";
import {worldPosition} from "./city/traffic.js";
import {trainAt,trains} from "./city/transit.js";
import {readCheckpoint,type Checkpoint} from "./checkpoint.js";
import {RoadNetwork} from "./city/roadNetwork.js";
import {regionalTraffic} from "./city/freight.js";
import {bridgeHeight} from "./city/islandSchedule.js";
import {islandMap,outer,Passage,type Passport} from "./city/archipelago.js";
import {phoneLine} from "./city/ridePlanner.js";
import { climateAt } from "./city/climate.js";
import { Residences } from "./city/residences.js";
import {Living,type Life} from "./living.js";
import {Kape,type Counter} from "./kape.js";
import { inside, interiorMap, sharedEntrance, type ResidenceView } from "./city/properties.js";
import { PlayerCars } from "./city/playerCars.js";
import { deckAt, deckMap, type GarageView } from "./city/decks.js";
import { COUNTER, GATE, FARE, LOAD, hallId, stationFor } from "./city/station.js";
import { City } from "./city/simulation.js";
import { LINES, routeById, nearStop } from "./city/transit.js";
import type { ClientEnvelope, Direction, Point, ServerResult } from "../protocol.js";
import { MARKET, STATIONS, VISIT_TICKETS } from "./townSquareLayout.js";
import { isWalkable, manhattan, findPath, getExit } from "./map.js";
import type { TileMap } from "./map.js";
import {isDirection,isPoint} from "./validation.js";
import type { HouseRecord, LotRecord, WorldStore } from "./store.js";
import {
  directionDelta, stridePath,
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
  liveCalendar=false;
  private city?:City;
  private readonly roads=new RoadNetwork();
  private readonly passage=new Passage(this.roads);
  private regionalStarted=false;

  private readonly surveys=new Map<string,{place:string;point:Point}>();
  private activity=new Activity();

  activeDistricts(place:string) {return this.activity.places.get(place);}
  roadView(id:string) {
    const t=this.passage.players.get(id)?.trip;
    return t && !t.arrived?itinerary(t,this.streets().clock):undefined;
  }
  private destination(place:string) {
    if(outer(place) && !this.maps.has(place)) this.maps.set(place,islandMap(place));
    return this.maps.get(place);
  }
  readonly residences=new Residences();
  readonly life=new Living();
  readonly kape=new Kape(this.life,()=>climateAt(this.city?.clock??0,this.city?.date,this.city?.surface));
  readonly cars=new PlayerCars();
  private readonly cards=new Map<string,number>();

  private placeMap(place:string) {
    const room=inside(place);
    if(room && !this.maps.has(place)) this.maps.set(place,interiorMap(room));
    const deck=deckAt(place);
    if(deck && !this.maps.has(place)) this.maps.set(place,deckMap(deck));
    return this.destination(place);
  }

  private transfer(id:string,place:string,at:Point) {
    const map=this.placeMap(place);
    if(!map) return false;
    const free=this.findAvailableSpawn(map,place,id,at);
    if (!free) return false;
    this.activePaths.delete(id);
    this.surveys.delete(id);
    this.memberPlace.set(id,place);
    this.store.setPosition(id,free);
    return true;
  }

  private cancelTrip(id:string) {
    const trip=this.city?.bookings.get(id);
    if (!trip || !this.city?.cancel(id)) return false;
    if(trip.line.hail && this.inTransit(id,this.now())) this.stop(id);
    if (trip.line.mode==="train") {
      this.cards.set(id,(this.cards.get(id)??0)+FARE);
      this.transfer(id,hallId(trip.line.from.id),GATE);
    }
    return true;
  }
  private readonly lastMoveAt = new Map<string, number>();
  private readonly lastMoveDurationMs = new Map<string, number>();
  private readonly activePaths = new Map<string, {
    start: Point;
    waypoints: Point[];
    startedAt: number;
    stepDurationsMs: number[];
    held?:boolean;
  }>();
  private readonly purchases = new Map<string, string[]>();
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
    for(const id of this.connected)
      if(this.currentPlaceId(id)===placeId && !this.isTravelling(id)) return true;
    return false;
  }

  private tickNpcs(now: number,places?:Set<string>): boolean {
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
          places?.add(state.placeId);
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
        places?.add(state.placeId);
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

  private streets() {
    if(!this.city) {
      this.city=new City(Math.random,308,this.residences,this.cars);
      if(this.liveCalendar) this.city.date=new Date(this.now()).toISOString().slice(0,10);
    }
    return this.city;
  }

  private walkProgress(id:string,now:number) {
    const path=this.activePaths.get(id);
    if(!path) return {at:this.store.getPosition(id),next:undefined};
    const n=completedWalkSteps(path.stepDurationsMs,now-path.startedAt);
    return {at:n?path.waypoints[n-1]:path.start,next:path.waypoints[n]};
  }

  // Store account progress separately from the last safe return point.
  progress() {
    return {
      cards:[...this.cards], bags:[...this.purchases],
      craft:[...this.passage.players].map(([id,{owned,ticket}])=>({id,owned,ticket})),
      plans:[...this.meetingPlans], requests:[...this.meetingRequests],
      shared:[...this.sharedTables], proposed:[...this.proposedThisVisit],
      cheers:[...this.cheers].map(([table,people])=>({table,people:[...people]}))
    };
  }

  restoreProgress(saved:ReturnType<World["progress"]>) {
    for(const [id,n] of saved.cards) this.cards.set(id,n);
    for(const [id,bag] of saved.bags) this.purchases.set(id,bag);
    for(const {id,owned,ticket} of saved.craft) this.passage.players.set(id,{owned,ticket});
    for(const [key,plan] of saved.plans) this.meetingPlans.set(key,plan);
    for(const [key,request] of saved.requests) this.meetingRequests.set(key,request);
    for(const key of saved.shared) this.sharedTables.add(key);
    for(const key of saved.proposed) this.proposedThisVisit.add(key);
    for(const {table,people} of saved.cheers) this.cheers.set(table,new Set(people));
  }

  checkpoint():Checkpoint {
    const members:Checkpoint["members"]=[];
    const now=this.now();
    for(const [id,place] of this.memberPlace) {
      const {at}=this.walkProgress(id,now);
      if(at) members.push({id,place,position:{x:at.x,y:at.y}});
    }
    return {version:1,clock:this.city?.clock??0,surface:this.city?.surface,members};
  }

  restore(data:unknown) {
    const saved=readCheckpoint(data);
    const city=this.streets();
    city.clock=saved.clock;
    city.surface=saved.surface;
    for(const {id,place,position} of saved.members) {
      if(!this.store.getMember(id)) continue;
      const room=inside(place);
      if(room?.unit) {
        const key=this.residences.view(place,id)[room.b.kind];
        if(key?.building!==room.b.id || key.unit!==room.unit) continue;
      }
      const map=this.placeMap(place);
      if(!map) continue;
      this.memberPlace.set(id,place);
      this.store.setPosition(id,isWalkable(map,position)?{...position}:map.spawn);
    }
  }

  private isTravelling(memberId:string) {
    const trip=this.passage.players.get(memberId)?.trip;
    return !!trip&&!trip.arrived;
  }

  hasTownPlayers() {
    return [...this.connected].some(id=>outer(this.currentPlaceId(id)) || this.currentPlaceId(id)==="town-square" || deckAt(this.currentPlaceId(id)) || inside(this.currentPlaceId(id)) || stationFor(this.currentPlaceId(id)));
  }

  stepCity(ms:number,streetBudget=ms) {
    if (!this.hasTownPlayers()) return false;
    const city=this.streets();
    const now=this.now();
    if(this.liveCalendar) city.date=new Date(now).toISOString().slice(0,10);
    const previousNight=climateAt(city.clock,city.date,city.surface).night;
    if(!this.regionalStarted) {
      regionalTraffic(this.roads);
      this.regionalStarted=true;
    }
    const pedestrians:Point[]=[];
    const outside=new Map<string,Point[]>();
    const activity=this.activity=new Activity();
    for(const id of this.connected) {
      const place=this.currentPlaceId(id);
      const trip=this.passage.players.get(id)?.trip;
      if(trip && !trip.arrived) {
        activity.passenger(trip,city.clock);
        continue;
      }
      const camera=this.surveys.get(id);
      if(camera?.place===place) activity.observe(place,camera.point);
      if(place!==main && !outer(place)) {
        const door=inside(place)?.b.door??deckAt(place)?.door??stationFor(place);
        if(door) activity.observe(main,door);
        continue;
      }
      if(outer(place) && !outside.has(place)) outside.set(place,[]);
      const row=place===main?pedestrians:outside.get(place)!;
      const {at,next}=this.walkProgress(id,now);
      const ride=city.bookings.get(id);
      const car=ride?.job?.car;
      // A dispatched driver can be several districts away from the caller.
      if(car) activity.observe(main,worldPosition(car));
      const train=ride?.vehicle?trains.indexOf(ride.vehicle):-1;
      if(train>=0) activity.observe(main,trainAt(city.clock/1000,train));
      else if(at && !ride?.vehicle) activity.observe(place,at);
      if(this.cars.seated(id) || ride?.vehicle || ride?.platformSlot!==undefined) continue;
      for(const p of [at,next])
        if(p && (row===pedestrians || !bridgeHeight(p))) row.push(p);
    }
    if(activity.places.has(main)) for(const car of city.fleet)
      if(car.owner && this.connected.has(car.owner) && car.state!=="depot") activity.observe(main,worldPosition(car));
    let changed=false;
    city.step(ms,pedestrians,(id,point,line)=>{
      const station=line.mode==="train" && STATIONS.find(s=>s.x===point.x && s.y===point.y);
      const arrived=station ? this.transfer(id,hallId(station.id),GATE) : this.transfer(id,"town-square",point);
      if(arrived && line.hail) {
        const end=this.findAvailableSpawn(this.currentMap(id),"town-square",id,line.hail.target);
        if(end && nearStop(end,line.hail.target)) this.walk(id,end);
      }
      changed=changed || arrived;
    },streetBudget,this.roads,outside,activity);
    if(this.passage.advance(city.clock,(id,place,p)=>{
      if(!this.transfer(id,place,p)) return false;
      if(this.passage.players.get(id)?.trip?.mode==="car") this.cars.valet(id,place,p);
      return true;
    })) changed=true;
    const parking=activity.places.has(main) && this.cars.step(city.clock,city.fleet,
      (id,place,p)=>this.transfer(id,place,p),id=>this.connected.has(id));
    return parking || changed || previousNight!==climateAt(city.clock,city.date,city.surface).night;
  }

  hallFrame(place:string) {
    const station=stationFor(place);
    const deck=deckAt(place);
    if(outer(place)) {
      const {clock,date,surface}=this.streets();
      return {type:"hall",place,clock,date,surface,serverNow:this.now(),motors:this.roads.poses(place),
        actors:[...passengers(place,clock),...this.cars.islandCars(place)]};
    }
    if (!station && !deck && !inside(place)) return;
    const city=this.streets();
    if(!station) return {type:"hall",place,clock:city.clock,serverNow:this.now(),actors:city.homes.visitors(place),
      vehicles:deck?city.homes.parked(place):undefined};
    return {type:"hall",place,clock:city.clock,serverNow:this.now(),actors:city.halls.poses(station.id,city.clock)};
  }

  cityFrame() {
    const frame=this.streets().snapshot(this.now(),id=>this.connected.has(id) && this.currentPlaceId(id)==="town-square");
    frame.motors=this.roads.poses("town-square");
    frame.actors.push(...passengers("town-square",frame.clock),...this.cars.islandCars("town-square"));
    return frame;
  }

  private streetAction(id:string|null,intent:Extract<ClientEnvelope["intention"],
    {kind:"enterRail"|"loadCard"|"hail"|"ride"|"cancelRide"|"reportIncident"|"greet"}>): ServerResult {
    if (!id || !this.connected.has(id)) return fail("Join the town first.");
    const place=this.currentPlaceId(id), hall=stationFor(place);
    const city=this.streets();
    const position=this.store.getPosition(id);
    const ready=position && !this.inTransit(id,this.now());
    const balance=this.cards.get(id)??0;
    if (intent.kind==="enterRail") {
      const station=STATIONS.find(s=>s.id===intent.station);
      if (place!=="town-square" || !station || !ready || !nearStop(position,station) || city.bookings.has(id))
        return fail("Walk to the station entrance before entering.");
      const target=this.maps.get(hallId(station.id))!;
      return this.transfer(id,target.id,target.spawn)?ok({entered:station.id}):fail("The hall is full. Try again shortly.");
    }
    if (intent.kind==="loadCard") {
      if (!hall || !ready || !nearStop(position,COUNTER)) return fail("Walk to the counter. Your balance is unchanged.");
      if (balance>=LOAD) return fail("Your card already has enough credit. Tap at a gate.");
      this.cards.set(id,balance+LOAD);
      return ok({balance:balance+LOAD});
    }
    if (intent.kind==="ride" && hall) {
      const line=routeById.get(intent.line);
      if (line?.mode!=="train" || line.from.id!==hall.id || !ready || !nearStop(position,GATE))
        return fail("Choose a departure here and walk to the turnstile. No fare was charged.");
      if (balance<FARE) return fail("Card empty. Load it for free at the counter.");
      if (!city.book(id,line)) return fail("You already booked this trip.");
      if (!this.transfer(id,"town-square",{x:hall.x,y:hall.y})) {
        city.cancel(id);
        return fail("The platform is full. No fare was charged.");
      }
      this.cards.set(id,balance-FARE);
      return ok({line:line.id,balance:balance-FARE});
    }
    if (place!=="town-square") return fail("Leave the building to use street services.");
    if (intent.kind==="cancelRide") return this.cancelTrip(id)?ok({cancelled:true}):fail("Only a waiting trip can be cancelled.");
    if(intent.kind==="hail") {
      if(!ready) return fail("Stop walking before requesting a pickup. No trip was booked.");
      if(city.bookings.has(id)) return fail("You have a trip already. Cancel it before booking another.");
      const target={x:intent.target.x,y:intent.target.y};
      const map=this.currentMap(id);
      const shared=intent.mode==="bus" && city.jobs.find(j=>j.kind==="bus" && j.line?.hail &&
        (j.stage==="waiting" || j.stage==="responding") && manhattan(j.line.hail.target,target)===0 &&
        manhattan(j.line.from,position)<=9)?.line;
      const line=shared && shared.hail ? {...shared,hail:{...shared.hail}}:
        phoneLine(map,position,target,intent.mode,this.occupied(place,id),city.fleet);
      if(!line?.hail) return fail("No suitable street route. Choose another destination at least a block away.");
      const curb={x:line.from.x,y:line.from.y};
      const wait=shared?this.findAvailableSpawn(map,place,id,curb):curb;
      if(!wait || !nearStop(wait,curb)) return fail("This curb is full. Try a nearby street.");
      const approach=this.walk(id,wait);
      if(!approach.ok) return approach;
      const path=this.activePaths.get(id);
      line.hail.readyAt=city.clock+(path?totalWalkDurationMs(path.stepDurationsMs):0);
      city.book(id,line);
      return ok({line:line.id,pickup:line.from,drop:line.to});
    }
    if (intent.kind==="reportIncident") return city.report(intent.callId)?ok({reported:true}):fail("This incident has already been handled.");
    if (intent.kind==="greet") {
      if (!city.residents.some(c=>c.id===intent.actorId) && this.npcs.get(intent.actorId)?.placeId!=="town-square" &&
          !city.jobs.some(j=>j.car?.id+"/staff"===intent.actorId && j.stage==="helping")) return fail("That person has moved on.");
      city.greet(intent.actorId);
      return ok({waved:true});
    }
    const line=routeById.get(intent.line);
    if (line?.mode==="train") return fail("Enter the station and tap your card at the turnstile.");
    if (!line || !ready || !nearStop(position,line.from))
      return fail("Walk to the pickup point first. No ride was booked.");
    if (!city.book(id,line)) return fail("You already have a trip. Cancel it before choosing another.");
    return ok({line:line.id});
  }

  private occupied(placeId: string, memberId: string): Set<string> {
    const occupied = new Set<string>();
    for (const member of this.store.listMembers()) {
      const trip=this.city?.bookings.get(member.id);
      if (this.isTravelling(member.id) || this.cars.seated(member.id) || trip?.vehicle || trip?.platformSlot!==undefined) continue;
      if (member.id === memberId || !this.connected.has(member.id) || this.currentPlaceId(member.id) !== placeId) {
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

    return occupied;
  }

  private inTransit(memberId: string, now: number): boolean {
    const route = this.activePaths.get(memberId);
    return !!route && route.startedAt + totalWalkDurationMs(route.stepDurationsMs) > now;
  }

  private buy(memberId: string, stallId: string): ServerResult {
    const stall = MARKET.find(entry => entry.id === stallId);
    const position = this.store.getPosition(memberId);
    if (!stall || !position || this.currentPlaceId(memberId) !== "town-square" ||
      this.inTransit(memberId, this.now()) || manhattan(position, stall) > 1) {
      return fail("Walk up to the stall first. You still have your tickets.");
    }
    const items = this.purchases.get(memberId) ?? [];
    if (items.length >= VISIT_TICKETS) return fail("All tickets used for this visit. Your bag is unchanged.");
    const bag = [...items, stall.item];
    this.purchases.set(memberId, bag);
    return ok({ item: stall.item, bag, tickets: VISIT_TICKETS - bag.length });
  }

  private findAvailableSpawn(
    map: TileMap,
    placeId: string,
    memberId: string,
    origin: Point = map.spawn
  ): Point | undefined {
    const occupied = this.occupied(placeId, memberId);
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

    const booked=activeMember && this.city?.bookings.get(activeMember);
    if(envelope.intention.kind==="survey") {
      const {place,point}=envelope.intention;
      if(!activeMember || !this.connected.has(activeMember) || this.currentPlaceId(activeMember)!==place ||
        (place!==main && !outer(place))) return {memberId,result:fail("That view is unavailable."),fresh:false};
      const map=this.currentMap(activeMember);
      if(point && (!isPoint(point) || !Number.isInteger(point.x) || !Number.isInteger(point.y) ||
        point.x<0 || point.x>=map.width || point.y<0 || point.y>=map.height))
        return {memberId,result:fail("That view is outside the island."),fresh:false};
      if(!point) this.surveys.delete(activeMember);
      else this.surveys.set(activeMember,{place,point:{x:point.x,y:point.y}});
      result=ok({});
    } else if(activeMember && this.isTravelling(activeMember) && !["join","reconnect"].includes(envelope.intention.kind)) {
      result=fail("You are travelling. Wait for arrival before moving.");
    } else if(activeMember && this.cars.seated(activeMember) &&
       !["motor","join","reconnect","reportIncident"].includes(envelope.intention.kind)) {
      result=fail("Park and get out before walking or using other services.");
    } else if (booked && ["walk","stride","move","stop","buy","claimLot","claimSeat"].includes(envelope.intention.kind)) {
      result=fail(booked.vehicle ? "You are riding. Wait until the next stop." : "Cancel your pickup before walking away.");
    } else switch (envelope.intention.kind) {
      case "shift":
      case "purchase":
      case "furnish": {
        const id=activeMember,intent=envelope.intention;
        if(!id || !this.connected.has(id)) {result=fail("Join the game first.");break;}
        const place=this.currentPlaceId(id);
        if(intent.kind==="shift") {
          if(place!=="cafe-corner") result=fail("Enter Kape to start a shift.");
          else if(this.store.getMemberSeat(id)) result=fail("Stand up to work at the counter.");
          else result=this.kape.act(id,intent,this.now());
        } else {
          const room=inside(place),key=this.residences.view(place,id).apartment;
          const home=!!room?.unit && room.b.kind==="apartment" && room.b.id===key?.building && key.unit===room.unit;
          const error=this.life.shop(id,intent,home);
          result=error?fail(error):ok({});
        }
        break;
      }
      case "registerCraft":
      case "ticket":
      case "voyage": {
        const id=activeMember,at=id && this.store.getPosition(id);
        if(!id || !at || !this.connected.has(id)) result=fail("Join the game first.");
        else if(booked || this.inTransit(id,this.now())) result=fail("Finish your current walk or trip before boarding.");
        else {
          const reason=this.passage.act(id,this.currentPlaceId(id),at,envelope.intention,
            this.streets().clock,place=>this.destination(place),this.cars.touringModel(id,this.currentPlaceId(id)));
          result=reason?fail(reason):ok({accepted:true});
        }
        break;
      }
      case "building":
      case "motor": {
        const id=activeMember;
        const at=id && this.store.getPosition(id);
        if(!id || !at || !this.connected.has(id)) result=fail("Join the game first.");
        else if(booked || this.inTransit(id,this.now())) result=fail("Finish your trip or walk first.");
        else if(envelope.intention.kind==="building") {
          this.streets();
          result=this.residences.handle(id,this.currentPlaceId(id),at,envelope.intention,
          (owner,place,p)=>this.transfer(owner,place,p));
        } else result=this.cars.handle(id,this.currentPlaceId(id),at,envelope.intention,this.streets().clock,
          (owner,place,p)=>this.transfer(owner,place,p));
        break;
      }
      case "loadCard":
      case "enterRail":
      case "hail":
      case "ride":
      case "cancelRide":
      case "reportIncident":
      case "greet":
        result=this.streetAction(activeMember,envelope.intention);
        break;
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
      case "stride": {
        const {direction,mapRevision,single}=envelope.intention;
        result=activeMember?this.walk(activeMember,direction,mapRevision,this.now(),single):fail("Join first.");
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
      case "buy":
        result = activeMember ? this.buy(activeMember, envelope.intention.stallId) : fail("Join first.");
        break;
      case "stop": {
        if (activeMember === null) {
          result = fail("Join first.");
        } else {
          result = envelope.intention.finishStep?this.finishStride(activeMember):this.stop(activeMember);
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
    if (this.cars.seated(memberId) ||
        (this.memberPlace.has(memberId) && (!placeId || this.passage.players.has(memberId)))) {
      if(this.activePaths.has(memberId)) this.stop(memberId);
      return this.reconnect(memberId);
    }
    if(placeId && outer(placeId)) return fail("Arrive by a scheduled service.");
    if(placeId && inside(placeId)) return fail("Enter through the building door.");
    const spawnPlaceId = placeId && this.maps.has(placeId) ? placeId : this.defaultPlaceId;
    const map = this.maps.get(spawnPlaceId)!;
    const spawn = this.findAvailableSpawn(map, spawnPlaceId, memberId);
    if (!spawn) {
      return fail("No open start tile is available in this place. Try again later.");
    }
    this.releaseExpiredLots(this.now());
    this.store.setMemberLastVisit(memberId, this.now());
    this.cancelTrip(memberId);
    this.city?.cancel(memberId,true);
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
    this.activePaths.delete(memberId);
    this.purchases.delete(memberId);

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

    if (this.inTransit(memberId, now)) return fail("Finish the current step first.");
    const occupied = this.occupied(placeId, memberId);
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
      this.kape.leave(memberId);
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

  private finishExit(memberId: string, destination: Point) {
    const exit = getExit(this.currentMap(memberId), destination);
    if (!exit) return;
    const map = this.maps.get(exit.to)!;
    const position = this.findAvailableSpawn(map, exit.to, memberId, exit.toTile);
    this.activePaths.delete(memberId);
    if (!position) return fail("No arrival space. Stay here and try again later.");
    this.kape.leave(memberId);
    this.memberPlace.set(memberId, exit.to);
    this.store.setPosition(memberId, position);
    return ok({ place: exit.to, position, revision: map.revision, path: [], stepDurationsMs: [] });
  }

  private finishStride(id:string):ServerResult {
    const route=this.activePaths.get(id),now=this.now();
    if(!route?.held) return ok({});
    const n=completedWalkSteps(route.stepDurationsMs,now-route.startedAt);
    if(n>=route.waypoints.length) return ok({});
    const position=route.waypoints[n];
    const path=route.waypoints.slice(0,n+1),stepDurationsMs=route.stepDurationsMs.slice(0,n+1);
    this.activePaths.set(id,{...route,held:false,waypoints:path,stepDurationsMs});
    this.store.setPosition(id,position);
    this.lastMoveDurationMs.set(id,totalWalkDurationMs(stepDurationsMs));
    return ok({position,path,pathStart:route.start,startedAt:route.startedAt,stepDurationsMs});
  }

  walk(
    memberId: string,
    goal: Point | Direction,
    mapRevision?: string,
    now = this.now(),
    single=false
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
    if(typeof goal==="string" ? !isDirection(goal) : !isPoint(goal)) return fail("That move is not allowed.");

    // A redirect keeps the segment already on screen, including its original clock.
    const active = this.activePaths.get(memberId);
    const completed = active ? completedWalkSteps(active.stepDurationsMs, now - active.startedAt) : 0;
    const next = active?.waypoints[completed];
    const origin = next ?? position;
    const occupied=this.occupied(placeId,memberId);
    const stride=typeof goal==="string"?stridePath(origin,goal,single,
      p=>isWalkable(map,p) && !occupied.has(p.x+","+p.y),p=>!!getExit(map,p)):undefined;
    if(stride && !stride.length) {
      if(active?.held && next) {
        const trimmed=this.finishStride(memberId);
        return ok({...trimmed.data as object,blocked:true});
      }
      return fail("Path blocked. Turn or use a marked crossing.");
    }
    let destination=typeof goal==="string"?stride!.at(-1)!:goal;
    // Simultaneous arrivals can share the approach to a desk, doorway or stop.
    const pickups=placeId==="town-square" ? LINES.map(line=>line.from) : stationFor(placeId) ? [COUNTER,GATE] : [];
    if (occupied.has(destination.x+","+destination.y) &&
        (sharedEntrance(placeId,destination) || pickups.some(p=>p.x===destination.x && p.y===destination.y))) {
      const alternate=this.findAvailableSpawn(map,placeId,memberId,destination);
      if (alternate && nearStop(alternate,destination)) destination=alternate;
    }
    const path = stride??findPath(map, origin, destination, occupied);
    if (!path) return fail("That path is blocked. Choose an open tile or a marked crossing.");
    let start = origin;
    let startedAt = now;
    if (active && next) {
      start = completed === 0 ? active.start : active.waypoints[completed - 1];
      startedAt = active.startedAt + elapsedWalkStepMs(active.stepDurationsMs, completed);
      path.unshift(next);
    } else if (now < (this.lastMoveAt.get(memberId) ?? 0) + (this.lastMoveDurationMs.get(memberId) ?? 0)) {
      return fail("Finish the current step first.");
    }
    const durations = path.map((tile, i) => walkStepDurationMs(i ? path[i - 1] : start, tile));
    if (this.store.getMemberSeat(memberId) !== undefined) this.releaseSeat(memberId);
    this.store.setPosition(memberId, destination);
    if (path.length) {
      this.lastMoveAt.set(memberId, startedAt);
      this.lastMoveDurationMs.set(memberId, totalWalkDurationMs(durations));
      this.activePaths.set(memberId, { start, waypoints: path, startedAt, stepDurationsMs: durations,held:!!stride && !single });
    } else {
      this.activePaths.delete(memberId);
      // A doorway is also the arrival tile. An explicit click can go straight back.
      const arrival = this.finishExit(memberId, destination);
      if (arrival) return arrival;
    }
    return ok({ place: placeId, position: destination, destination, map: placeId, revision: map.revision,
      path, pathStart: start, startedAt, stepMs: durations[0] ?? 0, stepDurationsMs: durations });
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
    if (!allowedLook(avatar)) {
      return fail("That avatar is not available.");
    }
    this.store.setAvatar(memberId, avatar);
    return ok({ avatar });
  }

  private pairKey(a: string, b: string): string {
    return [a, b].sort().join("\0");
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
    if(this.kape.onDuty(memberId)) return fail("End your shift before taking a seat.");
    if (this.inTransit(memberId, now)) return fail("Walk up to the chair before sitting.");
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

    // Reconnecting at a different chair relinquishes the original hold.
    for(const old of this.store.listSeats()) {
      if(old.id===seat.id || old.heldFor!==memberId) continue;
      old.heldFor=null;
      old.heldUntil=null;
      this.store.saveSeat(old);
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
    this.kape.leave(memberId);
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
    this.stop(memberId, now);
    this.cancelTrip(memberId);
    this.surveys.delete(memberId);
    this.connected.delete(memberId);
    if(!this.connected.size) this.activity=new Activity();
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
    const origin = this.store.getPosition(memberId) ?? map.spawn;
    const free = this.findAvailableSpawn(map, placeId, memberId, origin);
    if (!free) return fail("No open tile here. Try reconnecting in a moment.");
    this.store.setPosition(memberId, free);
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
    if (this.inTransit(memberId, now)) return fail("Finish walking to the lot first.");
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

  // Live animation and walking end when a place empties. Only durable
  // deadlines need to wake a sleeping host.
  nextActivityAt(): number | null {
    const deadlines: number[] = [];
    for (const [id, route] of this.activePaths) {
      if (getExit(this.currentMap(id), route.waypoints[route.waypoints.length - 1])) {
        deadlines.push(route.startedAt + totalWalkDurationMs(route.stepDurationsMs));
      }
    }
    for (const state of this.npcs.values()) {
      if (state.pausedAt !== null || !this.isPlaceActive(state.placeId)) continue;
      const job = NPC_JOBS.find(job => job.id === state.jobId)!;
      deadlines.push(state.stepStartedAt + stepDurationMs(job.steps[state.loopIndex], state.position));
    }
    return deadlines.length ? Math.min(...deadlines) : null;
  }

  nextAlarmAt(now = this.now()): number | null {
    const due=Math.min(this.nextActivityAt()??Infinity,this.nextPersistentAt(now)??Infinity);
    return Number.isFinite(due)?due:null;
  }

  nextPersistentAt(now = this.now()): number | null {
    const deadlines: number[] = [];
    for (const seat of this.store.listSeats()) {
      if (seat.heldUntil !== null) deadlines.push(seat.heldUntil);
    }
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
    for (const seat of this.store.listSeats()) {
      if (seat.heldUntil === null || now < seat.heldUntil) continue;
      seat.heldFor = seat.heldUntil = null;
      this.store.saveSeat(seat);
      changed = true;
    }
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
    return this.runActivity(now) || changed;
  }

  runActivity(now=this.now(),places?:Set<string>):boolean {
    let changed=false;
    for (const [id, route] of this.activePaths) {
      if (this.inTransit(id, now)) continue;
      const source=this.currentPlaceId(id);
      if (this.finishExit(id, route.waypoints[route.waypoints.length - 1])?.ok) {
        places?.add(source);
        places?.add(this.currentPlaceId(id));
        changed=true;
      }
    }
    return this.tickNpcs(now,places) || changed;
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

  // A batch lives for one publication only. Cache the public roster,
  // never a member's bag, private ride, accounts or social details.
  snapshotBatch() {
    const shared=new Map<string,ReturnType<World["getSnapshot"]>>();
    return (id:string)=>{
      const place=this.getPlace(id);
      let base=shared.get(place);
      if(!base) {
        // A scoped publication must never consume another place's due
        // NPC, doorway or persistent event. The host runs those deadlines.
        base=this.publicSnapshot(place,this.now());
        shared.set(place,base);
      }
      return this.personalize(base,id);
    };
  }

  private personalize(base:ReturnType<World["getSnapshot"]>,id:string) {
    const place=base.place;
    return {...base,
      passport:this.passage.players.get(id),
      members:base.members.map(m=>m.id===id?
        {...m,drink:this.store.getDrink(id),awards:this.store.listAwards(id)}:m),
      orbitPairs:this.store.getOrbitPairs().filter(pair=>pair.includes(id)),
      residence:this.residences.view(place,id),
      life:this.life.read(id),
      counter:place==="cafe-corner"?this.kape.view():undefined,
      parking:place==="town-square" || deckAt(place)?this.cars.view(place,id):undefined,
      railBalance:stationFor(place)?this.cards.get(id)??0:undefined,
      bag:[...(this.purchases.get(id)??[])]
    };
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
    residence?:ResidenceView;
    life?:Life;
    counter?:Counter;
    parking?:GarageView;
    railBalance?: number;
    passport?:Passport;
    travelling?:string[];
    railClock?: number;
    bag?: string[];
    serverNow: number;
  } {
    const targetPlace = placeId ?? this.defaultPlaceId;
    const now = this.now();
    this.runAlarm(now);
    const base=this.publicSnapshot(targetPlace,now);
    return forMemberId?this.personalize(base,forMemberId):base;
  }

  private publicSnapshot(targetPlace:string,now:number):ReturnType<World["getSnapshot"]> {
    const targetMap = this.maps.get(targetPlace)!;
    return {
      place: targetPlace,
      revision: targetMap.revision,
      passport:undefined,
      travelling:[...this.connected].filter(id=>this.currentPlaceId(id)===targetPlace && this.isTravelling(id)),
      members: this.store
        .listMembers()
        .filter((member) => this.connected.has(member.id) && this.currentPlaceId(member.id) === targetPlace)
        .map((member) => {
          const activePath = this.activePaths.get(member.id);
          let path: Point[] | undefined;
          let pathStart: Point | undefined;
          let pathStartedAt: number | undefined;
          let stepMs: number | undefined;
          let stepDurationsMs: number[] | undefined;
          if (activePath) {
            const elapsed = now - activePath.startedAt;
            const completed = completedWalkSteps(activePath.stepDurationsMs, elapsed);
            if (completed >= activePath.waypoints.length) {
              if(!getExit(targetMap,activePath.waypoints.at(-1)!)) this.activePaths.delete(member.id);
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
            drink:undefined,
            awards:[],
            path,
            pathStart,
            pathStartedAt,
            stepMs,
            stepDurationsMs
          };
        }),
      orbitPairs:[],
      lots: targetPlace === "town-square" ? this.snapshotLots(now) : [],
      residence:undefined,
      parking:undefined,
      railBalance:undefined,
      railClock: stationFor(targetPlace) || inside(targetPlace) || deckAt(targetPlace) ? this.streets().clock : undefined,
      bag:undefined,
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
