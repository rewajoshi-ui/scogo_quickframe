import {setupSupport} from './support_workspace.mjs';
import {planSupport,applySupport} from './support_model.mjs';
import {FrameMailbox} from './frame_mailbox.mjs';
import {speechTiming,voiceSummary} from './voice_timing.mjs';
import {planLocalVision} from './local_model.mjs';
import {chooseCommand,validate,stats} from './core.mjs';
const $=id=>document.getElementById(id);
const feed=$('feed'), canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
const mailbox=new FrameMailbox();
let revision=0,layout=0, active=null, pending=null, busy=false, media=null, speech=null;
const rows=[];
let suite=null, voiceTrial=null, voiceSession=crypto.randomUUID(), voiceIndex=0, frames=0, requests=0, dropped=0;
const captureTag='quickframe-'+crypto.randomUUID();
const verifiedTab=typeof navigator.mediaDevices?.setCaptureHandleConfig==='function';
if(verifiedTab) navigator.mediaDevices.setCaptureHandleConfig({handle:captureTag,permittedOrigins:[location.origin]});
const clock=()=>performance.now();
let layoutChangedAt=-Infinity;
function bumpLayout(){layout++;layoutChangedAt=clock();mailbox.clear();}
const support=location.pathname==='/support.html'?setupSupport($,bumpLayout):null;
const options=support?.commands??[
{ id:'amber',prompt:'open amber'},{id:'mint',prompt:'open mint'},{id:'coral',prompt:'open coral'}];
const state=()=>({time:clock(),revision,layout,controls:[...$('targets').querySelectorAll('button')].map(b=>{
 const r=b.getBoundingClientRect();return {id:b.id,label:b.textContent,aliases:support?support.aliases(b.id):[b.id,'open '+b.id,'click '+b.id],rect:[r.x,r.y,r.width,r.height]};
}).filter(t=>t.rect[2]>0&&t.rect[3]>0)});
function drawFrame(){
 if(feed.readyState<2 || !feed.videoWidth || clock()-layoutChangedAt<65) return null;
 const w=Math.min(feed.videoWidth,768), h=Math.round(w*feed.videoHeight/feed.videoWidth);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 ctx.drawImage(feed,0,0,canvas.width,canvas.height);
 frames++;
 const type=$('planner').value;
 return {time:clock(),layout,type,view:{width:innerWidth,height:innerHeight},
  image:type==='vision'?ctx.getImageData(0,0,canvas.width,canvas.height):null,
  frame:type==='openai'?canvas.toDataURL('image/jpeg',.69):null};
}
setInterval(()=>{if(media && $('mode').value==='concurrent') mailbox.put(drawFrame());},125);
function log(row){
 if(row.input==='voice-benchmark' && voiceTrial?.id!==row.attempt)return;
 rows.push(row);
 if(row.input==='voice-benchmark' && voiceTrial?.id===row.attempt){
  clearTimeout(voiceTrial.timeout);voiceTrial=null;voiceIndex++;
  $('voiceStatus').textContent=row.status==='executed'
    ? 'Correct. '+(row.speechEndToPaintMs==null?'Speech-end timing unavailable.':row.speechEndToPaintMs+' ms from browser speech end.')
    : 'Not counted as correct: '+row.status+'.';
  $('voiceReport').textContent=JSON.stringify(voiceSummary(rows.filter(r=>r.trial===voiceSession)),null,2);
  voicePrompt();
 }
 const current=rows.filter(x=>x.mode===row.mode && x.planner===row.planner);
 const s=stats(current.filter(x=>x.status==='executed').map(x=>x.latency));
 $('metrics').textContent=JSON.stringify({cohort:row.mode+'/'+row.planner,success:s,rejected:current.length-s.n,recent:rows.slice(-5)},null,2);
}
async function plan(s,signal){
 if(s.planner==='local') { await new Promise(r=>setTimeout(r,100));return chooseCommand(s); }
 if(s.planner==='vision'){
  if(!s.image)throw Error('Share the Quickframe tab first');
  return support?planSupport(s):planLocalVision(s);
 }
 requests++;
 const response=await fetch('/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({frame:s.frame,intent:s.intent,controls:s.controls.map(({id,label})=>({id,label}))}),signal});
 const x=await response.json();
 if(!response.ok) throw Error(x.error);return x;
}
function nextPaint(){return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}
function nextVideoFrame(){
 if(!feed.requestVideoFrameCallback)return nextPaint();
 return new Promise(resolve=>{
  const id=feed.requestVideoFrameCallback(()=>{clearTimeout(timer);resolve();});
  const timer=setTimeout(()=>{feed.cancelVideoFrameCallback(id);resolve();},120);
 });
}
async function run(){
 if(busy) return;busy=true;
 try{
 while(pending){
 const intent=pending;pending=null;
 const token=new AbortController();active=token;
 const meta={mode:intent.mode,planner:intent.planner,input:intent.input,trial:intent.trial,attempt:intent.attempt,expected:intent.expected};
 try{
 if(media && clock()-layoutChangedAt<65) await delay(66-(clock()-layoutChangedAt));
 if(media && (intent.mode==='sequential'||!mailbox.peek())) await nextVideoFrame();
 const frame = (intent.mode==='concurrent' ? mailbox.takeFresh({layout,type:intent.planner,now:clock()}) : null) ?? drawFrame();
 const s={...state(),...intent,time:clock(),frame:frame?.frame,image:frame?.image,view:frame?.view};
 meta.prepareMs=Math.round(s.time-intent.started);
 meta.frameAgeMs=frame ? Math.round(s.time-frame.time):null;
 const cmd=await plan(s,token.signal);
 const decided=clock();meta.planningMs=Math.round(decided-s.time);
 const fail=validate(cmd,s,state());
 if(!fail && intent.expected && cmd.id!==intent.expected){log({...meta,status:'wrong target',target:cmd.id,latency:Math.round(clock()-intent.started)});continue;}
 if(fail){log({...meta,status:fail,latency:Math.round(clock()-intent.started)});continue;}
 const target=$(cmd.id);
 const expectedState=support?applySupport(support.snapshot(),cmd.id):null;
 if(support&&!expectedState){log({...meta,status:'unavailable action',latency:Math.round(clock()-intent.started)});continue;}
 if(s.planner==='vision'){
  const front = document.elementFromPoint(cmd.x,cmd.y)?.closest('#targets button');
  if(front!==target || target.id!==cmd.label){log({...meta,status:'screen point is stale or obscured',latency:Math.round(clock()-intent.started)});continue;}
 }
 if(intent.input==='voice-benchmark' && voiceTrial?.id===intent.attempt)voiceTrial.committed=true;
 target.click();
 await nextPaint();
 if(support&&JSON.stringify(expectedState)!==JSON.stringify(support.snapshot())){log({...meta,status:'postcondition failed',latency:Math.round(clock()-intent.started)});continue;}
 log({...meta,status:'executed',target:cmd.id,latency:Math.round(clock()-intent.started),actionToPaintMs:Math.round(clock()-decided),...speechTiming(intent.utterance,clock())});
 }catch(e){log({...meta,status:token.signal.aborted?'superseded':e.message,latency:Math.round(clock()-intent.started)});}
 finally{active=null;}
 }
 }finally{busy=false;}
}
function invalidate(){revision++;if(pending)dropped++;pending=null;active?.abort();}
function submit(value,input,trial={}){
 invalidate();const intent=value.trim();
 if(!intent || /^(stop|cancel)[.!?]?$/i.test(intent)){ $('result').textContent='Stopped';return; }
 pending={revision,intent,mode:$('mode').value,planner:$('planner').value,started:clock(),input,...trial};run();
}
$('form').onsubmit=e=>{e.preventDefault();submit($('intent').value,'text');};
if(!support)for(const t of $('targets').querySelectorAll('button')) t.onclick=()=>{$('result').textContent='Opened '+t.textContent};
$('shuffle').onclick=()=>{if(support){support.shuffled();return;}const n=$('targets');n.append(n.firstElementChild);bumpLayout();};
addEventListener('resize',bumpLayout);
addEventListener('scroll',bumpLayout,{passive:true});
$('mode').onchange=$('planner').onchange=()=>{mailbox.clear();invalidate();};
$('share').onclick=async()=>{
 try{
 media?.getTracks().forEach(t=>t.stop());media=null;mailbox.clear();
 const chosen=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{max:30},displaySurface:'browser'},audio:false,preferCurrentTab:true,selfBrowserSurface:'include',surfaceSwitching:'exclude'});
 if(chosen.getVideoTracks()[0].getSettings().displaySurface!=='browser'){chosen.getTracks().forEach(t=>t.stop());throw Error('Pick this browser tab, not a window or your entire screen');}
 const track=chosen.getVideoTracks()[0];
 if(!verifiedTab || track.getCaptureHandle?.()?.handle!==captureTag){
  chosen.getTracks().forEach(t=>t.stop());throw Error('Could not verify the shared tab. In Chrome, choose this Quickframe tab.');
 }
 track.oncapturehandlechange=()=>{if(track.getCaptureHandle?.()?.handle!==captureTag){track.stop();media=null;mailbox.clear();bumpLayout();invalidate();}};
 media=chosen;feed.srcObject=media;await feed.play();bumpLayout();$('result').textContent='Tab capture on';
 for(const t of media.getTracks()) t.onended=()=>{media=null;mailbox.clear();bumpLayout();failVoice('tab capture ended');invalidate();};
 }catch(e){$('result').textContent=e.message;}
};
$('mic').onclick=()=>{
 const API=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!API){$('result').textContent='Voice unavailable in this browser. Use text.';return;}
 if(speech)return;
 const rec=new API();speech=rec;rec.continuous=true;rec.interimResults=true;rec.lang='en-IN';
 let utterance=null;
 function eventTime(e){
  const n=clock(), t=e?.timeStamp;
  return Number.isFinite(t)&&t>=0&&t<=n ? t:n;
 }
 rec.onspeechstart=e=>{if(speech!==rec)return;utterance={beganAt:eventTime(e)};invalidate();};
 rec.onspeechend=e=>{if(speech===rec&&utterance)utterance.endedAt=eventTime(e);};
 rec.onresult=e=>{
  if(speech!==rec)return;
  for(let i=e.resultIndex;i<e.results.length;i++){
   const seg=e.results[i];
   if(!seg.isFinal){invalidate();continue;}
   const turn=utterance??{};
   // One final result per measured utterance; do not carry timing to a new result.
   const timing=turn.finalAt==null?turn:{};
   timing.finalAt=eventTime(e);
   if(voiceTrial){
    if(voiceTrial.submitted || !(timing.beganAt>=voiceTrial.armedAt))continue;
    voiceTrial.submitted=true;
    const value=seg[0].transcript;
    if(!value.trim() || /^(stop|cancel)[.!?]?$/i.test(value.trim())){failVoice('cancelled or empty command');continue;}
    submit(value,'voice-benchmark',{trial:voiceSession,attempt:voiceTrial.id,expected:voiceTrial.expected,utterance:timing});
   }else submit(seg[0].transcript,'speech-final',{utterance:timing});
  }
 };
 rec.onerror=e=>{if(speech!==rec)return;failVoice('speech: '+e.error);$('result').textContent='Speech: '+e.error;};
 rec.onend=()=>{if(speech!==rec)return;if(!voiceTrial?.submitted)failVoice('recognition ended');speech=null;$('mic').textContent='Start voice'};
 try{rec.start();$('mic').textContent='Voice listening';}catch(e){speech=null;$('result').textContent=e.message;}
};
$('halt').onclick=()=>{if(suite) suite.stopped=true; failVoice('stopped'); invalidate();speech?.abort();media?.getTracks().forEach(t=>t.stop());media=null;mailbox.clear();bumpLayout();$('result').textContent='Stopped';};
$('download').onclick=()=>{const a=document.createElement('a');const u=URL.createObjectURL(new Blob([JSON.stringify({version:4,workspace:support?'support':'colors',voiceSuites:[...new Set(rows.filter(r=>r.input==='voice-benchmark').map(r=>r.trial))].map(trial=>({trial,cohorts:voiceSummary(rows.filter(r=>r.trial===trial))})),counters:{frames,requests,dropped,unreadFramesOverwritten:mailbox.overwritten},suites:[...new Set(rows.filter(r=>r.input==='benchmark').map(r=>r.trial))].map(trial=>{const batch=rows.filter(r=>r.trial===trial);return {trial,planner:batch[0].planner,cohorts:aggregate(batch)};}),runs:rows},null,2)],{type:'application/json'}));a.href=u;a.download='quickframe-results.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};

function aggregate(records){
 return ['sequential','concurrent'].map(mode=>{
  const cohort=records.filter(x=>x.mode===mode);
  const pass=cohort.filter(x=>x.status==='executed' && x.target===x.expected);
  const counts={};for(const row of cohort) counts[row.status]=(counts[row.status]||0)+1;
  return {mode,attempts:cohort.length,correct:pass.length,statuses:counts,successLatencyMs:stats(pass.map(x=>x.latency)),plannerLatencyMs:stats(pass.map(x=>x.planningMs))};
 });
}
const delay=(ms)=>new Promise(r=>setTimeout(r,ms));
if($('bench')) $('bench').onclick=async()=>{
 if(busy||suite||voiceTrial)return;
 if(speech){$('suiteStatus').textContent='Stop voice first, then restart tab sharing if needed.';return;}
 const planner=$('planner').value,original=$('mode').value,count=Number($('pairs').value);
 if(planner!=='local'&&!media){$('suiteStatus').textContent='Share this tab before using the live model.';return;}
 if(planner==='openai'&&!confirm('Run '+(2*count)+' demo requests using your OpenAI API key? This may incur API charges.'))return;
 const id=crypto.randomUUID();suite={stopped:false};
 const disabled=['bench','mode','planner','pairs','mic','share','shuffle','intent','formRun','voiceArm','voiceReset'].map($);
 disabled.forEach(el=>el.disabled=true);
 try{
  outer: for(let i=0;i<count;i++){
   for(const mode of i%2===0?['sequential','concurrent']:['concurrent','sequential']){
    if(suite.stopped)break outer;
    $('mode').value=mode;await delay(145);
    if(suite.stopped)break outer;
    const option=support?options[i%options.length]:options[[1,2,0][i%3]];const expected=option.id;
    if(support){support.reset();await delay(145);}
    $('suiteStatus').textContent='Pair '+(i+1)+' of '+count+': '+mode;
    submit(option.prompt,'benchmark',{trial:id,expected});
    while(busy)await delay(25);
   }
  }
  const records=rows.filter(x=>x.trial===id);
  $('suiteStatus').textContent=(suite.stopped?'Stopped. ':'Done. ')+records.length+' attempts. Download the log to compare.';
  $('metrics').textContent=JSON.stringify({planner,input:'typed benchmark (not voice)',cohorts:aggregate(records)},null,2);
 }finally{ disabled.forEach(el=>el.disabled=false);$('mode').value=original;suite=null; }
};

function nextVoiceTrial(){
 const pair=Math.floor(voiceIndex/2);
 return {expected:options[pair%options.length].id,prompt:options[pair%options.length].prompt,mode:(voiceIndex+pair)%2===0?'sequential':'concurrent'};
}
function voicePrompt(){
 const {mode,prompt}=nextVoiceTrial();
 $('voiceNext').textContent='Next: '+mode+' · say “'+prompt+'”';
 for(const id of ['voiceArm','voiceReset','mode','planner','bench','share','shuffle','intent','formRun'])
  $(id).disabled=Boolean(voiceTrial);
}
function failVoice(reason){
 if(!voiceTrial||voiceTrial.committed)return;
 const {id,expected,mode}=voiceTrial;
 invalidate();
 log({input:'voice-benchmark',trial:voiceSession,attempt:id,expected,mode,planner:'vision',status:reason});
}
$('voiceArm').onclick=()=>{
 if(!speech||!media||$('planner').value!=='vision'){
  $('voiceStatus').textContent='Select Local screen model, share this tab, and start voice first.';return;
 }
 if(busy||suite||voiceTrial)return;
 const next=nextVoiceTrial();
 $('mode').value=next.mode;
 if(support)support.reset();
 voiceTrial={...next,armedAt:clock(),id:crypto.randomUUID(),timeout:setTimeout(()=>failVoice('no usable speech result in 10 s'),10000)};
 voicePrompt();
 $('voiceStatus').textContent='Listening for “'+next.prompt+'”…';
};
$('voiceReset').onclick=()=>{
 if(voiceTrial||suite||busy)return;
 voiceIndex=0;voiceSession=crypto.randomUUID();
 $('voiceReport').textContent='';$('voiceStatus').textContent='New session. Earlier trials stay in the download.';voicePrompt();
};
voicePrompt();
