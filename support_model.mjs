// Intent grammar for an allowlisted fictional help desk; calibrated visual markers.
// No real IT systems, external sites, arbitrary text entry, or destructive operations.
export const commands=Object.freeze([
 {id:'all',prompt:'show all tickets',aliases:['show all tickets','show all','all tickets'],rgb:[38,142,231]},
 {id:'open',prompt:'show open tickets',aliases:['show open tickets','filter open tickets','show open issues'],rgb:[53,211,159]},
 {id:'resolved',prompt:'show resolved tickets',aliases:['show resolved tickets','filter resolved tickets','show closed tickets'],rgb:[230,153,48]},
 {id:'search-vpn',prompt:'search vpn',aliases:['search vpn','find vpn','search for vpn'],rgb:[156,111,240]},
 {id:'search-email',prompt:'search email',aliases:['search email','find email','search for email','search mail'],rgb:[247,112,157]},
 {id:'search-wifi',prompt:'search wifi',aliases:['search wifi','search wi fi','find wifi','search for wifi'],rgb:[29,186,210]},
 {id:'clear-search',prompt:'clear search',aliases:['clear search','reset search','remove search filter'],rgb:[208,216,232]},
 {id:'t101',prompt:'open ticket 101',aliases:['open ticket 101','open ticket one oh one','open ticket one hundred one','open ticket one hundred and one','open vpn ticket'],rgb:[246,89,57]},
 {id:'t102',prompt:'open ticket 102',aliases:['open ticket 102','open ticket one oh two','open ticket one hundred two','open ticket one hundred and two','open email ticket'],rgb:[174,207,54]},
 {id:'t103',prompt:'open ticket 103',aliases:['open ticket 103','open ticket one oh three','open ticket one hundred three','open ticket one hundred and three','open wifi ticket','open wi fi ticket'],rgb:[245,206,72]}
]);
const clean=s=>String(s).toLowerCase().replace(/[.,!?]/g,' ').replace(/-/g,' ').trim().replace(/\s+/g,' ').replace(/^please /,'').replace(/ please$/,'');
export function parseSupport(text){
 const x=clean(text);
 return commands.find(c=>c.aliases.includes(x))??null;
}
export function planSupport({intent,image,view,controls}){
 const action=parseSupport(intent);
 if(!action||!image||!view?.width||!view?.height)return {kind:'none'};
 const {width,height,data}=image, sx=width/view.width,sy=height/view.height;
 const hits=[];
 for(const c of controls){
  const [x,y,w,h]=c.rect;
  const x0=Math.max(0,Math.ceil(x*sx)),x1=Math.min(width,Math.floor((x+w)*sx));
  const y0=Math.max(0,Math.ceil(y*sy)),y1=Math.min(height,Math.floor((y+h)*sy));
  let n=0,px=0,py=0;
  for(let j=y0;j<y1;j+=2)for(let i=x0;i<x1;i+=2){
   const k=(j*width+i)*4;
   const d=action.rgb.reduce((sum,rgb,l)=>sum+(data[k+l]-rgb)**2,0);
   if(d>20**2)continue;
   n++;px+=i;py+=j;
  }
  if(n>=24)hits.push({c,x:px/n/sx,y:py/n/sy});
 }
 if(hits.length!==1||hits[0].c.id!==action.id)return {kind:'none'};
 return {kind:'press',id:action.id,label:action.id,x:hits[0].x,y:hits[0].y};
}
export const tickets=Object.freeze([
 {id:'t101',number:'101',title:'VPN login fails',status:'Open',category:'vpn',description:'Remote employee cannot sign in to the demo VPN. Suggested next step: verify the account and review authentication logs.'},
 {id:'t102',number:'102',title:'Email sync delayed',status:'Open',category:'email',description:'Demo mailbox messages are delayed. Suggested next step: check queue health and client sync settings.'},
 {id:'t103',number:'103',title:'Wi-Fi connection drops',status:'Resolved',category:'wifi',description:'A simulated wireless connectivity issue was resolved by changing the access point configuration.'}
]);
export const initialSupport=()=>({filter:'All',query:'',selected:null});
export const visibleTickets=state=>tickets.filter(t=>(state.filter==='All'||t.status===state.filter)&&(!state.query||t.category===state.query));
export function applySupport(state,id){
 if(!commands.some(c=>c.id===id))return null;
 if(id.startsWith('t')){
  if(!visibleTickets(state).some(t=>t.id===id))return null;
  return {...state,selected:id};
 }
 if(id.startsWith('search-'))return {...state,query:id.slice(7),selected:null};
 if(id==='clear-search')return {...state,query:'',selected:null};
 return {...state,filter:({all:'All',open:'Open',resolved:'Resolved'})[id],selected:null};
}
