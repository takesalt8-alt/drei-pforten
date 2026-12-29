"""Mix: narration + self-made sound effects + self-made music bed. Everything synthesised here, no foreign recordings."""
import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
R=48000;info=json.load(open('info/info.json'));N=int(info['dur']*R);rng=np.random.default_rng(7)
T=lambda d:np.arange(int(d*R))/R
nz=lambda d:rng.standard_normal(int(d*R))
def bp(x,lo,hi):return sosfilt(butter(2,[lo,hi],'band',fs=R,output='sos'),x)
def lp(x,f):return sosfilt(butter(2,f,'low',fs=R,output='sos'),x)
def sweep(f0,f1,d,p=1):t=T(d);f=f0+(f1-f0)*(t/d)**p;return np.sin(2*np.pi*np.cumsum(f)/R)
def dec(d,k):return np.exp(-T(d)*k)
def bell(f,d,k=3,h=((1,1),(2.76,.5),(5.4,.25))):t=T(d);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k*r**.6) for r,a in h)
def pad(d,n):x=np.zeros(int(d*R));m=min(len(n),len(x));x[:m]=n[:m];return x
def seq(*p):
    L=max(int(s*R)+len(x) for s,x in p);o=np.zeros(L)
    for s,x in p:i=int(s*R);o[i:i+len(x)]+=x
    return o
