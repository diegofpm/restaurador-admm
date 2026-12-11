// Reorder decoded frames before temporal optimization using MP4 presentation timestamps.
export function presentationBuffer(timestamps,emit,maxPending=64){
 const expected=Array.from(timestamps).sort((a,b)=>a-b);
 const remaining=new Map();for(const ts of expected)remaining.set(ts,(remaining.get(ts)||0)+1);
 const pending=new Map();let next=0,buffered=0;
 return {
  push(frame){
   const ts=frame.ts,n=remaining.get(ts)||0;
   if(!n)throw Error('Marca de tiempo de video inesperada: '+ts);
   if(n===1)remaining.delete(ts);else remaining.set(ts,n-1);
   if(!pending.has(ts))pending.set(ts,[]);
   pending.get(ts).push(frame);buffered++;
   while(next<expected.length){const t=expected[next],q=pending.get(t);if(!q?.length)break;const f=q.shift();if(!q.length)pending.delete(t);emit({...f,id:next++});buffered--;}
   if(buffered>maxPending)throw Error('El decodificador no entregó a tiempo el fotograma '+(next+1)+' (PTS '+expected[next]+' μs); '+buffered+' fotogramas posteriores en espera. Se canceló para proteger la memoria, sin eliminar el original.');
  },
  finish(){if(next!==expected.length||buffered!==0)throw Error('Faltan fotogramas del decodificador: '+next+'/'+expected.length);},
  get count(){return next;}
 };
}
