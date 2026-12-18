import {stats} from './core.mjs';

// Accept only a speech-end event attached to this utterance. Never substitute
// final-transcript timing for a missing browser speech boundary.
export function speechTiming(turn, paintedAt) {
 const {beganAt, endedAt, finalAt}=turn??{};
 if (![beganAt,endedAt,finalAt,paintedAt].every(Number.isFinite) ||
     beganAt>endedAt || beganAt>finalAt || endedAt>paintedAt || finalAt>paintedAt)
   return {speechEndToPaintMs:null,speechEndToFinalMs:null};
 return {speechEndToPaintMs:Math.round(paintedAt-endedAt),
  speechEndToFinalMs:endedAt<=finalAt?Math.round(finalAt-endedAt):null};
}

export function voiceSummary(rows) {
 return ['sequential','concurrent'].map(mode=>{
  const cohort=rows.filter(r=>r.mode===mode);
  const correct=cohort.filter(r=>r.status==='executed' && r.target===r.expected);
  const measured=correct.map(r=>r.speechEndToPaintMs).filter(Number.isFinite);
  return {mode,attempts:cohort.length,correct:correct.length,
   speechBoundaryMissing:correct.length-measured.length,under1000ms:measured.filter(ms=>ms<1000).length,
   speechEndToPaintMs:stats(measured),finalToPaintMs:stats(correct.map(r=>r.latency).filter(Number.isFinite))};
 });
}
