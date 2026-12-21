import type {Point} from "../../protocol.js";
import type {TileMap} from "../map.js";
import type {Trip} from "./archipelago.js";
import {avenues} from "./archipelago.js";
import {channel,main,shore,follow,length,makePoint,type View} from "./voyage.js";
import {heading,routeDriver,reverse,curb,type Curb} from "./islandRoads.js";
import {worldPosition,type TrafficVehicle} from "./traffic.js";
import {profiles} from "./trafficRoutes.js";
import {driverFor,followRoute} from "./ridePlanner.js";
import {RoadFleet,turn,end,travelTime,type Motor,type Task} from "./roadFleet.js";
import type {Sign,Turn} from "./navigation.js";

type RoadMode="taxi"|"bus"|"car";
const edge=(place:string,d:Sign)=>d===1?shore(place)-1:0;
const kindFor=(mode:RoadMode)=>mode==="car"?"private":mode;

export class RoadNetwork extends RoadFleet {
  private serial=0;
  private readonly buses=new Map<string,Trip>();
  book(from:string,to:string,p:Point,target:Point,mode:RoadMode,clock:number,map:(id:string)=>TileMap|undefined,model?:number) {
    const {vertical,sign}=channel(from,to);
    const local=from===to;
    const direction:Sign=local?(target.x>=p.x?1:-1):sign>0?1:-1;
    const kind=kindFor(mode);
    const a=curb(from,p,vertical,direction,kind,map(from)!);
    const b=curb(to,target,vertical,direction,kind,map(to)!);
    if(!a || !b) return;
    const key=[from,to,a.road.id,a.at,target.x,target.y].join(":");
    const shared=mode==="bus"?this.buses.get(key):undefined;
    if(shared && shared.start===clock) return {...shared,origin:{...p}};
    this.visit(from);this.visit(to);
    const live:View={...p,place:from,mode,model,stage:"Walk to pickup",heading:0,u:0,z:0,walk:true,moving:true};
    const trip:Trip={from,to,origin:{...p},target,mode,model,live,start:clock,duration:0};
    if(mode==="bus") this.buses.set(key,trip);
    this.run(this.ride(trip,a,b,key));
    return trip;
  }

  private *walk(view:View,points:Point[],stage:string):Task {
    const start=this.clock,tiles=length(points),ms=tiles*625;
    while(this.clock-start<ms) {
      const u=(this.clock-start)/ms;
      Object.assign(view,follow(points,u),{u,stage,walk:true,moving:true,onRoad:false});
      this.pedestrians(view.place).push({...view},follow(points,Math.min(1,u+.85/tiles)));
      yield;
    }
    Object.assign(view,points.at(-1),{walk:true,moving:false,u:1,onRoad:false});
  }

  private *track(view:View,v:TrafficVehicle,stage:string):Task {
    while(v.state!=="depot" && v.state!=="service") {
      Object.assign(view,worldPosition(v),{heading:heading(v),stage,z:0,walk:false,onRoad:true,moving:v.speed>.01,u:0});
      yield;
    }
  }

  private *dwell(view:View,v:TrafficVehicle,stage:string):Task {
    while(v.serviceTime<profiles[v.kind].dwell) {
      Object.assign(view,worldPosition(v),{heading:heading(v),stage,z:0,walk:false,onRoad:true,moving:false,u:v.serviceTime/profiles[v.kind].dwell});
      yield;
    }
  }

  private *cross(t:Trip,m:Motor,a:Curb,b:Curb):Task {
    const view=t.live!,d=a.direction,vertical=!!a.road.vertical;
    const start=this.clock;
    const at=(out:boolean,k:number)=>makePoint(vertical,edge(out?t.from:t.to,out?d:reverse(d))+k*d,
      d===1?(out?a:b).road.lastLaneY:(out?a:b).road.firstLaneY);
    const gate={...b,at:edge(t.to,reverse(d))};
    const join=this.join(m,t.to,gate);
    while(true) {
      const distance=Math.min(98,98*(this.clock-start)/travelTime);
      const out=distance<49,entering=distance<9,leaving=distance>=89;
      const u=entering?distance/9:leaving?(distance-89)/9:(distance-(out?9:49))/40;
      Object.assign(view,at(out,out?distance:distance-98),{onRoad:false,place:out?t.from:t.to,outbound:out,
        stage:entering?"Entering passage":leaving?"Leaving passage":"Glass passage",u,
        z:-74*(entering?u:leaving?1-u:1),moving:distance<98,walk:false});
      if(distance===98 && join.next().done) break;
      yield;
    }
  }

