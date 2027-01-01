export const vsFull =
  '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}'

export const blurFS = `#version 300 es
precision highp float;
in vec2 uv;out vec4 O;
uniform sampler2D im;uniform float pre;uniform vec2 stepUV;
vec3 glow(vec2 p){
 vec3 c=texture(im,p).rgb;
 return pre>.5?c*smoothstep(.42,1.26,max(max(c.r,c.g),c.b)):c;
}
void main(){
 vec3 c=vec3(0.);float total=0.;
 for(int i=-7;i<=7;i++){
  float x=float(i),a=exp(-x*x*.065);
  c+=glow(uv+stepUV*x)*a;total+=a;
 }
 O=vec4(c/total,1.);
}
`
export const finishFS = `#version 300 es
precision highp float;
in vec2 uv;out vec4 O;
uniform sampler2D scene,soft,webpage;uniform vec2 res;uniform float t;
float sm(float a,float b){return smoothstep(a,b,t);}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 float initial=sm(.17,.94);
 float end=sm(5.57,6.28);
 vec2 pixel=uv-.5;
 float noise=hash(gl_FragCoord.xy+mod(floor(t*36.),97.)*47.);
 vec3 a=texture(scene,uv).rgb;
 vec3 g=texture(soft,uv).rgb;
 vec3 c=a+g*(.52+.11*sm(2.,3.));
 vec3 hi=max(c-.69,0.);
 c=min(c,vec3(.69))+.31*(1.-exp(-hi*3.22));
 c+=initial*(noise-.5)*.024;
 c*=1.-.22*smoothstep(.37,.73,length(pixel))*initial;
 float stripes=.058*initial*(1.-sm(5.5,6.19));
 if(res.x>res.y)c*=smoothstep(stripes-.001,stripes+.001,min(uv.y,1.-uv.y));
 vec3 source=texture(webpage,uv).rgb;
 c=mix(c,source,1.-sm(.05,.42));
 float r=length(pixel*vec2(res.x/res.y,1.));
 float back=smoothstep(.04,.99,end*1.56-.65*r);
 c=mix(c,source,max(back,sm(6.,6.29)));
 O=vec4(c,1.);
}`
const motion = `
precision highp float;
uniform float t;uniform vec2 res;
#define PI 3.14159265
#define TAU 6.2831853
#define S smoothstep
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float sat(float x){return clamp(x,0.,1.);}
float rnd(float k){vec3 p=fract((k+1.235)*vec3(.1031,.1099,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec2 quad(int id){
 int i=id%6;
 return vec2((i==1||i==2||i==4)?1.:0.,(i==0||i==1||i==3)?-1.:1.);
}
vec2 screen(vec2 p){return p*2.*vec2(res.y/res.x,1.);}
float opening(vec2 xy){
 float u=sat((t-3.24)/1.12);
 vec2 v=rot(-.263)*xy;
 float h=.105*(1.-exp(-u*11.))+(.68+.22*res.x/res.y)*u*u;
 return h*(1.+.32*v.x*sign(v.y))-abs(v.y);
}
`
export const sparksVS =
  '#version 300 es\n' +
  motion +
  `
out vec4 color;centroid out vec2 vq;uniform int kind;
void main(){
 float id=float(gl_InstanceID);
 float a=rnd(id),b=rnd(id+214.),c=rnd(id+1542.),e=rnd(id+3967.),f=rnd(id+1711.);
 float aspect=res.x/res.y,unit=min(1.,aspect*1.16);
 vec2 q=quad(gl_VertexID);
 vq=q;vec2 p;float bright;
 if(kind==0){
  float time=t;
  float snap=S(2.48,3.,time);
  float age=fract(a+time*(.27+.29*f)+.32*snap);
  float life=1.-age;
  float radius=(.005+.146*S(.22,1.65,time)+.035*S(.68,2.57,time)+.013*exp(-pow(abs(time-2.69)/.154,2.))-.117*pow(snap,1.8))*S(.28,.73,time);
  float travel=(.006+.014*e+.089*snap)*(1.+.18*c);
  float seg=(float(gl_VertexID/6)+q.x)/6.;
  float u=life+travel*seg*(.36+age);
  float r=radius+.004+u*(.93+.6*c);
  float ang=b*TAU+.06*time+(.86+.12*e)*log(.033+u);
  vec2 dir=vec2(cos(ang),sin(ang));
  p=r*dir+vec2(.026*min(1.,aspect/unit)*sin(time*1.13)*(1.-S(1.6,2.95,time)),.01*cos(time*1.1)*(1.-S(1.9,2.97,time)));
  p*=unit;
  p+=rot(-.82)*dir*q.y*(.29+f*f*.89)/max(600.,min(900.,res.y));
  bright=S(.61,1.42,t)*(1.-S(2.87,3.026,t))*S(0.,.036,life)*S(.10,.71,age);
  color=vec4(mix(vec3(.62,.45,1.04),vec3(1.41,.055,.14),sat(.96*S(2.15,2.92,time)+.54*c))*(.17+1.7*pow(e,4.)),bright*(1.-seg));
 }else{
  float x=(a-.5)*aspect*1.2;
  float trigger=3.037+.104*a+.04*e+.18*pow(c,4.);
  float u=max(t-trigger,0.);
  float dt=u-.071*S(.005,.12,u);
  float life=(.22+.68*e);
  float fly=1.-exp(-3.6*dt);
  vec2 v=vec2(.065+pow(b,3.)*.79,sign(c-.5)*(.018+.69*pow(abs(2.*c-1.),2.1)));
  if(id<182.){x*=.17;v*=1.22;}
  float len=length(v);
  vec2 fire=vec2(x,0.)+fly*v-vec2(0.,dt*dt*(.14+.32*f));
  vec2 velocity=v*3.6*exp(-3.6*dt)-vec2(0.,dt*(.28+.64*f));
  vec2 side=normalize(vec2(-velocity.y,velocity.x));
  float motion=(.003+.016*f*f)*(.19+min(1.,25.*dt));
  vec2 streak=-q.x*velocity*motion;
  p=rot(.263)*(fire+streak+side*q.y*(.0004+.00139*pow(f,2.))*(1.-.5*q.x));
  bright=S(.0,.023,u)*(1.-S(.18*life,life,dt));
  color=vec4(mix(vec3(1.33,.018,.048),vec3(1.9,.80,.53),pow(f,3.)),bright*(1.-q.x*.82));
 }
 gl_Position=vec4(screen(p),0,1);
}`
export const sparksFS =
  '#version 300 es\n' +
  motion +
  `
in vec4 color;centroid in vec2 vq;out vec4 O;
void main(){O=vec4(color.rgb*(1.-abs(vq.y))*color.a,1.);}
`
export const petalVS =
  '#version 300 es\n' +
  motion +
  `
out vec4 color;centroid out vec2 vq;
mat3 twist(vec3 axis,float a){
 float s=sin(a),c=cos(a),x=axis.x,y=axis.y,z=axis.z;
 return c*mat3(1.)+(1.-c)*outerProduct(axis,axis)+s*mat3(0.,z,-y,-z,0.,x,y,-x,0.);
}
void main(){
 float id=float(gl_InstanceID);
 float a=rnd(id+310.),b=rnd(id+773.),c=rnd(id+420.),d=rnd(id+1231.),e=rnd(id+7777.);
 float time=t-3.12;
 float z=.52+2.75*pow(c,.52);
 float aspect=res.x/res.y;
 float x=(a-.54)*2.75*max(aspect,1.);
 float y=(b-.33)*1.52;
 float wind=(.13+.32*d)*time+.42*(1.-exp(-3.*max(.0,time)));
 y-=.224*time;y+=.097*sin(d*8.+time*3.21+x*5.);
 x+=wind-.46+.06*cos(time*2.7+b*26.);
 vec3 center=vec3(x,y,z+.15*sin(time*2.4+b*28.)-.16*time);
 float life=S(.2,.61,center.z);
 vec2 q=quad(gl_VertexID);
 float u=(q.x+float(gl_VertexID/6))/9.;
 float v=q.y;
 float k=pow(max(.0,sin(u*PI)),.63);
 vec3 p=vec3(u-.5,.177*v*k*(.72+u*.6),.23*sin(u*PI)+.117*v*cos(u*PI));
 mat3 m=twist(normalize(vec3(.5-b,.5-a,.1+d)),1.7*e+time*(2.8+a*4.))+mat3(0.);
 m=twist(vec3(.0,0.,1.),a*8.+time*.7)*m;
 float size=.013+.057*pow(e,3.);
 vec3 view=center+m*p*size;
 vec3 normal=m*normalize(vec3(-.72*cos(PI*u),.67*cos(PI*u),1.));
 vq=vec2(u,v);
 float shine=abs(dot(normal,normalize(vec3(1.3,.83,.45))));
 vec3 rgb=mix(vec3(.15,.002,.02),vec3(1.01,.021,.061),pow(shine,1.6));
 color=vec4(rgb*(.6+.6*d),life);
 gl_Position=vec4(screen(view.xy/max(.15,view.z)),0,1);
}`
export const petalFS =
  '#version 300 es\n' +
  motion +
  `
in vec4 color;centroid in vec2 vq;out vec4 O;
void main(){
 vec2 p=(gl_FragCoord.xy-.5*res)/res.y;
 if(opening(p)<.003)discard;
 float glint=pow(min(abs(vq.y),1.),4.);
 O=vec4(color.rgb*(.55+vq.x)+vec3(.27,.027,.038)*glint,color.a);
}`
export const plantsVS =
  '#version 300 es\n' +
  motion +
  `
layout(location=0)in vec4 shape;
layout(location=1)in vec3 ink;
out vec3 tint;
void main(){
 float x=shape.x,y=shape.y,depth=shape.z;
 float phase=t-4.;
 float wind=.5*sin(x*6.2+phase*2.)+.6*cos(phase*2.7+x*7.);
 float sweep=.13*exp(-max(0.,t-3.3)*1.9);
 float sway=(.024*wind+sweep)*shape.w;
 vec2 pos=vec2(x+sway,y-.14*sway);
 pos*=1.+(phase-.52)*.034*depth;
 pos.x-=.014*phase*depth;
 gl_Position=vec4(screen(pos),0,1);tint=ink;
}
`
export const plantsFS =
  '#version 300 es\n' +
  motion +
  `
in vec3 tint;out vec4 O;
void main(){if(opening((gl_FragCoord.xy-.5*res)/res.y)<.001)discard;O=vec4(tint,1.);}
`
