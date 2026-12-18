// Pure state helpers shared by the browser and the tests.
export function chooseCommand(s) {
  const v = s.intent.toLowerCase().trim().replace(/[.!?]+$/,'');
  if (v === 'stop' || v === 'cancel') return {kind:'none'};
  const t = s.controls.find(x=> x.aliases.includes(v));
  return t ? {kind:'press',id:t.id} : {kind:'none'};
}
const key = (t) => JSON.stringify([t.id,t.label,t.rect]);
export function validate(command, source, now) {
  if (command?.kind !== 'press') return 'no action';
  if (source.revision !== now.revision) return 'intent changed';
  if (source.layout !== now.layout) return 'layout changed';
  if (now.time-source.time > 1800) return 'plan expired';
  const before=source.controls.find(x=>x.id===command.id);
  const after=now.controls.find(x=>x.id===command.id);
  if (!before || !after || key(before)!==key(after)) return 'target moved or disappeared';
  return null;
}
export function stats(raw) {
  if (!raw.length) return {n:0,p50:null,p95:null};
  const a=raw.slice().sort((x,y)=>x-y);
  const p=q=>Math.round(a[Math.max(0,Math.ceil(a.length*q)-1)]);
  return {n:a.length,p50:p(.5),p95:p(.95)};
}
