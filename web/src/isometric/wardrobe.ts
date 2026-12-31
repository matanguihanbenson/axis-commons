import {readLook} from "../../../src/world/character.js";
// The same identity travels with a citizen on foot, aboard a vehicle and at work.
export interface Outfit {
  body: "male" | "female";
  hair: string;
  skin: number;
  shirt: string;
  trousers: string;
  accent: string;
  accessory: string;
  style?:number;
  expression?:number;
  shoes?:string;
}

const uniforms: Record<string, [string,string,string,string]> = {
  police: ["#234886","#27375e","#ffce5a","cap"],
  doctor: ["#fff9e8","#427581","#2998a0","coat"],
  nurse: ["#24b6ab","#287978","#fff5ee","cross"],
  medic: ["#f76028","#344779","#ffedbf","cross"],
  "taxi-driver": ["#ffd23f","#5b4a50","#373243","cap"],
  "bus-driver": ["#5eacf3","#284761","#f8eac3","cap"],
  cashier: ["#fae9cd","#42354f","#229361","apron"],
  waiter: ["#fbefcf","#453850","#433547","apron"],
  barista: ["#ffd092","#473e55","#914630","apron"],
  chef: ["#fff9e5","#584956","#cb513b","toque"],
  gardener: ["#559751","#785339","#f5bc54","brim"],
  postman: ["#5084e5","#304467","#ffcd4f","cap"],
  "construction-worker": ["#ef6a25","#264477","#ffda43","helmet"],
  engineer: ["#ffb622","#443e61","#f8fcff","helmet"],
  architect: ["#fbdfbb","#385077","#55a193","coat"],
  red: ["#ec453a","#31548e","#ffc452","scarf"],
  mint: ["#27ae91","#384f62","#fff3cd","brim"],
  plum: ["#9544bb","#663c57","#fab535","cap"],
  blue: ["#277cec","#6b4d3b","#f4f1cd","scarf"]
};

export function outfitFor(id: string, role: string): Outfit {
  let value = 17;
  for (const c of id) value = (Math.imul(value,31) + c.charCodeAt(0)) >>> 0;
  // Neighboring IDs must vary in their high bits too, or an entire block wears one shirt.
  value = Math.imul(value ^ (value>>>16), 0x45d9f3b);
  value = Math.imul(value ^ (value>>>16), 0x45d9f3b) >>> 0;
  const hair = ["#372236","#823e2d","#432330","#c37236","#312845","#604239"];
  const tops = ["#d94461","#48afab","#955ad0","#f5a031","#4089df","#8cbc43","#f5e8c9"];
  const trousers=["#433958","#38658e","#815442","#3f695f"];
  const accessories=["scarf","none","cap","bag","brim"];
  const choices=readLook(role);
  if(choices) {
    const [body,skin,style,dye,expression,shirt,bottom,shoe,item]=choices;
    return {body:body?"male":"female",skin,style,expression,hair:dye===5?"#b6b4b5":hair[dye],
      shirt:tops[shirt],trousers:trousers[bottom],accent:["#ffd46a","#fff2cf","#ffc873","#55426e","#ffe8ba","#ffdda4","#da5842"][shirt],
      shoes:["#784044","#27375e","#ca3846","#238f85","#fff6d9"][shoe],accessory:accessories[item]};
  }
  const style = uniforms[role];
  return {
    body: role==="red" || role==="mint" ? "female" : role==="blue" || role==="plum" ? "male" : value%2 ? "female":"male",
    hair: role==="elder" ? "#b6b4b5" : hair[(value>>>3)%hair.length],
    skin: (value>>>5)%4,
    shirt: style?.[0] ?? tops[(value>>>8)%tops.length],
    trousers: style?.[1] ?? trousers[(value>>>12)%4],
    accent: style?.[2] ?? tops[(value>>>16)%tops.length],
    accessory: style?.[3] ?? accessories[(value>>>20)%5]
  };
}

export function facingRow(dx:number, dy:number, last=0) {
  if (!dx && !dy) return last;
  return (Math.round(Math.atan2(-dx,dy) * 4 / Math.PI) + 8) % 8;
}
