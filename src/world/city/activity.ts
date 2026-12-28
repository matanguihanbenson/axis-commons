import type {Point} from "../../protocol.js";
import {DISTRICT_SIZE,TOWN_SQUARE_ID} from "../townSquareLayout.js";
import {extent,type Trip} from "./archipelago.js";
import {channelLength} from "./tunnel.js";
import {itinerary} from "./voyage.js";

// The two charts use the same district scale. Clamp offshore points to
// the nearest shore so approaches wake the port and the surrounding streets.
const last=(place:string)=>place===TOWN_SQUARE_ID?4:Math.floor((extent-1)/DISTRICT_SIZE);
const cell=(v:number,max:number)=>Math.max(0,Math.min(max,Math.floor(v/DISTRICT_SIZE)));
export function districtCell(place:string,p:Point) {
  const max=last(place);
  return cell(p.y,max)*5+cell(p.x,max);
}

export class Districts {
  private mask=0;
  private rows=0;
  private columns=0;
  constructor(readonly place:string) {}
  get full() {return this.count===(last(this.place)+1)**2;}
  get count() {
    let count=0;
    for(let m=this.mask;m;m&=m-1) count++;
    return count;
  }
  contains(p:Point) {return !!(this.mask & (1<<districtCell(this.place,p)));}
  corridor(vertical:boolean,center:number) {
    return !!((vertical?this.columns:this.rows)&(1<<cell(center,last(this.place))));
  }
  observe(p:Point) {
    const max=last(this.place),at=districtCell(this.place,p);
    const x=at%5,y=Math.floor(at/5);
    // Keep one adjacent district awake for zoom, fast rides and camera lag.
    const left=Math.max(0,x-1),right=Math.min(max,x+1);
    const span=((2<<right)-1)^((1<<left)-1);
    this.columns|=span;
    for(let i=Math.max(0,y-1);i<=Math.min(max,y+1);i++) {
      this.mask|=span<<(5*i);
      this.rows|=1<<i;
    }
  }
}

// Rebuilt from connected observers, never from the last saved address.
// One observer leaving cannot put another observer's district to sleep.
export class Activity {
  readonly places=new Map<string,Districts>();
  observe(place:string,p:Point) {
    let region=this.places.get(place);
    if(!region) this.places.set(place,region=new Districts(place));
    region.observe(p);
  }
  passenger(trip:Trip,clock:number) {
    const view=itinerary(trip,clock);
    this.observe(view.place,view);
    if(trip.from===trip.to || view.place===trip.to) return;
    if(view.distance!=null && !view.onRoad) {
      // Warm the receiving portal ahead of the camera's chart change.
      if(view.distance>=channelLength/2-12) {
        this.observe(trip.to,trip.approach??trip.target);
      }
    } else if(!trip.live) {
      const ahead=itinerary(trip,clock+4500);
      if(ahead.place===trip.to) this.observe(trip.to,ahead);
    }
  }
}
