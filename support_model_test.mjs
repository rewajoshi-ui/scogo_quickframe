import assert from 'node:assert/strict';
import {commands,parseSupport,planSupport,initialSupport,applySupport,visibleTickets} from './support_model.mjs';
for(const c of commands)for(const alias of c.aliases)assert.equal(parseSupport(alias)?.id,c.id);
for(const bad of ['do not open ticket 101','open ticket 101 and 102','delete ticket 101','send email','show open tickets then resolve it'])assert.equal(parseSupport(bad),null);
let s=initialSupport();
s=applySupport(s,'open');assert.deepEqual(visibleTickets(s).map(x=>x.id),['t101','t102']);
s=applySupport(s,'search-vpn');assert.deepEqual(visibleTickets(s).map(x=>x.id),['t101']);
assert.equal(applySupport(s,'t103'),null);
s=applySupport(s,'t101');assert.equal(s.selected,'t101');
s=applySupport(s,'clear-search');assert.equal(s.query,'');
let tested=0;
for(let shift=0;shift<10;shift++){
 const width=500,height=320,data=new Uint8ClampedArray(width*height*4),controls=[];
 for(let i=0;i<commands.length;i++){
  const c=commands[(i+shift)%10],x=(i%5)*100+7,y=Math.floor(i/5)*120+10,w=86,h=60;
  controls.push({id:c.id,rect:[x,y,w,h]});
  for(let py=y;py<y+h;py++)for(let px=x;px<x+w;px++)data.set([...c.rgb,255],(py*width+px)*4);
 }
 const image={width,height,data},view={width,height};
 for(const c of commands){assert.equal(planSupport({intent:c.prompt,image,view,controls}).id,c.id);tested++;}
 const missing=commands[0].id;
 assert.equal(planSupport({intent:commands[0].prompt,image,view,controls:controls.filter(c=>c.id!==missing)}).kind,'none');
}
console.log('Support model: '+tested+' synthetic target placements, grammar and filter semantics passed');
