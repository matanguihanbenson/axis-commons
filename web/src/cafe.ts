import { Container, Graphics, Sprite, Text, type Texture } from "pixi.js";
import { cafeScene } from "./scene.js";

export const seatLabel=(id:string)=>id.replace(/^t1-s/,"A").replace(/^t2-s/,"B");

export function createCafe(textures: Map<string,Texture>) {
  const room = new Container();
  const tile = cafeScene.tileSize;
  const floor = room.addChild(new Graphics());
  floor.rect(-2600,-2500,5600,5500).fill(0x192236);
  floor.roundRect(-29,-61,538,490,23).fill(0x101624);
  floor.roundRect(-26,-68,532,482,21).fill(0x55332c).stroke({color:0xc99552,width:5});
  floor.roundRect(-15,-58,510,456,12).fill(0x28645b).stroke({color:0xffce86,width:2});
  for (let x=0;x<10;x++) {
    floor.rect(x*tile,-54,tile,53).fill(x%2 ? 0x377867 : 0x337261);
    for (let y=0;y<8;y++) {
      floor.rect(x*tile,y*tile,tile,tile).fill((x+y)%2 ? 0xf4d7ac : 0xffebce);
      floor.rect(x*tile+3,y*tile+3,tile-6,tile-6).stroke({color:0xb37450,alpha:.18,width:1});
    }
  }
  function item(name:string,x:number,y:number,w:number,h?:number) {
    const s = room.addChild(new Sprite(textures.get(name)));
    s.anchor.set(.5);
    s.position.set(x,y);
    s.setSize(w,h ?? w * s.texture.height / s.texture.width);
    return s;
  }
  for (const x of [46, 434]) item("shelf",x,-31,80,58);
  for (const x of [106,374]) item("pendant",x,-31,29,64);
  for (const x of [144,384]) {
    floor.roundRect(x-90,53,180,181,35).fill(0xba7255).stroke({color:0x743d35,width:3});
    floor.roundRect(x-85,58,170,171,30).stroke({color:0xffd594,width:2});
    floor.ellipse(x,151,65,57).fill({color:0x5b382d,alpha:.3});
    item("dining",x,142,123,115);
  }
  for (const seat of cafeScene.seats) {
    const x = seat.position.x*tile+24, y = seat.position.y*tile+24;
    item("chair",x,y-4,41,49);
    const label = room.addChild(new Text({
      text:seatLabel(seat.id),style:{fontSize:10,fontFamily:"system-ui",fontWeight:"bold",fill:0xfffae0},resolution:2
    }));
    floor.roundRect(x-11,y+17,22,13,5).fill(0x274b40).stroke({color:0xfec47c,width:1});
    label.anchor.set(.5);
    label.position.set(x,y+23);
  }
  floor.roundRect(18,343,444,49,7).fill(0x855133).stroke({color:0xfec47c,width:3});
  for (const [i,key] of ["pastry","espresso","register"].entries()) item(key,96+144*i,363,151,74);
  for (const x of [5,475]) item("plant",x,365,54,77);
  floor.roundRect(436,148,56,39,8).fill(0x2d6555).stroke({color:0xefbc69,width:2});
  const arrow = room.addChild(new Text({text:"›", style:{fontSize:28,fill:0xffe9bd}}));
  arrow.position.set(475,149);
  return room;
}
