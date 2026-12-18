import {stats,validate,chooseCommand} from './core.mjs';
import assert from 'node:assert/strict';
const controls=[{id:'mint',label:'Mint',aliases:['open mint'],rect:[0,0,100,30]}];
const source={revision:1,layout:1,time:0,controls,intent:'open mint'};
const cmd=chooseCommand(source);
assert.deepEqual(cmd,{kind:'press',id:'mint'});
assert.equal(validate(cmd,source,{...source,time:100}),null);
assert.equal(validate(cmd,source,{...source,revision:2}),'intent changed');
assert.equal(validate(cmd,source,{...source,layout:2}),'layout changed');
assert.equal(validate(cmd,source,{...source,time:2000}),'plan expired');
assert.equal(validate(cmd,source,{...source,controls:[]}),'target moved or disappeared');
assert.equal(validate(cmd,source,{...source,controls:[{...controls[0],rect:[30,0,100,30]}]}),'target moved or disappeared');
assert.deepEqual(chooseCommand({...source,intent:'send an email'}),{kind:'none'});
// Modeled timings, NOT measurements. Shared planner, action, and 30 Hz frame clock.
const frame=1000/30;const out={};
for(const mode of ['sequential','concurrent']){
 const lat=[], ages=[];
 for(let i=0;i<200;i++){
  const utterance=i*1407.31+130;
  const prep=mode==='sequential'?Math.ceil(utterance/frame)*frame-utterance:0;
  const model=500+(i*71%151)-75; const execute=16;
  lat.push(prep+model+execute);
  ages.push(mode==='sequential'?0:utterance-Math.floor(utterance/frame)*frame);
 }
 out[mode]={latencyMs:stats(lat),frameAgeMs:stats(ages)};
}
console.log(JSON.stringify({type:'deterministic simulation, not live latency',assumptions:{frameHz:30,plannerMs:'425–575',execMs:16,layoutChanges:false,timingStart:'final intent available'},...out},null,2));
