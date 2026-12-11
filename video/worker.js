import {solve} from './solver.js?v=0.1.4';
import {openMP4} from './mp4.js?v=0.1.4';
import {WebM} from './webm.js?v=0.1.4';
import {presentationBuffer} from './presentation.js?v=0.1.4';
const sleep=()=>new Promise(r=>setTimeout(r,4));
self.onmessage=async ({data:m})=>{let decoder=null,encoder=null;try{
 const src=await openMP4(m.file);
 if(m.kind==='inspect'){postMessage({kind:'info',w:src.w,h:src.h,count:src.count,fps:src.fps,codec:src.codec});return;}
 const {w,h,block,alpha,beta,mu,eps,maxit}=m; const N=w*h;
 if(!self.VideoDecoder||!self.VideoEncoder||!self.OffscreenCanvas)throw Error('Se requiere un navegador con WebCodecs y OffscreenCanvas.');
 const dc={codec:src.codec,description:src.description,codedWidth:src.w,codedHeight:src.h,hardwareAcceleration:'prefer-software',optimizeForLatency:false};
 const ec={codec:'vp8',width:w,height:h,bitrate:Math.max(250000,Math.round(w*h*src.fps*.09)),framerate:src.fps,latencyMode:'quality'};
 if(!(await VideoDecoder.isConfigSupported(dc)).supported)throw Error('El navegador no admite este perfil H.264.');
 if(!(await VideoEncoder.isConfigSupported(ec)).supported)throw Error('El navegador no admite codificación VP8.');
 const mux=new WebM(w,h),frames=[],canvas=new OffscreenCanvas(w,h),ctx=canvas.getContext('2d',{willReadFrequently:true});
 let fatal=null,done=0,decoded=0,win=0,failed=0,maxCert=0,seconds=0,lastOut=-1,encoded=0;const start=performance.now();
 encoder=new VideoEncoder({output:c=>{try{mux.add(c);encoded++;}catch(e){fatal=e;}},error:e=>fatal=e});encoder.configure(ec);
 const reorder=presentationBuffer(src.timestamps,f=>frames.push(f),Math.min(128,Math.max(4,Math.floor(128*1048576/N))));
 decoder=new VideoDecoder({output:frame=>{try{if(fatal)return;
  ctx.drawImage(frame,0,0,w,h);const pix=ctx.getImageData(0,0,w,h).data,raw=new Uint8Array(N);
  for(let i=0,j=0;i<N;i++,j+=4)raw[i]=Math.round(.2126*pix[j]+.7152*pix[j+1]+.0722*pix[j+2]);
  reorder.push({raw,ts:frame.timestamp,duration:frame.duration||Math.round(1e6/src.fps)});decoded++;
 }catch(e){fatal=e;}finally{frame.close();}},error:e=>fatal=e});decoder.configure(dc);
 async function process(final){
  if(!frames.length)return;
  const T=final?frames.length:block, raw=new Uint8Array(N*T);
  for(let t=0;t<T;t++)raw.set(frames[t].raw,t*N);
  win++;const r=solve(raw,w,h,T,{alpha,beta,mu,eps,maxit},p=>postMessage({kind:'progress',done,total:src.count,win,it:p.it,cert:p.cert,stage:'optimizando'}));
  seconds+=r.seconds;maxCert=Math.max(maxCert,r.cert);if(!r.ok)failed++;
  const rgba=ctx.createImageData(w,h), end=final?T:T-1;
  for(let t=0;t<end;t++){
   const f=frames[t];if(f.id<=lastOut)continue;
   for(let i=0,j=0;i<N;i++,j+=4){const v=f.raw[i]===0?0:Math.round(Math.min(1,Math.max(0,r.u[t*N+i]))*255);rgba.data[j]=rgba.data[j+1]=rgba.data[j+2]=v;rgba.data[j+3]=255;}
   ctx.putImageData(rgba,0,0);const vf=new VideoFrame(canvas,{timestamp:f.ts,duration:f.duration});encoder.encode(vf,{keyFrame:done===0||done%Math.max(1,Math.round(src.fps*2))===0});vf.close();lastOut=f.id;done++;
   while(encoder.encodeQueueSize>4){if(fatal)throw fatal;await sleep();}
  }
  postMessage({kind:'progress',done,total:src.count,win,it:r.it,cert:r.cert,stage:'codificando'});
  frames.splice(0,final?T:T-2);
 }
 for(let i=0;i<src.count;i++){
  if(fatal)throw fatal;
  decoder.decode(await src.sample(i));
  while(decoder.decodeQueueSize>4){if(fatal)throw fatal; if(frames.length>block)await process(false);else await sleep();}
  while(frames.length>block)await process(false);
 }
 await decoder.flush();if(fatal)throw fatal;reorder.finish();while(frames.length>block)await process(false);await process(true);await encoder.flush();if(fatal)throw fatal;
 decoder.close();encoder.close();if(done!==decoded||decoded!==src.count||encoded!==done)throw Error(`Conteo de cuadros inesperado: exportados ${encoded}, enviados ${done}, decodificados ${decoded}, esperados ${src.count}`);
 postMessage({kind:'result',blob:mux.blob(),done,win,failed,maxCert,seconds,wall:(performance.now()-start)/1000,w,h});
 }catch(e){postMessage({kind:'error',message:String(e.message||e)});}finally{for(const codec of [decoder,encoder]){try{if(codec&&codec.state!=='closed')codec.close();}catch{}}self.close();}};
