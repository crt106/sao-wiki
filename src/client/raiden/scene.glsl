#version 300 es
precision highp float;
in vec2 uv;
out vec4 O;
uniform sampler2D webpage,noiseTex,pathTex;
uniform vec2 res;
uniform float t,light;
#define PI 3.14159265
#define TAU 6.2831853
#define S smoothstep
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return textureLod(noiseTex,(i+.5+f)/512.,0.).r;
}
float fb(vec2 p){
 float v=0.;float w=.51;
 for(int i=0;i<5;i++){v+=n(p)*w;p=mat2(1.68,1.25,-1.25,1.68)*p+31.76;w*=.50;}
 return v;
}
float ridge(float x){
 float v=0.,a=.52;
 for(int i=0;i<7;i++){v+=a*abs(n(vec2(x,21.735+float(i)))-.46);x=x*2.12+12.;a*=.55;}
 return v;
}
float flow(vec2 c,float r,float ti){
 float drift=1.32*ti*pow(3.4/r,1.45);
 vec2 v=rot(drift-.89*log(r))*c;
 vec2 u=v*4.+vec2(log(r)*13.,r*.3);
 float wav=n(u*1.85)+.5*n(3.9*u);
 float l=log(r)+.018*wav;
 float m=.47*n(v*3.3+vec2(l*27.,0.))+.30*n(v*7.1+vec2(0.,l*75.))+.14*n(v*10.+vec2(l*191.,66.))+.09*n(v*20.+vec2(44.,l*555.));
 float silk=.6+.4*sin(l*181.-2.5*v.y+.9*wav);
 return (.23+3.*m*m)*(.76+.41*silk+.11*sin(l*437.+v.x*4.))+ .13*wav;
}
vec4 disk(vec2 plane,float b,float phi,float til,float ti,float hot){
 float d=b-1.;
 vec2 lut=vec2((1.+sign(d)*pow(abs(d),1./3.))/3.,phi/(3.*PI));
 float u=textureLod(pathTex,(lut*vec2(1535.,639.)+.5)/vec2(1536.,640.),0.).r;
 float r=1./max(u,0.0001);
 float inner=3.42+hot*.35;
 if(r<inner-.5||r>18.||b>8.98)return vec4(0.);
 vec3 hit=vec3(plane*sin(phi),cos(phi));
 vec2 c=normalize(vec2(hit.x,hit.z/cos(til)));
 float streaks=flow(c,r,ti);
 float doppler=1.+c.x*.42*sqrt(3./r);
 float heat=pow(3.1/r,1.44)*doppler;
 float alpha=S(inner-.35,inner+.42,r)*(1.-S(8.3,15.,r))*sat(streaks*1.6);
 float rim=bell((r-inner-.47)/.21);
 float energy=(.70*streaks+.30*rim)*heat*(1.+.13*hot);
 float side=sat(.5+c.x*.5+.12*sin(log(r)*9.+ti*.4));
 vec3 cool=mix(vec3(.405,.175,1.20),vec3(1.,.25,.43),side);
 vec3 base=mix(cool,vec3(1.8,.085,.15),hot);
 vec3 fire=base*(1.24*energy)+vec3(.94,.82,1.12)*pow(max(energy,0.),2.6)*(.79-.27*hot);
 return vec4(fire*alpha,alpha*.94);
}
vec3 eventHorizon(vec2 p,vec3 back,float scale,float ti,float hot,float power){
 vec2 a=rot(.22-.09*sin(ti*1.4)+hot*.19)*p/max(.0002,scale);
 float b=length(a); vec2 normal=a/max(b,1.e-5);
 // 倾角随镜头改变。背面从视界上方绕回来，再经次级成像压在底部。
 float til=.092+.025*sin(ti*2.2)+.005*hot;
 float phi=atan(sin(til),-normal.y*cos(til));
 vec4 front=disk(normal,b,phi,til,ti,hot);
 vec4 higher=vec4(0.);
 if(b>.91&&b<1.83){
  higher=disk(normal,b,phi+PI,til,ti,hot);
  if(b<1.10)higher+=.46*disk(normal,b,phi+TAU,til,ti,hot);
 }
 front*=mix(.0,1.,S(.61,.995,b));
 float db=abs(b-1.);
 vec3 red=vec3(1.65,.042,.088);
 vec3 tint=mix(mix(vec3(.42,.18,.92),vec3(1.,.26,.32),sat(.5+normal.x*.62)),red,hot);
 float edge=.0009/max(.01,scale);
 float shadow=S(.994-edge,1.01+edge,b);
 vec3 col=back*shadow;
 float wing=abs(a.y+.10);
 float lightLeak=exp(-wing*3.1)*exp(-abs(a.x)*.32);
 float halo=exp(-abs(b-1.)*3.);
 col+=tint*(.31*lightLeak+.205*halo)*shadow;
 col*=1.-higher.a*.77;
 col+=higher.rgb*.98;
 col+=(tint+.14)*(.39*exp(-db*58.)+.16*exp(-db*12.)+.61*bell(db/(.004+edge)));
 col+=vec3(1.3,1.05,1.12)*bell((b-1.002)/(.002+edge))*.82;
 col=col*(1.-front.a)+front.rgb;
 return mix(back,col,power);
}
float stars(vec2 p, float dens, float size, float fade){
 vec2 q=p*dens;
 vec2 d=fract(q)-.5;vec2 i=floor(q);
 d+=vec2(hash(i+27.),hash(i+17.))*.52-.26;
 return exp(-dot(d,d)*size)*S(fade,1.,hash(i));
}
vec2 focus(float time,float w){
 return vec2(.026*min(w,1.)*sin(time*1.13)*(1.-S(1.6,2.95,time)),.01*cos(time*1.1)*(1.-S(1.9,2.97,time)));
}
vec3 cosmos(vec2 p,vec2 span,float time){
 float grow=S(.22,1.65,time),pull=S(.26,1.44,time);
 float joy=S(.68,2.57,time), snap=S(2.48,3.,time);
 float pinch=pow(snap,1.8);
 float charge=S(.24,.81,time);
 float radius=(.005+.146*grow+.035*joy+.013*bell((time-2.69)/.154)-.117*pinch)*S(.28,.73,time);
 float red=S(1.98,2.98,time);
 vec2 z=p-focus(time,span.x);
 float r=max(.00001,length(z)),ar=atan(z.y,z.x);
 vec2 unit=z/r;
 float taper=1.-S(.36,1.20,r);
 float gravity=(.72*grow+.38*joy+1.42*snap);
 float ripple=.015*sin(64.*(r-time*.70))*bell((r-time*.70+.39)/.12)*charge;
 float dist=r+gravity*.03*taper/(r+.076)+ripple;
 float swirl=gravity*.097*taper/(r+.003);
 float smear=.0+.0018*pull+.0041*snap;
 float ang=swirl+.007*gravity*sin(r*29.-time*4.)*taper;
 vec2 q=(rot(ang)*unit)*dist*(1.-.121*grow-.14*red);
 vec2 samp=(q+focus(time,span.x))/span+.5;
 vec2 ofs=rot(ang)*unit*smear*min(1.,.26/r)/span;
 vec3 page=vec3(texture(webpage,samp+ofs).r,texture(webpage,samp).g,texture(webpage,samp-ofs).b);
 float dark=S(.13,.75,time);
 float luma=dot(page,vec3(.23,.68,.09));
 vec3 steel=mix(vec3(.74,.73,1.0),vec3(.92,.75,.86),red);
 float amt=mix(.96,.54,grow)*(1.-.56*snap);
 if(light>.5){
  // 由中心向外压暗纸色，保留弯曲的字和边线。
  dark=S(.36,.69,time+.07*(.56-r));
  luma=.072+.93*abs(luma-.96);
  amt*=.91;
 }
 vec3 paper=mix(page,vec3(luma)*steel*amt,dark);
 paper*=1.-.35*pull*exp(-r*1.38);
 float w=1.-S(.48,.96,r);
 vec3 outer=vec3(.008,.004,.024);
 vec3 tint=mix(vec3(.36,.13,.68),vec3(.85,.015,.075),.2*grow+.8*red);
 if(grow>.002){
  vec2 k=rot(.23*ang-.035*time)*unit*(r+.3*dist);
  float storm=fb(k*vec2(3.,5.)+vec2(time*.083,-.1*time));
  float s=stars(k,79.,140.,.87)+stars(k,183.,80.,.92)*.4;
  float fog=pow(storm,3.)*(.53+.56*w);
  outer+=tint*fog+.16*fog+vec3(.93,.72,1.)*s*(.33+storm);
  vec2 a=unit*dist;
  float str=n(unit*240.+2.*rot(ang)*unit+vec2(4.*time,3.))*n(unit*37.+vec2(r*6.+4.*time,1.));
  outer+=tint*pow(max(str-.33,0.),3.)*2.8*gravity*bell((r-.33)/.26);
 }
 vec3 col=paper+outer*grow;
 if(grow>.001)col=eventHorizon(z,col,radius,time+2.2*snap,red,charge);
 float inrush=bell((time-2.90)/.125);
 col+=(vec3(1.,.054,.126)+.06)*inrush*bell((r-.14-.67*(1.-snap))/.028)*.55;
 col*=1.-.43*pinch;
 col+=vec3(.89,.65,1.)*exp(-r*22.)*.9*bell((time-.38)/.06);
 col+=vec3(1.,.35,.49)*exp(-abs(z.y)*400.-abs(z.x)*16.)*bell((time-.41)/.11);
 return col;
}
vec3 otherSide(vec2 p,vec2 span,float ti){
 // 水面以地平线为轴投影，远处波纹更窄。
 float time=ti-3.1;
 float aspect=min(1.,span.x);
 vec2 q=p; q.y+=.086;
 vec2 sun=vec2(.117*aspect,.179);
 float depth=max(.0,-q.y);
 float water=S(-.001,.001,-q.y);
 float reflection=0.;
 if(q.y<0.){
  float perspective=1./(.058+depth);
  vec2 f=vec2(q.x,1.)*perspective;
  float w1=n(f*vec2(3.9,9.2)+vec2(1.2,time*.88));
  float w2=n(f*vec2(10.,21.)+vec2(14.,time*1.41));
  float wav=(w1-.5)+.42*(w2-.5);
  q.y=abs(q.y)*(.99+.32*wav)+.03*wav;
  q.x+=wav*(.061+.31*depth);
  reflection=pow(max(wav+.42,0.),4.);
 }
 vec2 toSun=q-sun;
 float r=length(toSun);
 float angle=atan(toSun.y,toSun.x);
 float horizon=pow(max(.0,.44-q.y),1.8);
 float fog=fb(q*vec2(3.,8.)+vec2(100.-time*.042,5.));
 float clouds=fb(q*vec2(4.,26.)+vec2(fog-time*.07,0.36*time+19.));
 float crystal=bell((r-.151)/.033);
 float rim=ridge(angle*6.+time*.28);
 float radius=.145+.004*rim;
 float moon=1.-S(radius-.001,radius+.001,r);
 float fil=fb(q*vec2(14.,50.)+vec2(50.,time*.15));
 float haze=exp(-r*4.3);
 vec3 sky=vec3(.018,.012,.037)+vec3(.155,.002,.015)*fog;
 sky+=vec3(1.0,.052,.088)*haze*(.34+clouds*.57)+vec3(.59,.157,.231)*horizon*clouds;
 sky+=vec3(.34,.07,.13)*exp(-max(0.,q.y)*10.);
 sky+=vec3(1.14,.042,.068)*crystal*pow(fil+.28,2.)*.48;
 sky+=vec3(1.,.14,.10)*bell((r-radius)/.0028)*.32;
 float shade=S(.146,.151,length(toSun+vec2(.015,.013)));
 vec3 body=vec3(.015,.004,.017)+vec3(.085,.00,.008)*(fil*.63+.32);
 body+=vec3(.96,.027,.04)*pow(r/radius,8.)*(.08+fil*.6);
 body+=vec3(.14,.003,.008)*shade;
 sky=mix(sky,body,moon);
 sky+=vec3(1.33,.092,.067)*exp(-abs(r-radius)*670.)*(.79+.9*rim);
 sky+=vec3(1.2,.051,.07)*exp(-abs(r-radius)*115.)*fil;
 sky+=vec3(1.1,.062,.096)*pow(clouds+.11,4.)*exp(-abs(q.y-.13)*9.);
 sky+=stars(q+.042*sin(q.y*7.),146.,70.,.9)*vec3(.76,.26,.21)*(1.-moon);
 // 不同深度的山脊随镜头分别移动。
 for(int j=0;j<4;j++){
  float k=float(j);
  float x=q.x+27.*k-time*.003*(1.+k*k);
  float ridgeH=ridge(x*3.1);
  float center=smoothstep(0.,.68,abs(q.x-sun.x));
  float y=(.041+center*.26)*(.18+1.35*ridgeH)+ridgeH*.070-.019*k;
  float m=S(-.003,.001,y-q.y);
  vec3 far=vec3(.26,.037,.06)*haze*(1.15-k*.24)*(.41+clouds);
  far+=vec3(.011,.006,.017)+vec3(.128,.012,.024)*exp(-abs(q.y-.01)*32.);
  far+=vec3(.44,.042,.021)*exp(-abs(y-q.y)*140.)*(.23+fog)*haze;
  sky=mix(sky,far,m);
 }
 sky+=vec3(.56,.073,.04)*exp(-abs(q.y)*50.)*(.2+haze)*clouds;
 vec3 channel=sky*(.24+.31*clouds)+vec3(.014,.006,.016);
 channel+=vec3(2.0,.116,.093)*reflection*(.023+.86*exp(-abs(q.x-sun.x)*13.))*(.49+.5*exp(-depth*7.));
 return mix(sky,channel,water);
}
void main(){
 vec2 span=res/res.y;
 float unit=min(1.,span.x*1.16);
 vec2 p=(uv-.5)*span;
 float after=max(t-3.087,0.);
 float cut=S(3.013,3.164,t);
 float openT=clamp((t-3.24)/1.12,0.,1.);
 float recoil=after>0.?exp(-after*8.):0.;
 float spread=.105*(1.-exp(-openT*11.))+(.68+.22*span.x)*openT*openT;
 float slide=.095*(1.-exp(-openT*13.))+.082*openT;
 vec2 shake=vec2(sin(t*137.),cos(t*183.))*(.0014*bell((t-2.75)/.31)+.012*recoil);
 const float A=.263;
 vec2 v=rot(-A)*(p+shake);
 float d=v.y;
 float signY=sign(d);
 float head=mix(-.60,.60,cut)*span.x;
 float speed=S(-.13,.018,head-v.x)*S(3.01,3.08,t);
 float offset=spread*(1.+.32*v.x*signY)+.0029*recoil*speed;
 float gap=abs(d)-offset;
 float pause=min(t,3.06)+clamp(t-3.27,0.,1.2)*.17;
 vec2 screen=rot(A)*vec2(v.x-signY*slide,signY*gap);
 float bleed=S(3.27,4.28,t);
 vec3 col=vec3(0.);
 if(gap>-.005&&t<4.43){
  col=cosmos(screen/unit,span/unit,pause);
  if(t>3.24)col*=1.-.68*bleed;
 }
 if((gap<.005||t>=4.43)&&t>3.085){
  vec3 under=otherSide(p*(1.08-.125*S(3.4,6.25,t))/unit,span/unit,t);
  under*=.22+.78*S(3.16,3.99,t);
  col=mix(col,under,max(S(4.3,4.43,t),1.-S(-.0012,.0,gap)));
 }
 // 预压，极细的刀尖先出现，随后一次切透。白热刀芯、绯色边缘共用同一个有向距离场。
 float streak=exp(-abs(d)*185.)*(1.-S(.11,.55,abs(v.x)));
 col+=vec3(1.43,.022,.055)*streak*.84*bell((t-2.992)/.049);
 float hd=length(vec2((v.x-head)*.48,d*1.4));
 float point=bell((t-3.082)/.075);
 float power=speed*(1.-S(3.25,4.31,t));
 float impact=bell((t-3.093)/.021);
 vec3 red=vec3(1.62,.009,.028);
 if(t>3.008&&t<4.31){
   float x=v.x*.985+signY*slide*.32;
   float fr=n(vec2(x*91.,signY*95.+t*6.));
   float fringe=pow(n(vec2(x*37.,173.*d+t))*n(vec2(x*112.+1.,signY*11.+90.*d)),2.);
   float w=.00082+.0036*recoil+.00065*fr;
   float outer=abs(gap);
   vec3 lightRay=vec3(2.,1.56,1.42)*bell(outer/w)+red*(1.18*exp(-outer*180.)+.23*exp(-outer*22.));
   lightRay+=vec3(2.,.081,.062)*pow(fringe,1.4)*exp(-outer*39.)*3.4*(.36+recoil);
   lightRay+=red*.24*bell((outer-.006-.023*openT-.003*fr)/.00095);
   col+=power*lightRay;
   col+=red*exp(-hd*16.)*point+vec3(2.2,1.9,1.86)*exp(-hd*86.)*point;
   col+=vec3(1.,.58,.6)*exp(-abs(v.x)*470.-abs(d)*8.)*impact;
 }
 if(t>3.092&&t<3.148){
   float brush=fb(v*vec2(3.,43.)-t*.22)*n(vec2(v.x*16.,d*246.));
   float edge=abs(d-.006*(brush-.4));
   float iris=abs(length(p)-.081*unit);
   float mark=1.-S(.009,.012,edge-.09*brush*brush);
   float torn=1.-S(.002,.004,iris-.012*brush);
   vec3 hit=vec3(.005,.003,.011);
   hit+=vec3(.46,.008,.009)*S(.32,.62,brush)*exp(-edge*5.);
   hit+=vec3(1.15,.03,.045)*(torn*.85+mark*1.4);
   hit+=vec3(1.9,1.9,1.85)*(1.-S(.002,.004,edge-.005*brush));
   if(t<3.112)hit=vec3(.82,.61,.59)*(1.-sat(mark+torn))+vec3(1.,0.,0.)*bell(edge/.003);
   col=mix(col,hit,.95);
 }
 col*=1.-(S(.16,1.36,t)-S(5.45,6.28,t))*.56*pow(length(uv-.5)*1.38,2.);
 O=vec4(max(col,vec3(0.)),1.);
}
