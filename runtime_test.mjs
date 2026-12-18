import assert from 'node:assert/strict';
const ids='feed mode planner share mic halt form intent targets result shuffle metrics download bench pairs suiteStatus formRun voiceArm voiceNext voiceReset voiceStatus voiceReport'.split(' ');
const els=Object.fromEntries(ids.map(id=>[id,{id,value:'',textContent:''}]));
const buttons=['amber','mint','coral'].map((id,i)=>({id,textContent:id[0].toUpperCase()+id.slice(1),getBoundingClientRect:()=>({x:i*100,y:0,width:90,height:30}),click(){this.onclick();}}));
for(const b of buttons)els[b.id]=b;
els.targets.querySelectorAll=()=>buttons;
els.targets.append=()=>{};
els.mode.value='concurrent';els.planner.value='local';
globalThis.document={getElementById:id=>els[id],createElement:()=>({getContext(){return {};}})};
globalThis.location={origin:'http://localhost:8000'};
globalThis.addEventListener=()=>{};
globalThis.requestAnimationFrame=f=>setTimeout(f,0);
const native=globalThis.setInterval;
globalThis.setInterval=(...args)=>{const t=native(...args);t.unref();return t;};
await import('./app.mjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function issue(value){els.intent.value=value;els.form.onsubmit({preventDefault(){}});}
issue('open mint');await wait(160);assert.equal(els.result.textContent,'Opened Mint');
els.mode.value='sequential';
issue('open coral');await wait(160);assert.equal(els.result.textContent,'Opened Coral');
issue('open amber');els.shuffle.onclick();await wait(160);
assert.equal(els.result.textContent,'Opened Coral');assert.match(els.metrics.textContent,/layout changed/);
issue('open amber');issue('open mint');await wait(280);
assert.equal(els.result.textContent,'Opened Mint');assert.match(els.metrics.textContent,/intent changed/);
issue('open amber');els.halt.onclick();await wait(160);
assert.equal(els.result.textContent,'Stopped');
console.log('PASS: local runtime with DOM doubles in both modes; rejects stale layout, superseded intent, and stop.');

els.pairs.value='6';
await els.bench.onclick();
const report=JSON.parse(els.metrics.textContent);
assert.equal(report.input,'typed benchmark (not voice)');
assert.equal(report.cohorts.length,2);
for(const cohort of report.cohorts){
 assert.equal(cohort.attempts,6);assert.equal(cohort.correct,6);
 assert.equal(cohort.successLatencyMs.n,6);
 assert.ok(cohort.plannerLatencyMs.p95>=90);
}
console.log('PASS: 12 executed paired trials with the same local fixture, 6 correct in each mode.');
for(const c of report.cohorts)console.log(c.mode+' p50/p95 '+c.successLatencyMs.p50+'/'+c.successLatencyMs.p95+' ms (Node, DOM doubles, synthetic 100 ms planner)');
