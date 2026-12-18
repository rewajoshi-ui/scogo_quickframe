// Small task-specific local multimodal model, no credentials or runtime dependencies.
// Intent: smoothed multinomial naive Bayes. Vision: nearest calibrated RGB class,
// with a minimum-pixel threshold and center-of-mass locator.
const groups={
 amber:['amber','gold','yellow','orange','golden','sunshine'],
 mint:['mint','green','seafoam','teal','aqua','turquoise'],
 coral:['coral','pink','salmon','peach','rose','red']};
const training=Object.entries(groups).flatMap(([id,words])=>words.flatMap(w=>[
 [id,'open '+w],[id,'click '+w],[id,'choose '+w],[id,'select '+w],[id,'tap '+w],[id,'pick '+w]
]));
const token=s=>String(s).toLowerCase().match(/[a-z]+/g)||[];
const classes=Object.keys(groups), vocab=new Set(), words={}, totals={};
for(const [c,t] of training){
 const counts=words[c]??=Object.create(null);
 for(const w of token(t)){vocab.add(w);counts[w]=(counts[w]||0)+1;totals[c]=(totals[c]||0)+1;}
}
export function classifyIntent(text){
 const ts=token(text);
 if(ts.some(w=>['stop','cancel','wait','dont','no','not'].includes(w))|| /\bdon't\b/i.test(text))return null;
 const mentioned=classes.filter(c=>groups[c].some(w=>ts.includes(w)));
 if(mentioned.length!==1)return null;
 // Do not interpret questions or descriptive text as commands.
 if(ts.length>1&&!ts.some(w=>['open','click','choose','select','tap','pick','show','press'].includes(w)))return null;
 const scores=classes.map(c=>ts.filter(w=>vocab.has(w)).reduce((a,w)=>a+Math.log(((words[c][w]||0)+1)/(totals[c]+vocab.size)),0));
 const hi=Math.max(...scores), sum=scores.reduce((z,x)=>z+Math.exp(x-hi),0);
 const c=classes[scores.indexOf(hi)];
 return c===mentioned[0] && 1/sum>=.75?c:null;
}
const palette={amber:[247,172,44],mint:[74,211,157],coral:[246,112,132]};
const dist=(a,b,c,p)=>(a-p[0])**2+(b-p[1])**2+(c-p[2])**2;
export function locateColor(image,label,bounds){
 if(!image||!palette[label])return null;
 const {data,width,height}=image;
 const [x,y,w,h]=bounds;
 const x0=Math.max(0,Math.floor(x)), y0=Math.max(0,Math.floor(y));
 const x1=Math.min(width,Math.ceil(x+w)), y1=Math.min(height,Math.ceil(y+h));
 let n=0,sx=0,sy=0;
 for(let j=y0;j<y1;j+=2)for(let i=x0;i<x1;i+=2){
   const k=(j*width+i)*4, a=data[k],b=data[k+1],c=data[k+2];
   const d=dist(a,b,c,palette[label]);
   if(d>36**2 || classes.some(cl=>cl!==label&&dist(a,b,c,palette[cl])<=d))continue;
   n++;sx+=i;sy+=j;
 }
 return n>=24?{x:sx/n,y:sy/n,pixels:n}:null;
}
export function planLocalVision({intent,image,view,controls}){
 const label=classifyIntent(intent);
 if(!label||!image||!view?.width||!view?.height)return {kind:'none'};
 const xs=image.width/view.width,ys=image.height/view.height;
 const hits=[];
 for(const t of controls){
   const [x,y,w,h]=t.rect;
   const point=locateColor(image,label,[x*xs,y*ys,w*xs,h*ys]);
   if(point)hits.push({t,point});
 }
 if(hits.length!==1)return {kind:'none'};
 const {t,point}=hits[0];
 return {kind:'press',id:t.id,label,x:point.x/xs,y:point.y/ys};
}
