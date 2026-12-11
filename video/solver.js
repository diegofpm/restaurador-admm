// Chambolle–Pock: zero spatial shifts at boundaries; forward spatial differences.
export function solve(raw,w,h,T,opt={},progress=()=>{}) {
 const {alpha=.4,beta=.2,mu=1.0625,eps=.01,maxit=200}=opt;
 const N=w*h,M=N*T,c=1/Math.sqrt(5), u=new Float32Array(M), bar=new Float32Array(M), p=new Float32Array(M*2),q=new Float32Array((T-1)*N*5);
 let fm=1; for(let i=0;i<M;i++){const f=Math.max(1,raw[i]);fm=Math.max(fm,f);bar[i]=u[i]=mu*f/255;}
 const kap=(255/fm)**2;
 let tau=.5,sig=.99/(12*tau),cert=Infinity,objective=0,it=0;
 function gather(i,j,x,y){let z=q[j];if(y+1<h)z+=q[j+5*w+1];if(y>0)z+=q[j-5*w+2];if(x+1<w)z+=q[j+5+3];if(x>0)z+=q[j-5+4];return z*c;}
 function adj(i,x,y,t){let z=-p[2*i]-p[2*i+1];if(x>0)z+=p[2*i-2];if(y>0)z+=p[2*(i-w)+1];if(t>0)z+=gather(i,5*(i-N),x,y);if(t<T-1)z-=gather(i,5*i,x,y);return z;}
 const start=performance.now();
 for(it=1;it<=maxit;it++){
  const th=1/Math.sqrt(1+2*kap*tau);
  for(let t=0,i=0;t<T;t++)for(let y=0;y<h;y++)for(let x=0;x<w;x++,i++){
   const a=p[2*i]+sig*(x+1<w?bar[i+1]-bar[i]:0), b=p[2*i+1]+sig*(y+1<h?bar[i+w]-bar[i]:0),s=alpha===0?0:alpha/Math.max(alpha,Math.sqrt(a*a+b*b));p[2*i]=a*s;p[2*i+1]=b*s;
   if(t<T-1){const j=5*i,k=sig*c,v0=q[j]+k*(bar[i+N]-bar[i]),v1=q[j+1]+(y>0?k*(bar[i+N-w]-bar[i-w]):0),v2=q[j+2]+(y+1<h?k*(bar[i+N+w]-bar[i+w]):0),v3=q[j+3]+(x>0?k*(bar[i+N-1]-bar[i-1]):0),v4=q[j+4]+(x+1<w?k*(bar[i+N+1]-bar[i+1]):0),r=beta===0?0:beta/Math.max(beta,Math.sqrt(v0*v0+v1*v1+v2*v2+v3*v3+v4*v4));q[j]=v0*r;q[j+1]=v1*r;q[j+2]=v2*r;q[j+3]=v3*r;q[j+4]=v4*r;}
  }
  for(let t=0,i=0;t<T;t++)for(let y=0;y<h;y++)for(let x=0;x<w;x++,i++){
   const f=Math.max(1,raw[i])/255,f2=f*f,old=u[i],v=(f2*(old-tau*adj(i,x,y,t))+tau*mu*f)/(f2+tau);u[i]=v;bar[i]=v+th*(v-old);
  }
  tau*=th;sig/=th;
  if(it%10===0||it===maxit){let g=0,jval=0;for(let t=0,i=0;t<T;t++)for(let y=0;y<h;y++)for(let x=0;x<w;x++,i++){
    const f=Math.max(1,raw[i])/255,r=u[i]/f-mu,d=r+f*adj(i,x,y,t),dx=x+1<w?u[i+1]-u[i]:0,dy=y+1<h?u[i+w]-u[i]:0;let reg=alpha*Math.sqrt(dx*dx+dy*dy),ip=p[2*i]*dx+p[2*i+1]*dy;
    if(t<T-1){const j=5*i,d0=c*(u[i+N]-u[i]),d1=y>0?c*(u[i+N-w]-u[i-w]):0,d2=y+1<h?c*(u[i+N+w]-u[i+w]):0,d3=x>0?c*(u[i+N-1]-u[i-1]):0,d4=x+1<w?c*(u[i+N+1]-u[i+1]):0;reg+=beta*Math.sqrt(d0*d0+d1*d1+d2*d2+d3*d3+d4*d4);ip+=q[j]*d0+q[j+1]*d1+q[j+2]*d2+q[j+3]*d3+q[j+4]*d4;}
    g+=.5*d*d+reg-ip;jval+=.5*r*r+reg;
   } cert=Math.sqrt(2*Math.max(0,g/M)/kap);objective=jval/M;progress({it,cert,objective});if(cert<=eps)break;}
 }
 return {u,it:Math.min(it,maxit),cert,objective,ok:cert<=eps,seconds:(performance.now()-start)/1000,stateBytes:raw.byteLength+u.byteLength+bar.byteLength+p.byteLength+q.byteLength};
}
