import test from "node:test";
import assert from "node:assert/strict";
import {rainCells,rainGeometry} from "../web/src/isometric/rainMesh.js";

test("rain covers every wet texel and wraparound fringe exactly once through a full falling cycle",()=>{
  const side=128,data=new Uint8ClampedArray(side*side*4);
  const points=[[0,0],[127,127],[63,63],[64,64],[80,4],[29,76]];
  for(const [x,y] of points) data[(y*side+x)*4+3]=1;
  const cells=rainCells(data,side);
  assert.ok(cells.length<side*side/256);
  const {vertices,uvs,indices}=rainGeometry(cells,side,2,1);
  assert.equal(indices.length,cells.length*6*3*2);
  for(const [x,y] of points) for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) {
    for(const shift of [0,1,63,127]) {
      const px=(x+dx+side-shift)%side+side+.5+shift;
      const py=(y+dy+side+shift)%side+.5-shift;
      let count=0;
      for(let i=0;i<vertices.length;i+=8) {
        if(px<vertices[i] || py<vertices[i+1] || px>=vertices[i+4] || py>=vertices[i+5]) continue;
        assert.equal(uvs[i]*side+px-vertices[i],(x+dx+side)%side+.5);
        assert.equal(uvs[i+1]*side+py-vertices[i+1],(y+dy+side)%side+.5);
        count++;
      }
      assert.equal(count,1);
    }
  }
});
