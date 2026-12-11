// VP8 WebM, millisecond timestamps, no audio. Compressed chunks only.
const bytes=(...a)=>Uint8Array.from(a),join=(...a)=>{const b=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){b.set(x,i);i+=x.length;}return b;};
function uint(n){let a=[];do{a.unshift(n%256);n=Math.floor(n/256);}while(n);return bytes(...a);}
function vint(n){for(let k=1;k<=8;k++){if(n<2**(7*k)-1){const a=new Uint8Array(k);for(let j=k-1;j>=0;j--){a[j]=n%256;n=Math.floor(n/256);}a[0]|=1<<(8-k);return a;}}throw Error('EBML size');}
const el=(id,b)=>join(uint(id),vint(b.length),b), U=(id,n)=>el(id,uint(n)), S=(id,s)=>el(id,new TextEncoder().encode(s));
export class WebM {
 constructor(w,h){this.parts=[el(0x1a45dfa3,join(U(0x4286,1),U(0x42f7,1),U(0x42f2,4),U(0x42f3,8),S(0x4282,'webm'),U(0x4287,4),U(0x4285,2))),bytes(0x18,0x53,0x80,0x67,0x01,255,255,255,255,255,255,255),el(0x1549a966,join(U(0x2ad7b1,1000000),S(0x4d80,'Restaurador TV'),S(0x5741,'Restaurador TV'))),el(0x1654ae6b,el(0xae,join(U(0xd7,1),U(0x73c5,1),U(0x83,1),S(0x86,'V_VP8'),el(0xe0,join(U(0xb0,w),U(0xba,h))))))];this.base=null;this.blocks=[];}
 flush(){if(this.blocks.length){this.parts.push(el(0x1f43b675,join(U(0xe7,this.base),...this.blocks)));this.blocks=[];}}
 add(chunk){const ms=Math.round(chunk.timestamp/1000);if(this.base===null||chunk.type==='key'||ms-this.base>30000){this.flush();this.base=ms;}const t=ms-this.base,b=new Uint8Array(chunk.byteLength);chunk.copyTo(b);this.blocks.push(el(0xa3,join(bytes(0x81,(t>>8)&255,t&255,chunk.type==='key'?128:0),b)));}
 blob(){this.flush();return new Blob(this.parts,{type:'video/webm'});}
}
