import assert from 'node:assert/strict';
import {FrameMailbox} from './frame_mailbox.mjs';
const mailbox=new FrameMailbox();
let maxSize=0, maxAge=0, reads=0;
// Deterministic logical clock: 30 capture frames and 2 model reads per simulated second.
for(let i=0;i<300;i++){
 const time=i*1000/30;
 mailbox.put({time,type:'vision',layout:7,i});
 maxSize=Math.max(maxSize,mailbox.size);
 if(i%15===14){
  const now=time+12;
  const frame=mailbox.takeFresh({now,type:'vision',layout:7});
  assert.equal(frame.i,i);
  maxAge=Math.max(maxAge,now-frame.time);
  reads++;
 }
}
assert.equal(reads,20);assert.equal(maxSize,1);
assert.equal(mailbox.overwritten,280);assert.equal(maxAge,12);
assert.equal(mailbox.takeFresh({now:10000,type:'vision',layout:8}),null);
assert.equal(mailbox.takeFresh({now:10000,type:'openai',layout:7}),null);
assert.equal(mailbox.takeFresh({now:11000,type:'vision',layout:7}),null);
mailbox.clear();assert.equal(mailbox.size,0);
console.log('Simulated 30 FPS capture / 2 FPS consumer: 300 frames, 20 reads, 280 unread frames replaced, max buffer size 1.');
