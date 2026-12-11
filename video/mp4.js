// Minimal non-fragmented AVC MP4 reader. Reads only moov and individual compressed samples.
function compositionOffset(raw,version,duration){
 if(version===1)return raw>=0x80000000?raw-0x100000000:raw;
 if(version!==0)throw Error('Versión ctts no compatible: '+version);
 // Some encoders store small negative offsets as signed int32 in a v0 table.
 // Only repair when the unsigned interpretation exceeds the whole track duration
 // and the signed interpretation is within that duration.
 const signed=raw-0x100000000;
 return raw>=0x80000000&&raw>duration&&signed>=-duration?signed:raw;
}
export async function openMP4(file){
 const read=async(a,n)=>new Uint8Array(await file.slice(a,a+n).arrayBuffer());
 const type=(a,i)=>String.fromCharCode(...a.subarray(i,i+4));let pos=0,moov;
 while(pos+8<=file.size){const b=await read(pos,16),v=new DataView(b.buffer);let n=v.getUint32(0),head=8;if(n===1){n=Number(v.getBigUint64(8));head=16;}if(n===0)n=file.size-pos;if(n<head||pos+n>file.size)throw Error('MP4 inválido');if(type(b,4)==='moov'){moov=await read(pos+head,n-head);break;}pos+=n;}
 if(!moov)throw Error('No se encontró moov');const d=new DataView(moov.buffer);const u=i=>d.getUint32(i),s=i=>d.getInt32(i);
 function boxes(a,b){const out=[];for(let i=a;i+8<=b;){let n=u(i),h=8;if(n===1){n=Number(d.getBigUint64(i+8));h=16;}if(!n)n=b-i;if(n<h||i+n>b)break;out.push({type:type(moov,i+4),a:i+h,b:i+n});i+=n;}return out;}
 function child(x,t){return boxes(x.a,x.b).find(b=>b.type===t);}const root={a:0,b:moov.length};let st,md;
 for(const tr of boxes(root.a,root.b).filter(x=>x.type==='trak')){const m=child(tr,'mdia'),hd=m&&child(m,'hdlr');if(hd&&type(moov,hd.a+8)==='vide'){md=child(m,'mdhd');st=child(child(m,'minf'),'stbl');break;}}
 if(!st||!md)throw Error('No hay pista de video');const ts=u(md.a+(moov[md.a]===1?20:12));
 const get=t=>{const v=child(st,t);if(!v)throw Error('Tabla MP4 no compatible: '+t);return v.a;};const sd=get('stsd'),entry=boxes(sd+8,child(st,'stsd').b)[0];
 if(!entry||entry.type!=='avc1')throw Error('Esta versión admite MP4 H.264 (avc1) no fragmentado.');
 const w=d.getUint16(entry.a+24),h=d.getUint16(entry.a+26),av=boxes(entry.a+78,entry.b).find(x=>x.type==='avcC');if(!av)throw Error('Falta avcC');
 const desc=moov.slice(av.a,av.b),codec='avc1.'+[desc[1],desc[2],desc[3]].map(x=>x.toString(16).padStart(2,'0')).join('');
 const sz=get('stsz'),constant=u(sz+4),count=u(sz+8);if(!count)throw Error('MP4 fragmentado no compatible');const sizes=Array.from({length:count},(_,i)=>constant||u(sz+12+i*4));
 function table(t,k){const x=get(t);return Array.from({length:u(x+4)},(_,i)=>Array.from({length:k},(_,j)=>u(x+8+4*(k*i+j))));}
 const chunks=child(st,'stco')?table('stco',1).map(x=>x[0]):(()=>{const x=get('co64');return Array.from({length:u(x+4)},(_,i)=>Number(d.getBigUint64(x+8+i*8)));})();
 const sc=table('stsc',3),offsets=[];let ix=0,si=0;for(let i=0;i<chunks.length;i++){while(ix+1<sc.length&&sc[ix+1][0]<=i+1)ix++;if(sc[ix][2]!==1)throw Error('Cambio de descripción no soportado');let o=chunks[i];for(let j=0;j<sc[ix][1]&&si<count;j++,si++){offsets.push(o);o+=sizes[si];}}if(si!==count)throw Error('Índice MP4 incompleto');
 const dur=[];for(const [n,delta] of table('stts',2))for(let j=0;j<n;j++)dur.push(delta);if(dur.length!==count)throw Error('stts inválido');
 const ctts=child(st,'ctts'),co=[];if(ctts){const a=ctts.a,trackDuration=dur.reduce((sum,v)=>sum+v,0);for(let i=0;i<u(a+4);i++){const n=u(a+8+i*8),v=compositionOffset(u(a+12+i*8),moov[a],trackDuration);if(co.length+n>count)throw Error('ctts inválido: demasiadas muestras');for(let j=0;j<n;j++)co.push(v);}if(co.length!==count)throw Error('ctts inválido: faltan muestras');}
 const keys=child(st,'stss')?new Set(table('stss',1).map(x=>x[0])):null;let dt=0;const pts=dur.map((v,i)=>{const p=dt+(co[i]||0);dt+=v;return p;});let min=Infinity;for(const p of pts)min=Math.min(min,p);
 const timestamps=pts.map(p=>Math.round((p-min)*1e6/ts));
 return {w,h,count,fps:count*ts/dt,codec,description:desc,timestamps,async sample(i){return new EncodedVideoChunk({type:!keys||keys.has(i+1)?'key':'delta',timestamp:timestamps[i],duration:Math.round(dur[i]*1e6/ts),data:await read(offsets[i],sizes[i])});}};
}
