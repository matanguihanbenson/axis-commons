import {DailyMeter,quotaState,type Daily} from "../src/world/freeQuota";

type CountedSql=Pick<SqlStorage,"exec">;
export type PilotStorage={
  sql:CountedSql;
  kv:Pick<SyncKvStorage,"get"|"put">;
  transactionSync:DurableObjectStorage["transactionSync"];
};

const key="usage-v1";

// SQLite cursors report consumption after iteration. Settle the previous
// cursor before replacing it. The raw ledger contains no identities or data.
export class Budget {
  readonly meter:DailyMeter;
  readonly storage:PilotStorage;
  private cursor?:{rowsRead:number;rowsWritten:number};
  private lastSave=0;
  private savedTraffic=0;
  private savedWrites=0;
  private handlers=0;
  private ticking=false;

  constructor(private raw:DurableObjectStorage,private reserve:number) {
    this.meter=new DailyMeter(Date.now(),raw.kv.get<Daily>(key));
    this.meter.counters.reads++;
    const meter=this.meter;
    this.storage={
      transactionSync:fn=>raw.transactionSync(fn),
      sql:{exec:<T extends Record<string,SqlStorageValue>>(query:string,...values:unknown[])=>{
        this.settle();
        const result=raw.sql.exec<T>(query,...values);
        this.cursor=result;
        return result;
      }},
      kv:{
        get:<T>(name:string)=>{meter.counters.reads++;return raw.kv.get<T>(name);},
        put:<T>(name:string,value:T)=>{meter.counters.writes++;raw.kv.put(name,value);}
      }
    };
  }

  // A warm but hibernation-eligible object can go hours between calls.
  // Count overlapping handlers only once and exclude that idle gap.
  simulation(running:boolean) {
    this.ticking=running;
    this.meter.runningAt(Date.now(),running || this.handlers>0);
  }
  begin() {
    this.handlers++;
    this.meter.runningAt(Date.now(),true);
  }
  end() {
    this.handlers--;
    this.meter.runningAt(Date.now(),this.ticking || this.handlers>0);
  }

  private settle() {
    if(!this.cursor) return;
    this.meter.counters.reads+=this.cursor.rowsRead;
    this.meter.counters.writes+=this.cursor.rowsWritten;
    this.cursor=undefined;
  }
  charge(kind:"http"|"inbound"|"alarms"|"writes") {
    this.meter.advance(Date.now());
    this.meter.counters[kind]++;
  }

  status() {
    this.settle();
    this.meter.advance(Date.now());
    return quotaState(this.meter.usage(),this.raw.sql.databaseSize,this.reserve).status;
  }

  // Piggyback on real work. No quota poll, heartbeat or alarm of its own.
  save(force=false) {
    this.settle();
    const now=Date.now();
    this.meter.advance(now);
    const current=this.meter.counters;
    const traffic=current.inbound+current.http+current.alarms;
    if(!force && now-this.lastSave<60_000 && traffic-this.savedTraffic<2000 &&
      current.writes-this.savedWrites<250) return;
    current.writes++;
    this.raw.kv.put(key,current);
    this.lastSave=now;
    this.savedTraffic=traffic;
    this.savedWrites=current.writes;
  }
}
