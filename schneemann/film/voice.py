"""Boy narrator plus own voices for Mia and the baker. Slower synthesis + resampling = younger voice without artefacts."""
import json,re,glob,difflib,sys,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
import sherpa_onnx
S='/tmp/claude-0/s/577832197310/scratchpad'
k=Kokoro(S+'/models/kokoro-v1.0.onnx',S+'/models/voices-v1.0.bin'); d=glob.glob(S+'/models/asr/*')[0]
asr=sherpa_onnx.OfflineRecognizer.from_transducer(encoder=d+'/encoder.int8.onnx',decoder=d+'/decoder.int8.onnx',joiner=d+'/joiner.int8.onnx',tokens=d+'/tokens.txt',model_type='nemo_transducer',num_threads=4)
V={'J':('am_puck',.90,1.23),'S':('am_onyx',1.0,.84),'T':('am_puck',.80,1.72),'G':('bm_george',1.0,.98)}
SEG={2:[('S','Do you want to play a snowball battle?')],16:[('S','Do you want to play?')],25:[('S','Throw something!'),('J','he screamed, and he threw, and threw, and threw.')],29:[('G','What took you so long?'),('J','said Grandpa.')],33:[('T','Do you want to play?')]}
GAP={2:.35,3:.4,5:.35,7:.35,8:.25,12:.4,15:.5,16:.4,17:.45,19:.35,20:.35,21:.3,23:.35,24:.2,25:.3,27:.35,28:.35,30:.45,33:.4,34:.45}
lines=[l.strip() for l in open(S+'/snow/script.txt') if l.strip()]
norm=lambda w: re.sub(r"[^a-z0-9']",'',w.lower()); sr=24000; T=0; out=[]; words=[]; sents=[]; bad=[]
def say(v,txt):
    n,sp,f=V[v]; a,_=k.create(txt,voice=n,speed=sp,lang='en-us'); a=np.asarray(a,np.float32)
    a=np.interp(np.arange(0,len(a),f),np.arange(len(a)),a).astype(np.float32)
    e=np.where(np.abs(a)>.012)[0]; a=a[max(0,e[0]-480):e[-1]+1200]
    return a*(.09/np.sqrt((a**2).mean()))
for n,l in enumerate(lines,1):
    g=0 if n==1 else GAP.get(n,.14); out.append(np.zeros(int(g*sr),np.float32)); T+=int(g*sr)/sr; s0=T
    toks=l.split(); idx=0
    for si,(v,txt) in enumerate(SEG.get(n,[('J',l)])):
        if si: out.append(np.zeros(int(.08*sr),np.float32)); T+=int(.08*sr)/sr
        a=say(v,txt); b=np.concatenate([np.zeros(7200,np.float32),a,np.zeros(9600,np.float32)])
        st=asr.create_stream(); st.accept_waveform(16000,np.interp(np.arange(0,len(b)/sr,1/16000),np.arange(len(b))/sr,b).astype(np.float32)); asr.decode_stream(st)
        hw=[]
        for tok,ts in zip(st.result.tokens,st.result.timestamps):
            if tok.startswith((' ','▁')) or not hw: hw.append([tok.strip(' ▁'),ts-.3])
            else: hw[-1][0]+=tok
        m=len(txt.split()); sw=toks[idx:idx+m]; idx+=m; dur=len(a)/sr; A=[norm(w) for w in sw]; B=[norm(w) for w,_ in hw]; start=[None]*m
        for tag,i1,i2,j1,j2 in difflib.SequenceMatcher(None,A,B,autojunk=False).get_opcodes():
            if tag=='equal' or (tag=='replace' and i2-i1==j2-j1):
                for i,j in zip(range(i1,i2),range(j1,j2)): start[i]=min(max(0,hw[j][1]),dur-.05)
            if tag!='equal': bad.append((n,A[i1:i2],B[j1:j2]))
        start[0]=0.; i=0
        while i<m:
            if start[i] is None:
                j=i
                while j<m and start[j] is None: j+=1
                p,q=start[i-1],(start[j] if j<m else dur); L=[len(x)+1 for x in sw[i-1:j]]; c=0
                for r in range(i,j): c+=L[r-i]; start[r]=p+(q-p)*c/sum(L)
                i=j
            i+=1
        for i,w in enumerate(sw): words.append(dict(w=w,s=round(T+start[i],3),e=round(T+(start[i+1] if i+1<m else dur),3),line=n,who=v))
        out.append(a); T+=dur
    sents.append(dict(n=n,s=round(s0,3),e=round(T,3),text=l))
x=np.concatenate(out); sf.write(S+'/voice/S/raw.wav',x,sr)
assert [w['w'] for w in words]==' '.join(lines).split(); assert all(b['s']>=a['s'] for a,b in zip(words,words[1:]))
json.dump(dict(words=words,sents=sents,dur=T),open(S+'/snow/voice.json','w'))
print('%.1fs %.2f w/s'%(T,len(words)/T)); print(bad); print(*[f"{s['n']} {s['s']:.2f}-{s['e']:.2f} {s['text'][:40]}" for s in sents],sep='\n')
