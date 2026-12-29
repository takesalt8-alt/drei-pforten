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
    if n=='stomp':return sweep(110,38,.28,.5)*dec(.28,11)*1.5+bp(nz(.28),900,5000)*dec(.28,16)*.45
    if n=='spook':t=T(2.2);return sum(np.sin(2*np.pi*f*t+.6*np.sin(2*np.pi*5.5*t)) for f in[329.6,349.2,493.9])*np.sin(np.pi*t/2.2)*.07
    if n=='knock':return sweep(210,120,.12)*dec(.12,35)*1.7+lp(nz(.12),900)*dec(.12,45)*1.6
    if n=='tinyknock':return sweep(820,640,.06)*dec(.06,60)*.8
    if n=='blow':t=T(1.0);return bp(nz(1.0),500,4500)*np.sin(np.pi*t)**.7*.55
    if n=='freeze':return seq(*[(i*.035,bell(f,.6,7)*.2) for i,f in enumerate([2093,2637,3136,2349,3520,4186,2794])])+pad(.81,bp(nz(.3),3000,12000)*dec(.3,14)*.6)
    if n=='throw':t=T(.24);return bp(nz(.24),600,4200)*np.sin(np.pi*t/.24)**2*.55
    if n=='splat':return bp(nz(.22),350,4500)*dec(.22,20)*1.1+sweep(190,70,.22)*dec(.22,20)*.7
    if n=='suck':t=T(.5);return bp(nz(.5),400,3500)*(t/.5)**2*.6+sweep(180,900,.5,2)*(t/.5)*.2
    if n=='gulp':return seq((0,sweep(380,110,.16,.6)*np.hanning(int(.16*R))*1.4),(.13,sweep(160,300,.1)*np.hanning(int(.1*R))*.9))
    if n=='glass':return seq((0,bell(2600,.4,10)*.3),(.09,bell(3100,.4,12)*.2))
    if n=='pat':return lp(nz(.1),700)*dec(.1,40)*1.6
    if n=='scoop':t=T(.35);return bp(nz(.35),1200,7000)*np.sin(np.pi*t/.35)*(1+.6*np.sign(np.sin(2*np.pi*28*t)))*.3
    if n.startswith('grow'):k=int(n[4]);return sweep(190+60*k,420+130*k,.3)*np.hanning(int(.3*R))*.6
    if n=='shrink':return sweep(900,240,.45)*np.hanning(int(.45*R))*.4
    if n=='hero':return seq(*[(d,np.tanh(2*np.sin(2*np.pi*f*T(l)))*np.minimum(1,(l-T(l))*9)*.17) for d,f,l in[(0,392,.16),(.17,523,.16),(.34,659,.45)]])
    if n=='ticktock':return seq((0,bell(1900,.08,50)*.5),(.13,bell(1400,.08,50)*.5))
    if n=='burp':t=T(.5);return lp(np.sign(np.sin(2*np.pi*np.cumsum(82+16*np.sin(2*np.pi*13*t)-24*t)/R))*(1+.5*rng.standard_normal(len(t))),700)*np.hanning(len(t))*.6
    if n=='plop':return sweep(300,90,.14,.5)*np.hanning(int(.14*R))*.9
    if n=='rage':t=T(1.1);return bp(np.tanh(4*np.sin(2*np.pi*np.cumsum(95+35*np.sin(2*np.pi*3*t))/R))+.6*nz(1.1),120,1500)*np.sin(np.pi*t/1.1)*.3
    if n=='bigpop':return pad(.7,sweep(700,50,.35,.35)*dec(.35,9)*1.6)+bp(nz(.7),200,7000)*dec(.7,8)*1.5+pad(.7,sweep(80,34,.6,.5)*dec(.6,5)*1.4)
    if n=='warm':return seq(*[(i*.1,bell(f,1.2,3)*.22) for i,f in enumerate([523,659,784,1047])])
    if n=='fridge':return seq((0,lp(nz(.12),600)*dec(.12,30)*1.6),(.1,bp(nz(.8),1500,7000)*np.hanning(int(.8*R))*.14))
    if n=='tinylaugh':return seq(*[(i*.11,sweep(900-i*45,760-i*45,.08)*np.hanning(int(.08*R))*.4) for i in range(6)])
    raise KeyError(n)