  private *ride(t:Trip,a:Curb,b:Curb,key:string):Task {
    const {mode,live:view,from,to}=t as Trip & {mode:RoadMode;live:View};
    const kind=kindFor(mode),id="regional/"+ ++this.serial;
    const nearby=from!==main && mode!=="car"?[...this.motors].filter(({car:v,available,place})=>
      available && place===from && v.kind===kind && v.road===a.road && v.direction===a.direction &&
      !v.journey?.reserved && (a.at-v.x)*v.direction>Math.max(3,v.speed*v.speed/2+1))
      .sort((u,v)=>a.direction*(v.car.x-u.car.x))[0]:undefined;
    const m=nearby??this.spawn(id,from,kind,a,t.model);
    // Use Liwasan's own dispatch search, including upstream turns. An
    // unavailable driver leaves the request waiting for a free approach.
    const pickup={...a,point:a.walk.at(-1)!};
    const assigned=from===main && mode!=="car"?driverFor(this.locals,mode,pickup):undefined;
    const local=assigned?.car;
    const dispatch=function*(net:RoadNetwork):Task {
      if(nearby) {
        nearby.available=false;
        routeDriver(m.car,[],a.at);
      } else if(local && assigned) {
        m.car=local;local.request=id;local.managed=true;
        followRoute(local,assigned.route);
      } else {
        const start={...a,at:edge(from,reverse(a.direction))};
        yield* net.join(m,from,start);
        routeDriver(m.car,[],a.at);
      }
    }(this);
    const walking=this.walk(view,a.walk,"Walk to pickup");
    let ready=false,sent=false;
    do {
      if(!sent) sent=!!dispatch.next().done;
      if(!ready) ready=!!walking.next().done;
      if(ready) view.stage="Waiting for pickup";
      if(sent && m.car.state==="service") {
        m.car.serviceTime=0;
        if(ready) break;
      }
      yield;
    } while(true);
    if(this.buses.get(key)===t) this.buses.delete(key);
    yield* this.dwell(view,m.car,"Boarding");
    if(from!==to) {
      routeDriver(m.car);
      yield* this.track(view,m.car,"To the transit");
      if(local) {
        local.passage={to,at:this.clock,back:Infinity};
        local.request=undefined;local.managed=false;
      }
      this.leave(m);
      yield* this.cross(t,m,a,b);
      routeDriver(m.car,[],b.at);
    } else {
      const turns:Turn[]=[];
      const d=a.direction,lane=kind==="bus"?2:1;
      if(a.road!==b.road || (b.at-a.at)*d<1) {
        const cross=(x:number,dir:Sign)=>turn(!a.road.vertical,x,lane,dir);
        const side=a.road.centerY<b.road.centerY?1:-1;
        const via=avenues.find(c=>(c-a.at)*d>=10 && (b.at-c)*d>=10);
        if(via && a.road!==b.road) turns.push(cross(via,side),b);
        else {
          const road=avenues.find(c=>c!==a.road.centerY && c!==b.road.centerY)!;
          turns.push(cross(end(d),road>a.road.centerY?1:-1),turn(!!a.road.vertical,road,lane,reverse(d)),
            cross(end(reverse(d)),b.road.centerY>road?1:-1),b);
        }
      }
      routeDriver(m.car,turns,b.at);
    }
    yield* this.track(view,m.car,from===to?"Local service":"To destination");
    yield* this.dwell(view,m.car,"Alighting");
    if(mode==="car") {this.leave(m);this.motors.delete(m);}
    else {
      routeDriver(m.car);
      this.run(this.afterDrop(m,local,nearby?{place:from,curb:a}:undefined));
    }
    yield* this.walk(view,[...b.walk].reverse(),"Walk to destination");
    view.stage="Arrived";
  }

  private *afterDrop(m:Motor,local?:TrafficVehicle,home?:{place:string;curb:Curb}):Task {
    const lane=m.car.kind==="bus"?2:1;
    if(home && m.place===home.place) {
      yield* this.circulate(m,home.place,lane);
      return;
    }
    while(m.car.state!=="depot") yield;
    const place=m.place!;
    this.leave(m);
    if(home) {
      const direction=reverse(home.curb.direction);
      yield* this.wait(5000);
      yield* this.join(m,place,{road:m.car.road,at:m.car.x,direction});
      yield* this.drive(m);
      this.leave(m);
      yield* this.wait(travelTime);
      yield* this.join(m,home.place,{road:home.curb.road,at:edge(home.place,reverse(direction)),direction});
      yield* this.circulate(m,home.place,lane);
      return;
    }
    if(local?.passage) {
      yield* this.wait(travelTime);
      local.passage.back=this.clock;
    }
    this.motors.delete(m);
  }
}
