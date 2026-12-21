import {commands,tickets,initialSupport,visibleTickets,applySupport} from './support_model.mjs';
export function setupSupport($,bumpLayout){
 let current=initialSupport();
 const controls=$('targets');
 for(const command of commands){
  const ticket=tickets.find(t=>t.id===command.id);
  const b=document.createElement('button');
  b.id=command.id;b.type='button';b.style.backgroundColor='rgb('+command.rgb.join(',')+')';
  b.textContent=ticket?'#'+ticket.number+' · '+ticket.title:command.prompt[0].toUpperCase()+command.prompt.slice(1);
  (ticket?$('ticket-buttons'):$('filter-buttons')).append(b);
  b.onclick=()=>{
   const next=applySupport(current,command.id);
   if(!next)return;
   current=next;render();
   $('result').textContent='Applied: '+b.textContent;
   bumpLayout();
  };
 }
 function render(){
  const visible=new Set(visibleTickets(current).map(t=>t.id));
  for(const t of tickets)$(t.id).hidden=!visible.has(t.id);
  $('ticket-state').textContent=current.filter+' · '+(current.query||'all categories')+' · '+visible.size+' ticket(s)';
  const ticket=tickets.find(t=>t.id===current.selected);
  $('ticket-detail').textContent=ticket?'#'+ticket.number+' · '+ticket.status+' · '+ticket.description:'Select an incident to inspect its details.';
 }
 function reset(){
  current=initialSupport();render();bumpLayout();
 }
 reset();
 return {
  commands,aliases:id=>commands.find(c=>c.id===id)?.aliases??[],
  reset,
  snapshot:()=>({...current}),
  shuffled:()=>{$('ticket-buttons').append($('ticket-buttons').firstElementChild);bumpLayout();}
 };
}
