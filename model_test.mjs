import assert from 'node:assert/strict';
import {classifyIntent,locateColor,planLocalVision} from './local_model.mjs';
import {validate,stats} from './core.mjs';
assert.equal(classifyIntent('Please press the green button'),'mint');
assert.equal(classifyIntent('Tap the salmon one'),'coral');
assert.equal(classifyIntent('Pick golden'),'amber');
assert.equal(classifyIntent('Stop, do not open gold'),null);
assert.equal(classifyIntent("Don't open gold"),null);
assert.equal(classifyIntent('Open green or pink'),null);
assert.equal(classifyIntent('It is pink'),null);
const colors={amber:[247,172,44],mint:[74,211,157],coral:[246,112,132]};
const width=360,height=100,view={width,height};
const ids=Object.keys(colors);
// Render synthetic RGB frame with moved controls; never infer using the fixtures' ids.
function sample(turn, obscured=null){
 const data=new Uint8ClampedArray(width*height*4),controls=[];
 for(let i=0;i<3;i++){
  const id=ids[(i+turn)%3], x=30+i*100,y=20+(turn%3)*4,w=75,h=42;
  controls.push({id,rect:[x,y,w,h],label:'Visible command'});
  if(obscured===id)continue;
  const [r,g,b]=colors[id];
  for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++){const idx=(j*width+k)*4,delta=(k+j+turn)%11-5;
   data.set([r+delta,g+delta,b+delta,255],idx);
  }
 }
 return {image:{data,width,height},view,controls};
}
const entries=[];
for(let i=0;i<180;i++){
 const id=ids[i%3], before={...sample(Math.floor(i/3)),revision:1,layout:1,time:0,intent:'open '+id};
 const t=performance.now(),cmd=planLocalVision(before);entries.push(performance.now()-t);
 assert.equal(cmd.id,id);
 const [x,y,w,h]=before.controls.find(x=>x.id===id).rect;
 assert.ok(cmd.x>=x&&cmd.x<x+w&&cmd.y>=y&&cmd.y<y+h);
 assert.equal(validate(cmd,before,{...before,time:120}),null);
 assert.equal(validate(cmd,before,{...before,time:120,layout:2}),'layout changed');
}
assert.equal(planLocalVision({...sample(1,'mint'),intent:'open mint'}).kind,'none');
assert.equal(locateColor(null,'mint',[0,0,10,10]),null);
console.log(JSON.stringify({type:'measured local model compute only, synthetic frames; not voice-to-action',n:entries.length,correct:180,p50Us:stats(entries.map(x=>x*1000)).p50,p95Us:stats(entries.map(x=>x*1000)).p95},null,2));