def F(n):
    if n=='whoosh':t=T(.35);return bp(nz(.35),500,3500)*np.sin(np.pi*t/.35)**2*.5
    if n=='sadtrom':return seq(*[(i*.16,np.sign(np.sin(2*np.pi*f*T(.2 if i<2 else .3)))*np.hanning(int((.2 if i<2 else .3)*R))*.16) for i,f in enumerate([233,220,196])])
    if n=='tick':return bell(1500,.12,40)*.35
    if n=='fall':return sweep(1500,350,.4)*np.linspace(.2,1,int(.4*R))*.22
    if n=='bonk':return sweep(260,70,.3,.4)*dec(.3,14)*1.0+bp(nz(.3),300,2500)*dec(.3,40)*.7
    if n=='pop':return sweep(420,1500,.09)*np.hanning(int(.09*R))*.7
    if n=='splash':return (bp(nz(.8),700,6500)*dec(.8,6)*.55+pad(.8,sweep(300,90,.2)*dec(.2,12)*.6))
    if n=='inhale':t=T(.55);return bp(nz(.55),900,3200)*(t/.55)**2*.35
    if n=='sneeze':t=T(.5);b=np.sign(np.sin(2*np.pi*np.cumsum(330-250*t)/R));return bp(b+1.2*nz(.5),350,3800)*np.exp(-t*7)*.8
    if n=='fire':t=T(.6);return lp(nz(.6),1300)*np.minimum(1,t*30)*np.exp(-t*4)*1.6
    if n=='honk':return seq((0,(np.sign(np.sin(2*np.pi*415*T(.13)))+np.sign(np.sin(2*np.pi*523*T(.13))))*.13),(.18,(np.sign(np.sin(2*np.pi*415*T(.22)))+np.sign(np.sin(2*np.pi*523*T(.22))))*.13))
    if n=='honk2':return lp((np.sign(np.sin(2*np.pi*220*T(.7)))+np.sign(np.sin(2*np.pi*277*T(.7)))),2500)*np.minimum(1,(.7-T(.7))*12)*.2
    if n=='car':t=T(1);return lp(nz(1),700)*np.sin(np.pi*t)**2*.8
    if n=='baby':t=T(.45);return np.sin(2*np.pi*np.cumsum(620+130*np.sin(2*np.pi*5*t))/R)*np.hanning(len(t))*.25
    if n=='squeak':return sweep(700,1200,.09)*np.hanning(int(.09*R))*.4
    if n=='step':return seq(*[(i*.17,lp(nz(.07),900)*dec(.07,50)*1.4) for i in range(4)])
    if n=='steps':return seq(*[(i*.15,lp(nz(.1),1400)*dec(.1,38)*1.6) for i in range(8)])
    if n=='ding':return bell(1318,.9,5)*.4
    if n=='tada':return seq(*[(i*.08,bell(f,.7,5)*.28) for i,f in enumerate([523,659,784,1047])])
    if n=='bubbles':return seq(*[(i*.07,sweep(300+rng.random()*300,900+rng.random()*500,.06)*np.hanning(int(.06*R))*.3) for i in range(9)])
    if n=='sparkle':return seq(*[(i*.06,bell(f,.5,8)*.2) for i,f in enumerate([1568,2093,2637,3136,2637,3136])])
    if n=='crash':return bp(nz(.35),900,7000)*dec(.35,16)*.8+pad(.35,sweep(250,80,.12)*.6)
    if n=='whistle':return seq(*[(i*.17,sweep(f,f*1.03,.15)*np.hanning(int(.15*R))*.16) for i,f in enumerate([1047,1319,1568,1319,1760,1568])])
    if n=='creak':t=T(.7);return np.sin(2*np.pi*np.cumsum(210+60*np.sin(2*np.pi*3*t)+25*np.sin(2*np.pi*31*t))/R)*np.sin(np.pi*t/.7)*.2
    if n=='pianocrash':return sum(bell(f,2.0,2.2,((1,1),(2,.5),(3,.3)))*.16 for f in[65,69,98,139,155,208,220,311,330])+pad(2,bp(nz(.4),200,4000)*dec(.4,11)*1.1)
    if n=='wake':return seq(*[(i*.09,bell(f,.8,5)*.2) for i,f in enumerate([784,988,1175])])
    if n=='shark':return seq(*[(i*.2,np.tanh(3*np.sin(2*np.pi*f*T(.17)))*np.hanning(int(.17*R))*.45) for i,f in enumerate([82,87,82,87,82])])
    if n=='chomp':return bp(nz(.16),400,5000)*dec(.16,28)*1.3+sweep(180,60,.16)*.8
    if n=='camera':return seq((0,bp(nz(.03),2000,9000)*.5),(.05,bp(nz(.04),1500,8000)*.4))
    if n=='cloth':t=T(.3);return bp(nz(.3),500,2600)*np.sin(np.pi*t/.3)*.35
    if n=='thunder':t=T(2.4);return lp(nz(2.4),240)*np.minimum(1,t*40)*np.exp(-t*1.7)*3.2+pad(2.4,bp(nz(.25),300,4000)*dec(.25,14)*.7)
    if n=='bell':return bell(196,2.4,1.5,((.5,.6),(1,1),(1.2,.6),(2,.5),(2.7,.35)))*.32
    if n=='bellhit':return bell(130,3,1.1,((.5,.8),(1,1),(1.2,.7),(2,.6),(2.7,.4),(5.4,.2)))*.5+pad(3,lp(nz(.6),300)*dec(.6,7)*3)
    if n=='snap':return bp(nz(.2),800,9000)*dec(.2,30)*1.4+pad(.2,sweep(500,120,.1)*.6)
    if n=='wind':t=T(1.2);return bp(nz(1.2),300,1500)*np.sin(np.pi*t/1.2)**1.5*(1+.4*np.sin(2*np.pi*4*t))*.8
    if n=='heartbeat':b=sweep(75,45,.16)*np.hanning(int(.16*R));return seq((0,b*1.2),(.22,b*.8))
    if n=='boom':return sweep(90,32,1.1,.5)*dec(1.1,3.4)*1.1
    if n=='riser':t=T(1.3);return (bp(nz(1.3),400,5000)*.35+sweep(110,520,1.3,2)*.2)*(t/1.3)**2
    if n=='push':return bp(nz(.2),250,3000)*dec(.2,22)*1.1+sweep(200,80,.2)*.5
    if n=='sadpad':t=T(3.6);return sum(np.sin(2*np.pi*f*t+i) for i,f in enumerate([220,261.6,329.6,440.6]))*np.sin(np.pi*t/3.6)**.8*.075
    if n=='choir':t=T(3.2);return sum(np.sin(2*np.pi*f*t+.02*np.sin(2*np.pi*5*t+i)*20)+.4*np.sin(4*np.pi*f*t) for i,f in enumerate([261.6,329.6,392,523.3,659.3]))*np.sin(np.pi*t/3.2)*.07
    if n.startswith('gift'):f=[523,587,659,784,880,1047][int(n[4])];return seq((0,bell(f,.9,4)*.35),(.06,bell(f*1.5,.8,5)*.22))
    raise KeyError(n)
fx=np.zeros(N+4*R);bank={}
for n,t,g in info['sfx']:
    g*={'sneeze':.5,'boom':.45,'pop':.8}.get(n,1); t+={'boom':.3}.get(n,0)
    if n not in bank:bank[n]=F(n)
    x=bank[n];i=max(0,int(t*R));fx[i:i+len(x)]+=x[:len(fx)-i]*g*.42
ir=rng.standard_normal(int(.7*R))*np.exp(-T(.7)*8);ir/=np.sqrt((ir**2).sum());fx=fx+.16*fftconvolve(fx,ir)[:len(fx)]
# ---- music: sections follow the story
V=json.load(open('voice.json'))['sents'];s=lambda n:V[n-1]['s'];end=info['dur']
mu=np.zeros(N+4*R);midi=lambda m:440*2**((m-69)/12)
def note(t,m,d,kind,g):
    f=midi(m)
    if kind=='pluck':x=bell(f,min(d*3,1.4),6,((1,1),(2,.35),(3,.18)))
    elif kind=='bass':tt=T(d);x=np.tanh(1.5*np.sin(2*np.pi*f*tt))*np.exp(-tt*4)
    else:tt=T(d);x=(np.sin(2*np.pi*f*tt)+.35*np.sin(4*np.pi*f*tt+.3)+.2*np.sin(2*np.pi*f*1.004*tt))*np.minimum(1,np.minimum(tt*3,(d-tt)*3))
    i=int(t*R);e=min(len(mu),i+len(x));mu[i:e]+=x[:e-i]*g
