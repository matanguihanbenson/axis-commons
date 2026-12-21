import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import type { Registration } from "./world/city/decks.js";

// The per-port game fixture never reads or writes the development world's registrations.
export function registrationFile<T=Registration>(folder:string,key="cars") {
  const name=folder+"/"+key+".json";
  return {
    load():Array<[string,T]> { return existsSync(name)?JSON.parse(readFileSync(name,"utf8")):[]; },
    save(rows:Array<[string,T]>) {
      mkdirSync(folder,{recursive:true});
      writeFileSync(name+".tmp",JSON.stringify(rows));
      renameSync(name+".tmp",name);
    }
  };
}
