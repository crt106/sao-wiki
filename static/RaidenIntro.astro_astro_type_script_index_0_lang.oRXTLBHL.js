var e=()=>[...document.querySelectorAll(`body > header, body > main, body > footer`)];async function t(t,n,r){let i=document.createElement(`canvas`);i.setAttribute(`content`,`drawable`),i.width=t,i.height=n;let a=i.getContext(`2d`,{alpha:!1}),o=document.documentElement.clientWidth,s=window.innerHeight;if(a.drawElementImage&&i.requestPaint){let r=document.createElement(`div`);r.setAttribute(`drawable`,``),r.inert=!0,r.style.cssText=`width:100%;height:100%;overflow:hidden;background:var(--bg)`,i.style.cssText=`position:fixed;inset:0;width:${o}px;height:${s}px;pointer-events:none;z-index:-1`,i.setAttribute(`aria-hidden`,`true`);for(let t of e())r.append(t.cloneNode(!0));i.append(r),document.body.append(i);try{r.scrollTop=window.scrollY;for(let e of[`.side`,`.contents`,`.crumb`]){let t=r.querySelector(e),n=document.querySelector(e);t&&n&&t.scrollTo(n.scrollLeft,n.scrollTop)}for(let e of r.getAnimations({subtree:!0}))e.finish();return await new Promise((e,o)=>{let s=window.setTimeout(()=>o(Error(`绘制视口超时`)),450);i.addEventListener(`paint`,()=>{clearTimeout(s);try{a.drawElementImage(r,0,0,t,n),a.getImageData(0,0,1,1),e()}catch(e){o(e)}},{once:!0}),i.requestPaint()}),i}catch{i.width=t}finally{i.remove(),r.remove()}}r.throwIfAborted(),a.scale(t/o,n/s),a.fillStyle=getComputedStyle(document.documentElement).backgroundColor,a.fillRect(0,0,o,s);let c=document.createRange();function l(e){if(e instanceof Text){if(!e.data.trim())return;c.selectNodeContents(e);let t=c.getBoundingClientRect();if(!t.height||t.bottom<0||t.top>s)return;let n=getComputedStyle(e.parentElement);a.font=n.fontWeight+` `+n.fontSize+` `+n.fontFamily,a.fillStyle=n.color,a.textBaseline=`middle`;for(let t=0;t<e.length;t++){if(/\s/.test(e.data[t]))continue;c.setStart(e,t),c.setEnd(e,t+1);let n=c.getBoundingClientRect();a.fillText(e.data[t],n.x,n.y+n.height*.53)}}else if(e instanceof HTMLElement){let t=e.getBoundingClientRect();if(!t.width||!t.height||t.bottom<0||t.top>s)return;let n=getComputedStyle(e);if(a.fillStyle=n.backgroundColor,a.fillRect(t.x,t.y,t.width,t.height),parseFloat(n.borderBottomWidth)&&(a.fillStyle=n.borderBottomColor,a.fillRect(t.x,t.bottom-1,t.width,1)),e instanceof HTMLImageElement&&e.naturalWidth&&(e.currentSrc.startsWith(`data:image/`)||location.protocol!==`file:`&&new URL(e.currentSrc).origin===location.origin)){let n=Math.max(t.width/e.naturalWidth,t.height/e.naturalHeight),r=t.width/n,i=t.height/n;a.drawImage(e,(e.naturalWidth-r)*.5,(e.naturalHeight-i)*.43,r,i,t.x,t.y,t.width,t.height);let o=document.documentElement.dataset.theme===`light`,s=a.createLinearGradient(t.x,t.y,t.right,t.y);s.addColorStop(0,o?`#f3eff8`:`#0b1422`),s.addColorStop(.75,`transparent`),a.fillStyle=s,a.fillRect(t.x,t.y,t.width,t.height)}if(e instanceof HTMLDetailsElement&&!e.open){let t=e.querySelector(`summary`);t&&l(t)}else for(let t of e.childNodes)l(t)}}let[u,d,f]=e();return l(d),l(f),l(u),i}var n=`#version 300 es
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
`,r=`#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`,i=`#version 300 es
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
`,a=`#version 300 es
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
}`,o=`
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
`,s=`#version 300 es
`+o+`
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
}`,c=`#version 300 es
`+o+`
in vec4 color;centroid in vec2 vq;out vec4 O;
void main(){O=vec4(color.rgb*(1.-abs(vq.y))*color.a,1.);}
`,l=`#version 300 es
`+o+`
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
}`,u=`#version 300 es
`+o+`
in vec4 color;centroid in vec2 vq;out vec4 O;
void main(){
 vec2 p=(gl_FragCoord.xy-.5*res)/res.y;
 if(opening(p)<.003)discard;
 float glint=pow(min(abs(vq.y),1.),4.);
 O=vec4(color.rgb*(.55+vq.x)+vec3(.27,.027,.038)*glint,color.a);
}`,d=`#version 300 es
`+o+`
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
`,f=`#version 300 es
`+o+`
in vec3 tint;out vec4 O;
void main(){if(opening((gl_FragCoord.xy-.5*res)/res.y)<.001)discard;O=vec4(tint,1.);}
`;async function p(e,t){let o=e.drawingBufferWidth,p=e.drawingBufferHeight,m=document.documentElement.dataset.theme===`light`,h=Math.PI,g=987831;function _(){return(g=Math.imul(1664525,g)+0x3c6ef35f>>>0)/4294967296}let v=[];function y(t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);if(!t)throw Error(`无法创建演出着色器`);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t),e.deleteShader(t)}e.linkProgram(r);let i={p:r,loc:{}};return v.push(i),i}function b(t=e.LINEAR,n=e.CLAMP_TO_EDGE){let r=e.createTexture(),i=e.TEXTURE_2D;return e.bindTexture(i,r),e.texParameteri(i,e.TEXTURE_MIN_FILTER,t),e.texParameteri(i,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(i,e.TEXTURE_WRAP_S,n),e.texParameteri(i,e.TEXTURE_WRAP_T,n),r}function x(t,n){let r=b(),i=e.createFramebuffer(),a=e.getExtension(`EXT_color_buffer_float`);if(e.texImage2D(e.TEXTURE_2D,0,a?e.RGBA16F:e.RGBA8,t,n,0,e.RGBA,a?e.HALF_FLOAT:e.UNSIGNED_BYTE,null),e.bindFramebuffer(e.FRAMEBUFFER,i),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,r,0),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw Error(`颜色缓冲不可用`);return{t:r,fb:i,w:t,h:n}}function S(t,n,r,i={}){e.bindFramebuffer(e.FRAMEBUFFER,n===P&&N?N:n?.fb||null),e.viewport(0,0,n?.w||o,n?.h||p),e.useProgram(t.p),t.loc.res&&e.uniform2f(t.loc.res,o,p),t.loc.t&&e.uniform1f(t.loc.t,r),t.loc.light&&e.uniform1f(t.loc.light,+!!m);let a=0;for(let[n,r]of Object.entries(i))e.activeTexture(e.TEXTURE0+a),e.bindTexture(e.TEXTURE_2D,r),e.uniform1i(t.loc[n],a++)}let C=e.getExtension(`KHR_parallel_shader_compile`),w=y(r,n),T=y(r,i),E=y(r,a),D=y(s,c),O=y(l,u),k=y(d,f);e.flush();let A=function(){let t=1536,n=new Float32Array(t*640),r=3*h/639;for(let e=0;e<t;e++){let i=3*e/1535-1,a=2.598076211*(1+Math.sign(i)*i*i*i),o=0,s=1/Math.max(1e-5,a);for(let i=0;i<640&&(n[i*t+e]=o,s+=.5*r*(1.5*o*o-o),!((o+=r*s)<0));i++){if(o>=1){for(let r=i+1;r<640;r++)n[r*t+e]=1;break}s+=.5*r*(1.5*o*o-o)}}let i=b();return e.texImage2D(e.TEXTURE_2D,0,e.R16F,t,640,0,e.RED,e.FLOAT,n),i}(),j=function(){let t=new Uint8Array(1048576);for(let e=0;e<t.length;e++)t[e]=_()*256;let n=b(e.LINEAR_MIPMAP_LINEAR,e.REPEAT);return e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,512,512,0,e.RGBA,e.UNSIGNED_BYTE,t),e.generateMipmap(e.TEXTURE_2D),n}(),M=b(e.LINEAR_MIPMAP_LINEAR,e.MIRRORED_REPEAT);if(C)for(;v.some(({p:t})=>!e.getProgramParameter(t,C.COMPLETION_STATUS_KHR));){if(e.isContextLost())throw Error(`图形上下文已中断`);t.throwIfAborted(),await new Promise(requestAnimationFrame)}t.throwIfAborted(),v.forEach(function({p:t,loc:n}){if(!e.getProgramParameter(t,e.LINK_STATUS)){let n=e.getAttachedShaders(t)?.map(t=>e.getShaderInfoLog(t)).join(` `);throw console.error(e.getProgramInfoLog(t),n),Error(`演出着色器编译失败`)}for(let r=0;r<e.getProgramParameter(t,e.ACTIVE_UNIFORMS);r++){let i=e.getActiveUniform(t,r).name;n[i]=e.getUniformLocation(t,i)}});let N=function(){if(Math.min(o,p)<620||o<p||matchMedia(`(pointer:coarse)`).matches||!e.getExtension(`EXT_color_buffer_float`))return;let t=e.getInternalformatParameter(e.RENDERBUFFER,e.RGBA16F,e.SAMPLES),n=[4,2].find(e=>t.includes(e));if(!n)return;let r=e.createFramebuffer(),i=e.createRenderbuffer();if(e.bindRenderbuffer(e.RENDERBUFFER,i),e.renderbufferStorageMultisample(e.RENDERBUFFER,n,e.RGBA16F,o,p),e.bindFramebuffer(e.FRAMEBUFFER,r),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,i),e.checkFramebufferStatus(e.FRAMEBUFFER)===e.FRAMEBUFFER_COMPLETE)return r;e.deleteFramebuffer(r),e.deleteRenderbuffer(i),e.bindFramebuffer(e.FRAMEBUFFER,null)}(),P=x(o,p),F=x(Math.ceil(o/4),Math.ceil(p/4)),I=x(F.w,F.h),L=e.createVertexArray(),R=e.createBuffer(),z=function(e){let t=Math.PI,n=t*2,r=96358;function i(){return(r=Math.imul(1664525,r)+0x3c6ef35f>>>0)/4294967296}let a=[],o=Math.min(1,e*1.16);function s(e,r,o,s,c){let l=(e,t=1)=>[c*e,c*e*t*.025+.002,c*e*t*.057+.009];function u(e,t){for(let n=0;n<=e;n++){let r=n/e,[i,o,c,l]=t(r),u=t(r+.002),d=Math.atan2(u[1]-o,u[0]-i),f=-Math.sin(d)*c,p=Math.cos(d)*c,m=(o+.55)*s;n===0&&a.length&&a.push(...a.slice(-7),i+f,o+p,s,m,...l),a.push(i+f,o+p,s,m,...l,i-f,o-p,s,m,...l)}}function d(e,t,n,r,i){let a=1-i;return e*a*a*a+3*t*a*a*i+3*n*a*i*i+r*i*i*i}let f=(i()-.5)*.145;u(12,t=>[e+(1-t)*f+Math.sin(t*3.14)*.021,-.57+(r+.57)*t,o*(.042-.016*t),l(.024+t*.08)]);for(let t=0;t<4;t++){let t=e+(i()-.5)*.19,n=(i()-.5)*.22,a=r-.11-i()*.11;u(7,e=>[t+e*e*n,-.56+e*(a+.56),o*.079*(1-e),l(.017+e*.05)])}for(let a=0;a<6;a++){let s=a/5*t+.28*Math.sin(5*e+a),c=e+Math.cos(s)*o*.48,f=r+o*(.07+Math.sin(s)*.3)+a%2*o*.1;u(6,t=>[e+(c-e)*t,r+(f-r)*t,o*.021,l(.42)]);for(let e=0;e<6;e++){let r=.53+i()*.36,a=n*e/6+s*.45,p=Math.cos(a)*r*o,m=Math.sin(a)*o*.28,h=.26+.7*i();u(16,e=>{let n=d(0,.71,1.21,.84,e),r=.027*Math.sin(16*e+a);return[c+n*p+e*o*r,f+m*n+o*(d(0,.63,-.22,-.21,e)+.096*Math.sin(e*t*2.28)),o*(.009+.046*Math.max(0,Math.sin(t*e))**.66)*(.71+.31*Math.cos(18*e)),l(h*(1.09-e*.46+.18*Math.sin(e*10)))]});let g=o*(.8+i()*.34)*Math.cos(a),_=o*(.64+.71*i()),v=e=>[c+g*Math.sin(1.9*e),f+_*(e*.81+.4*e*e)+m*.5*e];u(13,e=>[...v(e),Math.max(54e-5,o*.007),l(.66+e*.55,2)]);let[y,b]=v(1);u(3,e=>[y+o*.056*e,b+o*.015*e,o*.016,l(1.13,5)])}}}for(let t of[-1,1])for(let n=0;n<15;n++){let n=.16+.37*i(),r=.011+i()*.017;s(t*e*n,-.486+n*.29+i()*.098,r*o,.64,.22+i()*.4)}for(let[t,n,r,i]of[[-.47,-.088,.098,.52],[-.414,-.24,.082,.82],[-.343,-.134,.083,.98],[-.295,-.285,.048,.69],[.457,-.173,.093,1],[.392,-.24,.055,.56],[.314,-.328,.044,.64]])s(e*t,n-(1-o)*.17,r*o,1.35,i);return new Float32Array(a)}(o/p);e.bindVertexArray(L),e.bindBuffer(e.ARRAY_BUFFER,R),e.bufferData(e.ARRAY_BUFFER,z,e.STATIC_DRAW),e.vertexAttribPointer(0,4,e.FLOAT,!1,28,0),e.enableVertexAttribArray(0),e.vertexAttribPointer(1,3,e.FLOAT,!1,28,16),e.enableVertexAttribArray(1),e.bindVertexArray(null);let B=z.length/7;return{putSource:function(t){e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,M),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,t),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.generateMipmap(e.TEXTURE_2D)},paint:function(t){e.bindVertexArray(null),e.disable(e.BLEND),S(w,P,t,{webpage:M,noiseTex:j,pathTex:A}),e.drawArrays(e.TRIANGLES,0,3),function(t){t<.55||t>6.29||(t>3.34&&(e.bindVertexArray(L),S(k,P,t),e.drawArrays(e.TRIANGLE_STRIP,0,B),e.bindVertexArray(null),e.enable(e.BLEND),e.blendFunc(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA),S(O,P,t),e.drawArraysInstanced(e.TRIANGLES,0,54,320)),t<4.42&&(e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE),S(D,P,t),e.uniform1i(D.loc.kind,t<3.03?0:1),t<3.03?e.drawArraysInstanced(e.TRIANGLES,0,36,1670):e.drawArraysInstanced(e.TRIANGLES,0,6,976)),e.disable(e.BLEND))}(t),e.bindVertexArray(null),e.disable(e.BLEND),N&&(e.bindFramebuffer(e.READ_FRAMEBUFFER,N),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,P.fb),e.blitFramebuffer(0,0,o,p,0,0,o,p,e.COLOR_BUFFER_BIT,e.NEAREST)),S(T,F,t,{im:P.t}),e.uniform1f(T.loc.pre,1),e.uniform2f(T.loc.stepUV,1.21/F.w,0),e.drawArrays(e.TRIANGLES,0,3),S(T,I,t,{im:F.t}),e.uniform1f(T.loc.pre,0),e.uniform2f(T.loc.stepUV,0,1/F.h),e.drawArrays(e.TRIANGLES,0,3),S(E,null,t,{scene:P.t,soft:I.t,webpage:M}),e.drawArrays(e.TRIANGLES,0,3)}}}var m=6.3,h=document.querySelector(`#void-cut`),g=h.querySelector(`.scene`),_=document.querySelector(`#play-cut`),v=h.querySelector(`[data-sound]`),y=h.querySelector(`audio`),b=matchMedia(`(prefers-reduced-motion: reduce)`),x,S=0,C=0,w,T=!1,E;async function D(){let e=await fetch(y.src);if(!e.ok)throw Error(`演出音效加载失败`);y.src=URL.createObjectURL(await e.blob())}async function O(e){if(v.classList.toggle(`enabled`,e),v.ariaLabel=v.title=e?`关闭音效`:`开启音效`,!e){y.pause();return}if(!S)return;let t=w.signal;try{if(location.protocol!==`file:`&&await(E??=D().catch(e=>{throw E=void 0,e})),t.aborted||!v.classList.contains(`enabled`)||(y.currentTime=(performance.now()-S)/1e3,await y.play(),t.aborted||y.paused))return;let e=(performance.now()-S)/1e3;Math.abs(y.currentTime-e)>.06&&e<m&&(y.currentTime=e)}catch{t.aborted||O(!1)}}function k(){w&&(cancelAnimationFrame(C),S=0,y.pause(),w.abort(),w=void 0,g.replaceChildren(),g.classList.remove(`fallback`),h.open&&h.close())}async function A(e){let n=document.createElement(`canvas`),r=document.documentElement.clientWidth,i=innerHeight,a=matchMedia(`(pointer:coarse)`).matches?8e5:21e5,o=Math.min(devicePixelRatio,1920/r,2160/i,Math.sqrt(a/(r*i)));n.width=Math.round(r*o),n.height=Math.round(i*o);let s=n.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,stencil:!1});if(!s)return;let c=s.getExtension(`WEBGL_lose_context`);e.addEventListener(`abort`,()=>c?.loseContext(),{once:!0}),n.addEventListener(`webglcontextlost`,k,{signal:e});let l=await p(s,e),u=await t(n.width,n.height,e);return e.throwIfAborted(),l.putSource(u),g.append(n),l.paint(0),l.paint}async function j(e){if(w||document.querySelector(`dialog[open]`))return;T=!0,w=new AbortController;let{signal:t}=w;h.showModal(),h.focus({preventScroll:!0}),_.querySelector(`span`).textContent=`重播演出`,O(x??!e);let n;try{n=await A(t)}catch(e){if(t.aborted)return;console.warn(`黄泉演出切换至简化模式`,e)}if(t.aborted)return;n||(g.replaceChildren(),g.classList.add(`fallback`)),S=performance.now(),O(v.classList.contains(`enabled`));let r=-1,i=S;function a(){if(t.aborted||!h.open)return;let e=performance.now();if(n&&!y.paused&&!y.seeking&&y.readyState>=3){let t=e-S-y.currentTime*1e3,n=(e-i)*.25;Math.abs(t)<250&&(S+=Math.max(-n,Math.min(n,t)))}i=e;let o=(e-S)/1e3;if(o>=m){k();return}let s=Math.round(o*60);n&&s!==r&&(n(o),r=s),C=requestAnimationFrame(a)}C=requestAnimationFrame(a)}function M(){document.hidden?document.addEventListener(`visibilitychange`,M,{once:!0}):!T&&!b.matches&&j(!0)}v.onclick=()=>{x=!v.classList.contains(`enabled`),O(x)},h.addEventListener(`close`,()=>{h.open||k()}),window.addEventListener(`pagehide`,k),window.addEventListener(`hashchange`,k),document.addEventListener(`visibilitychange`,()=>{document.hidden&&k()}),b.addEventListener(`change`,()=>{b.matches&&k()}),_.hidden=!1,_.onclick=()=>j(!1),document.readyState===`complete`?M():window.addEventListener(`load`,M,{once:!0});