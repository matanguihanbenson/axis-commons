import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from "node:fs";
import type { Registration } from "./world/city/decks.js";

// The per-port game fixture never reads or writes the development world's registrations.
export function registrationFile<T=Registration>(folder:string,key="cars") {
  const file=localFile<Array<[string,T]>>(folder,key);
  return {load:()=>file.load()??[],save:file.save};
}

export function localFile<T>(folder:string,key:string) {
  const name=folder+"/"+key+".json";
  return {
    load():T|undefined { return existsSync(name)?JSON.parse(readFileSync(name,"utf8")):undefined; },
    save(rows:T) {
      mkdirSync(folder,{recursive:true});
      writeFileSync(name+".tmp",JSON.stringify(rows));
      renameSync(name+".tmp",name);
    }
  };
}
