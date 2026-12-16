// A continuous trefoil swept along the original Eason's World curve.
// The two renderers share its positions, surface normals and optical shading.
(()=>{
'use strict'
const canvas=document.querySelector('#orbit'),button=document.querySelector('#motionToggle'),reset=document.querySelector('#reset')
const {sin,cos,PI,abs,min,max,sqrt}=Math,tau=2*PI
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!reduced.matches,visible=true,scheduled=0,last=0,time=0,rx=0,ry=0,dx=0,dy=0,drag=null,coast=0,gesture=false
const N=512,M=112,count=N*M
const vertices=new Float32Array(6*count),tri=new Uint16Array(6*count)
const model=new Float32Array(7*count)
const unit=(x,y,z)=>{const s=1/sqrt(x*x+y*y+z*z);return [x*s,y*s,z*s]}
const cross=([a,b,c],[d,e,f])=>[b*f-c*e,c*d-a*f,a*e-b*d]
function rotate(x,y,z,a,b,c){
 const h=y*cos(a)-z*sin(a),k=y*sin(a)+z*cos(a),w=x*cos(b)+k*sin(b)
 return [w*cos(c)-h*sin(c),w*sin(c)+h*cos(c),k*cos(b)-x*sin(b)]
}
function center(t){
 const r=1.84+.99*cos(3*t)
 return [r*cos(2*t),r*sin(2*t),.86*sin(3*t)]
}
const profile=x=>Math.sign(x)*abs(x)**.80
let q=0,radius=0
const path=[]
for(let i=0;i<N;i++){
 const t=tau*i/N,P=center(t),B=center(t-.0001),A=center(t+.0001)
 const T=unit(A[0]-B[0],A[1]-B[1],A[2]-B[2]),U=unit(T[1],-T[0],0),V=cross(T,U)
 const a=.62*sin(3*t+.6)+.56,size=.99+.09*cos(3*t+1.9)
 path.push(P)
 for(let j=0;j<M;j++){
  const theta=tau*j/M,x=.565*size*profile(cos(theta)),y=.354*size*profile(sin(theta))
  const u=x*cos(a)-y*sin(a),v=x*sin(a)+y*cos(a),n=i*M+j
  let d=0
  for(let k=0;k<3;k++){
   const p=P[k]+u*U[k]+v*V[k]
   model[n*7+k]=p;d+=p*p
  }
  radius=max(radius,d)
  const m=((i+1)%N)*M+j,delta=(j+1)%M-j
  tri[q++]=n;tri[q++]=n+delta;tri[q++]=m
  tri[q++]=m;tri[q++]=n+delta;tri[q++]=m+delta
 }
}
radius=sqrt(radius)
function diff(a,b){return [model[a]-model[b],model[a+1]-model[b+1],model[a+2]-model[b+2]]}
// Fold shadows follow the geometry, independent of the viewer.
for(let i=0;i<N;i++){
 const near=[]
 for(let j=0;j<N;j+=8){
  const span=abs(j-i)
  if(span<25||span>N-25)continue
  const x=path[i][0]-path[j][0],y=path[i][1]-path[j][1],z=path[i][2]-path[j][2]
  if(x*x+y*y+z*z<8)near.push(path[j])
 }
 for(let j=0;j<M;j++){
  const k=7*(i*M+j),p=7*i*M
  const du=diff(p+7*((j+1)%M),p+7*((j+M-1)%M)),dv=diff((k+M*7)%model.length,(k+model.length-M*7)%model.length)
  const [a,b,c]=unit(...cross(du,dv))
  model[k+3]=a;model[k+4]=b;model[k+5]=c
  let shadow=0
  for(const point of near){
   const x=point[0]-model[k],y=point[1]-model[k+1],z=point[2]-model[k+2]
   const d=x*x+y*y+z*z
   shadow=max(shadow,(x*a+y*b+z*c)/((.33+d)*sqrt(d)))
  }
  model[k+6]=1-min(.64,shadow*.58)
 }
}
const bell=x=>1/(1+x*x*x*x)
function build(){
 const pitch=.36+.29*sin(time*.34),yaw=-.19+.5*sin(time*.27),roll=1.24+.19*sin(time*.22)
 const basis=(x,y,z)=>rotate(...rotate(x,y,z,pitch,yaw,roll),rx,ry,0)
 const [ax,ay,az]=basis(1,0,0),[bx,by,bz]=basis(0,1,0),[cx,cy,cz]=basis(0,0,1)
 let p=0,x0=1,x1=-1,y0=1,y1=-1
 for(let k=0;k<model.length;k+=7){
  const u=model[k],v=model[k+1],w=model[k+2]
  const x=(ax*u+bx*v+cx*w)/radius,y=(ay*u+by*v+cy*w)/radius,z=(az*u+bz*v+cz*w)/radius
  const a=model[k+3],b=model[k+4],c=model[k+5]
  const nx=ax*a+bx*b+cx*c,ny=ay*a+by*b+cy*c,nz=az*a+bz*b+cz*c
  const lens=1-z*.105,X=x/lens,Y=y/lens
  x0=min(x0,X);x1=max(x1,X);y0=min(y0,Y);y1=max(y1,Y)
  vertices[p++]=X;vertices[p++]=Y;vertices[p++]=-z*.8
  // View-dependent grazing highlights, blue absorption and lavender edge dispersion.
  const vx=.105*x,vy=.105*y,ndv=max(0,min(1,(lens*nz-vx*nx-vy*ny)/sqrt(vx*vx+vy*vy+lens*lens)))
  const px=vx+2*ndv*nx,py=vy+2*ndv*ny,pz=2*ndv*nz-lens
  const fres=1-ndv,edge=fres*fres,oc=model[k+6]
  const t=py+.23*px-.24*px*pz+.12*y
  const tint=.5+.5*sin(3.1*x-2.6*y+.85*px-1.7*ny)
  const wave=.5+.5*cos(5.1*ndv+2.6*y+.63*px+.25*x)
  const light=.42+.4*ny+.18*nx
  const pool=bell((t-.59)*3.2)+.64*bell((t+.65)*3.6)
  const flash=.73*bell((t-.74)*11)+.55*bell((px+.42*py-.65)*9)+.42*bell((t+.68)*13)
  const caustic=bell((ndv-.33+.067*px)*10)+.55*bell((ndv-.12)*15)
  const white=.18*pool+.71*flash+.09*edge+.25*caustic+.087*bell((ndv-.49+.11*px)*19)
  const body=(.19*light+.52*wave*wave)*oc
  const violet=tint*tint*(.14+.76*wave)
  const glow=bell((ndv-.67+.075*py)*7)
  vertices[p++]=(.015+.32*body+.39*violet+white+.22*edge+.04*glow)*oc
  vertices[p++]=(.087+.641*body-.09*violet+white+.117*caustic+.12*edge+.096*glow)*oc
  vertices[p++]=(.265+1.22*body+.17*violet+white*.84+.23*caustic+.26*glow+.49*edge)*(.45+.55*oc)
 }
 // Fit projected extents without clipping on arbitrary rotations.
 const size=1.90/max(x1-x0,y1-y0),ox=(x0+x1)*.5,oy=(y0+y1)*.5
 for(let j=0;j<vertices.length;j+=6){
  vertices[j]=(vertices[j]-ox)*size;vertices[j+1]=(vertices[j+1]-oy)*size
 }
}
function gpu(gl){
 const program=gl.createProgram()
 function add(type,code){
  const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 add(gl.VERTEX_SHADER,'attribute vec3 P;attribute vec3 Color;varying vec3 rgb;void main(){gl_Position=vec4(P,1.);rgb=Color;}')
 add(gl.FRAGMENT_SHADER,`precision highp float;
 varying vec3 rgb;
 void main(){
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  gl_FragColor=vec4(rgb+grain*.008,1.);
 }`)
 gl.linkProgram(program);gl.useProgram(program)
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 for(const [name,offset] of [['P',0],['Color',12]]){
  const i=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,offset)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,tri,gl.STATIC_DRAW)
 gl.enable(gl.DEPTH_TEST)
 return size=>{
  gl.viewport(0,0,size,size);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW)
  gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)
 }
}
// A depth-buffer rasterizer for devices that disable WebGL.
function software(ctx){
 let img,depth
 return size=>{
  if(!img||size!==img.width){img=ctx.createImageData(size,size);depth=new Float32Array(size*size)}
  depth.fill(2);const color=img.data
  color.fill(0)
  const v=vertices
  for(let i=0;i<v.length;i+=6){v[i]=(1+v[i])*size/2;v[i+1]=(1-v[i+1])*size/2}
  for(let i=0;i<q;i+=3){
   let a=tri[i]*6,b=tri[i+1]*6,c=tri[i+2]*6
   const x=v[a],y=v[a+1],u=v[b]-x,w=v[b+1]-y,h=v[c]-x,j=v[c+1]-y
   const det=u*j-h*w
   if(det>=-.00001)continue
   const left=max(0,Math.ceil(min(x,x+u,x+h))),right=min(size-1,max(x,x+u,x+h))
   const top=max(0,Math.ceil(min(y,y+w,y+j))),bottom=min(size-1,max(y,y+w,y+j))
   const d=1/det
   for(let iy=top;iy<=bottom;iy++){
    let U=((left-x)*j-(iy-y)*h)*d,V=((iy-y)*u-(left-x)*w)*d
    for(let ix=left;ix<=right;ix++,U+=j*d,V-=w*d){
     const W=1-U-V
     if(U<-.0001||V<-.0001||W<-.0001)continue
     const slot=iy*size+ix,z=v[a+2]*W+v[b+2]*U+v[c+2]*V
     if(z>=depth[slot])continue
     depth[slot]=z
     for(let k=0;k<3;k++)color[slot*4+k]=255*(v[a+3+k]*W+v[b+3+k]*U+v[c+3+k]*V)
     color[slot*4+3]=255
    }
   }
  }
  ctx.putImageData(img,0,0)
 }
}
const gl=canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true})
let draw=gl?gpu(gl):software(canvas.getContext('2d'))
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault()})
canvas.addEventListener('webglcontextrestored',()=>{draw=gpu(gl);request()})
function request(){if(!scheduled&&visible&&!document.hidden)scheduled=requestAnimationFrame(render)}
function render(now){
 scheduled=0
 if(!visible||document.hidden)return
 const dt=min(.06,(now-last)*.001)
 if(dt<(gl?1/45:1/28)&&last&&playing&&!drag){request();return}
 last=now
 if(!drag){
  if(playing)time+=dt
  if(coast>.001){rx+=dx*coast;ry+=dy*coast;coast*=.88}
 }
 const size=min(gl?1500:820,Math.round(canvas.clientWidth*min(2.25,max(1.55,devicePixelRatio))))
 if(size>0){
  if(canvas.width!==size)canvas.width=canvas.height=size
  build();draw(size)
 }
 if(!drag&&(playing||coast>.001))request()
}
function labels(){
 const zh=document.documentElement.lang==='zh-CN'
 button.setAttribute('aria-label',zh?(playing?'暂停旋转':'自动旋转'):(playing?'Pause rotation':'Start rotation'))
 button.title=button.getAttribute('aria-label')
 button.setAttribute('aria-pressed',String(playing))
 reset.title=zh?'恢复初始角度':'Reset view'
 reset.setAttribute('aria-label',reset.title)
 canvas.setAttribute('aria-label',zh?'三维流光环，拖动或用方向键旋转':'3D glass trefoil. Drag or use the arrow keys to rotate.')
}
new MutationObserver(labels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
function start(){rx=ry=time=coast=0;last=0;request()}
reset.onclick=start
button.onclick=()=>{playing=!playing;coast=0;labels();request()}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];dx=dy=coast=0;gesture=false
}
canvas.onpointermove=e=>{
 if(!drag||!e.isPrimary)return
 const f=4.8/canvas.clientWidth
 dx=(e.clientY-drag[1])*f;dy=(e.clientX-drag[0])*f
 rx+=dx;ry+=dy;drag=[e.clientX,e.clientY];gesture=true;request()
}
canvas.onlostpointercapture=()=>{drag=null;coast=gesture&&playing?.68:0;request()}
canvas.onkeydown=e=>{
 const arrows={ArrowUp:[-.2,0],ArrowDown:[.2,0],ArrowLeft:[0,-.2],ArrowRight:[0,.2]}
 if(arrows[e.key]){e.preventDefault();rx+=arrows[e.key][0];ry+=arrows[e.key][1];request()}
 if(e.key===' '){e.preventDefault();button.click()}
 if(e.key==='Home'){e.preventDefault();start()}
}
new ResizeObserver(request).observe(canvas)
new IntersectionObserver(([e])=>{visible=e.isIntersecting;request()}).observe(canvas)
document.addEventListener('visibilitychange',request)
reduced.addEventListener('change',e=>{playing=!e.matches;labels();request()})
labels();request()
})()
