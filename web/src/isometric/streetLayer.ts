import {Container} from "pixi.js";

// A fractional foot position can change on every animation frame. Pixi
// rebuilds a render group on every zIndex write, even if no objects cross.
// Keep the exact foot position for picking and only change the drawing
// order on a real inversion. A crossing then affects one strip of street.
type Item=Container & {streetZ?:number};
export const streetZ=(node:Item)=>node.streetZ??node.zIndex;

const span=600; // Six projected tile diagonals. No rounding within a strip.
class Strip extends Container {
  constructor(z:number) {
    super();
    this.zIndex=z;
    this.enableRenderGroup();
    this.sortableChildren=true;
  }
  arrange() {
    let last=-Infinity;
    for(const node of this.children) {
      if(!node.visible) continue;
      const z=streetZ(node);
      if(z<last || this.sortDirty) {
        for(const child of this.children) child.zIndex=streetZ(child);
        this.sortDirty=true;
        this.sortChildren();
        break;
      }
      last=z;
    }
  }
}

export class StreetLayer extends Container {
  private strips=new Map<number,Strip>();
  place(node:Item,z:number) {
    // Underground passages and the dedicated ground-light pass have
    // negative depth. Keep them below every street, in their own order.
    if(z<0) {
      if(node.parent!==this) this.addChild(node);
      node.streetZ=undefined;
      node.zIndex=z;
      return;
    }
    const base=Math.floor(z/span)*span;
    let band=this.strips.get(base);
    if(!band) {
      band=this.addChild(new Strip(base));
      this.strips.set(base,band);
    }
    if(node.parent!==band) {
      band.addChild(node);
      node.zIndex=z;
    }
    node.streetZ=z;
  }

  arrange() {
    // Chunk loaders attach their static scenery before setting its depth.
    // Group it once, retaining insertion order for ties such as light masks.
    let incoming:Container[]|undefined;
    for(const node of this.children) {
      if(!(node instanceof Strip) && node.zIndex>=0) (incoming??=[]).push(node);
    }
    if(incoming) for(const node of incoming) this.place(node,node.zIndex);
    for(const band of this.strips.values()) band.arrange();
  }
}

export function placeAtDepth(layer:Container,node:Item,z:number) {
  if(layer instanceof StreetLayer) layer.place(node,z);
  else {
    if(node.parent!==layer) layer.addChild(node);
    node.streetZ=undefined;
    node.zIndex=z;
  }
}