def play(a,b,chords,bpm,mel,hat=1,g=1):
    q=60/bpm;t=a;k=0
    while t<b-.05:
        c=chords[(k//8)%len(chords)];st=k%8
        if st in(0,3,6):note(t,c[0]-12,q*.5,'bass',.30*g)
        note(t,c[mel[st]%len(c)]+12*(mel[st]//len(c)),q*.5,'pluck',.17*g)
        if hat and st%2:i=int(t*R);h=bp(nz(.05),6000,14000)*dec(.05,70)*.10*g;mu[i:i+len(h)]+=h
        if hat and st in(0,4):i=int(t*R);h=sweep(140,45,.14,.5)*dec(.14,14)*.38*g;mu[i:i+len(h)]+=h
        t+=q/2;k+=1
def pads(a,b,chords,d,g):
    t=a;k=0
    while t<b:
        for m in chords[k%len(chords)]:note(t,m,min(d*1.15,max(.4,b-t+.3)),'pad',g)
        t+=d;k+=1
C,G,Am,Fm,Em=[60,64,67],[59,62,67],[57,60,64],[57,60,65],[59,64,67]
play(0,s(15)-.05,[C,Am,Fm,G],132,[0,1,2,1,3,2,1,2])
play(s(15)+1.0,s(21)-.4,[Am,Fm,C,G],112,[0,2,1,2,3,2,1,2],1,.8)
Dm,Bb=[50,57,62,65],[46,53,58,62]
pads(s(21)-.3,s(24),[Dm,Bb,[45,52,57,61]],1.6,.055)
t=s(21)-.3
while t<s(24)-.1:
    i=int(t*R);h=sweep(110,40,.2,.5)*dec(.2,9)*.6;mu[i:i+len(h)]+=h;t+=.45
pads(s(26)-.1,s(28)-.1,[[53,60,65,69],[55,62,67,71]],1.35,.06)
for i,m in enumerate([77,76,72,74,79,76]):note(s(27)+i*.2,m,.5,'pluck',.16)
t=s(28)-.05
while t<V[27]['e']:
    note(t,38,.12,'bass',.4);t+=.13
pads(s(30)-.2,s(31),[[45,52,57,60],[41,48,57,60]],1.1,.06)
for i,m in enumerate([69,72,71,69,64]):note(s(30)+i*.45,m-0,.8,'pluck',.13)
pads(s(31),s(33)-.4,[[53,57,60,65],[55,59,62,67],[57,60,64,69],[53,57,60,69]],1.45,.06)
i=0;t=s(31)
while t<s(33)-.45:
    note(t,[65,69,72,69,67,71,74,71,69,72,76,72,69,72,77,72][i%16],.3,'pluck',.10+.10*(t-s(31))/(s(33)-s(31)));t+=.1813;i+=1
pads(s(33)-.2,s(34)-.1,[[48,60,64,67,72],[53,60,65,69,72]],1.35,.05)
play(s(34)-.08,end-.9,[C,G,Am,Fm],132,[0,1,2,3,4,3,2,1],1,1.05)
for m in(48,60,64,67,72,76):note(end-.9,m,.9,'pluck',.2)
mu=lp(mu,9000)[:N];fx=fx[:N]
v,sr=sf.read('../voice/J/raw.wav');v=np.interp(np.arange(0,len(v)/sr,1/R),np.arange(len(v))/sr,v);v=np.pad(v,(0,max(0,N-len(v))))[:N]
v=v+.35*bp(v,2500,7000)                                                      # a little presence
env=lp(np.abs(v),6);env=np.clip(env/np.percentile(env,90),0,1)
rms=lambda x:np.sqrt((x**2).mean())
sp=rms(v[env>.3]);mu*=sp*10**(-13/20)/rms(mu[np.abs(mu)>1e-4]);mu*=1.45-.6*env;fx*=(1-.25*env)
fade=np.ones(N);fade[-int(.25*R):]=np.linspace(1,0,int(.25*R))
x=(v+mu+fx)*fade;x=np.tanh(x/np.abs(x).max()*1.6)
sf.write('mix.wav',(x*.8).astype(np.float32),R);print('voice rms %.3f music %.3f fx peak %.2f'%(sp,rms(mu),np.abs(fx).max()))
