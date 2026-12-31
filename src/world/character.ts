// The wire format contains palette indexes only. New choices append to
// existing lists so an old save always decodes to the same character.
export const features=[
  ["Base",["Feminine","Masculine"]],
  ["Skin tone",["Honey","Amber","Copper","Umber"]],
  ["Hair style",["Crop","Ponytail","Fringe"]],
  ["Hair colour",["Espresso","Chestnut","Auburn","Copper","Midnight","Silver"]],
  ["Expression",["Calm","Smile","Rosy"]],
  ["Top",["Coral","Sea glass","Iris","Mango","Azure","Lime","Cream"]],
  ["Bottom",["Plum","Denim","Cocoa","Pine"]],
  ["Shoes",["Russet","Navy","Cherry","Jade","Ivory"]],
  ["Accessory",["Scarf","None","Cap","Satchel","Sun hat"]]
] as const;
export const firstLook="look1:001010100";
export const presets:ReadonlyMap<string,string>=new Map([
  ["avatar0","red"],["avatar1","blue"],["avatar2","mint"],["avatar3","plum"],["male-base","blue"]
]);

export function readLook(value:unknown) {
  if(typeof value!=="string" || !value.startsWith("look1:") || value.length!==6+features.length) return;
  const choices:number[]=[];
  for(let i=0;i<features.length;i++) {
    const n=value.charCodeAt(6+i)-48;
    if(n<0 || n>=features[i][1].length) return;
    choices.push(n);
  }
  return choices;
}

export function allowedLook(value:unknown):value is string {
  return typeof value==="string" && (presets.has(value) || !!readLook(value));
}

const reserved=/^(admin|moderator|axiscommons|support|system|staff|commons)$/i;
export function validHandle(name:unknown):name is string {
  return typeof name==="string" && /^[a-z][a-z0-9_]{2,19}$/i.test(name) && !reserved.test(name);
}

export function validName(name:unknown):name is string {
  return typeof name==="string" && /^[\p{L}][\p{L}\p{M}0-9 _'-]{0,19}$/u.test(name) &&
    name===name.trim() && !reserved.test(name.replace(/[ _'-]/g,""));
}
