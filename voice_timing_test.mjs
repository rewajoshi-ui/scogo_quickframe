import assert from 'node:assert/strict';
import {speechTiming,voiceSummary} from './voice_timing.mjs';
assert.deepEqual(speechTiming({beganAt:20,endedAt:250,finalAt:550},570),{speechEndToPaintMs:320,speechEndToFinalMs:300});
assert.deepEqual(speechTiming({beganAt:20,endedAt:555,finalAt:550},570),{speechEndToPaintMs:15,speechEndToFinalMs:null});
for(const turn of [null,{}, {beganAt:20,finalAt:50}, {beganAt:70,endedAt:60,finalAt:80}, {beganAt:20,endedAt:100,finalAt:50}])
 assert.equal(speechTiming(turn,90).speechEndToPaintMs,null);
const row={mode:'concurrent',status:'executed',expected:'mint',target:'mint',latency:12};
const [,con]=voiceSummary([{...row,speechEndToPaintMs:999},{...row,speechEndToPaintMs:1000},
 {...row,speechEndToPaintMs:null},{...row,status:'wrong target',target:'coral',speechEndToPaintMs:100}]);
assert.equal(con.attempts,4);assert.equal(con.correct,3);assert.equal(con.speechBoundaryMissing,1);assert.equal(con.under1000ms,1);
assert.equal(con.speechEndToPaintMs.n,2);assert.equal(con.finalToPaintMs.n,3);