fx=np.zeros(N+4*R);bank={}
for n,t,g in info['sfx']:
    g*={'suck':.4,'riser':.5,'squeak':.6,'throw':.7,'boom':.5,'pop':.7,'splat':.75,'stomp':.8,'freeze':.7,'knock':.8,'bigpop':.9,'gulp':.9}.get(n,1); t+={'boom':.3}.get(n,0)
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
Dm=[62,65,69];Bb=[58,62,65];Gm=[58,62,67];A=[57,61,64];F_=[60,65,69];C_=[60,64,67]
def sleigh(a,b,bpm,g=.07):
    q=30/bpm;t=a;k=0
    while t<b:
        h=bp(nz(.09),7000,15000)*dec(.09,35)*g*(1 if k%2==0 else .55);i=int(t*R);mu[i:i+len(h)]+=h;t+=q;k+=1
play(0,s(5)-.1,[Dm,Bb,Gm,A],118,[0,2,1,2,3,2,1,2],1,.85);sleigh(0,s(12)-.2,118)
play(s(5)-.1,s(12)-.15,[Dm,Dm,Bb,A],126,[0,1,2,3,2,1,2,1],1,.95)
play(s(12)-.12,s(14)-.15,[F_,C_,Bb,C_],138,[0,1,2,3,4,3,2,3],1,1.05)
pads(s(14)-.1,s(17)-.2,[[50,57,62,65],[46,53,58,62]],1.7,.05)
t=s(17)-.2
while t<s(18)-.1:
    i=int(t*R);h=sweep(100,40,.2,.5)*dec(.2,9)*.5;mu[i:i+len(h)]+=h;t+=.48
play(s(18)-.06,s(20)-.15,[Dm,Bb],104,[0,0,2,0,3,0,2,0],1,.9)
pads(s(20)-.12,s(22)-.1,[[50,57,62,69],[53,60,65,69]],1.2,.055)
play(s(22)-.06,s(24)-.1,[F_,Bb,C_,A],124,[0,2,1,2,3,2,1,2],1,.9)
play(s(24)-.08,s(27)-.2,[Dm,F_,C_,Bb],140,[0,3,2,3,4,3,2,1],1,1.2);sleigh(s(24),s(27)-.2,140,.12)
play(s(28)+.1,s(30)-.25,[F_,C_,Bb,C_],140,[0,1,2,3,4,3,2,3],1,1.05);sleigh(s(28),s(30)-.25,140,.1)
play(s(30)-.2,s(32)-.1,[F_,Dm,Bb,C_],118,[0,2,1,2,3,2,1,2],1,.8)
play(s(32)-.05,s(34)-.25,[Dm,A],96,[0,2,1,2,3,2,1,2],0,.8)
play(s(34)-.2,end-.75,[F_,C_],140,[0,1,2,3,4,3,2,3],1,1.0)
for m in(53,60,65,69,72,77):note(end-.75,m,.8,'pluck',.2)
mu=lp(mu,9000)[:N];fx=fx[:N]
v,sr=sf.read('../voice/S/raw.wav');v=np.interp(np.arange(0,len(v)/sr,1/R),np.arange(len(v))/sr,v);v=np.pad(v,(0,max(0,N-len(v))))[:N]
v=v+.35*bp(v,2500,7000)                                                      # a little presence
env=lp(np.abs(v),6);env=np.clip(env/np.percentile(env,90),0,1)
rms=lambda x:np.sqrt((x**2).mean())
sp=rms(v[env>.3]);mu*=sp*10**(-13/20)/rms(mu[np.abs(mu)>1e-4]);mu*=1.45-.6*env;fx*=(1-.25*env)
fade=np.ones(N);fade[-int(.25*R):]=np.linspace(1,0,int(.25*R))
x=(v+mu+fx)*fade;x=np.tanh(x/np.abs(x).max()*1.6)
sf.write('mix.wav',(x*.8).astype(np.float32),R);print('voice rms %.3f music %.3f fx peak %.2f'%(sp,rms(mu),np.abs(fx).max()))
