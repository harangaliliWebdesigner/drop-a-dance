"""Ballerina puppet from Gemini sheets (balerina folder) -> app/assets/characters/ballerina (type puppet)."""
import sys, json, shutil; sys.path.insert(0,'.')
from common import *
from PIL import Image, ImageDraw, ImageFilter
S=.62; SB=.50; OUT='/home/claude/v4/app/assets/characters/ballerina/'
if os.path.isdir(OUT) and not os.path.isdir('/home/claude/v4/ballerina_old'): shutil.copytree(OUT,'/home/claude/v4/ballerina_old')
shutil.rmtree(OUT,ignore_errors=True); os.makedirs(OUT)
imgs={}
def save(name,arr,scale=S):
    im=Image.fromarray(arr) if isinstance(arr,np.ndarray) else arr
    if scale!=1: im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.LANCZOS)
    im.save(OUT+name+'.png'); imgs[name]=list(im.size); return im
def bbox_crop(a,pad=0):
    ys,xs=np.where(a[...,3]>8); return a[max(0,ys.min()-pad):ys.max()+1+pad,max(0,xs.min()-pad):xs.max()+1+pad]
# ---- head + faces
blank=np.load('out/blank.npy'); save('head',blank)
for n in ['happy','laugh','wink','excited','left','right','smug','neutral']: save('feat-'+n,np.array(Image.open(f'out/feat-{n}.png')))
# blink: happy face with the open eyes erased and two closed-eye arcs drawn
hp=np.array(Image.open('out/feat-happy.png')).copy(); hp[232:292,122:176,3]=0; hp[232:292,220:270,3]=0
big=Image.fromarray(hp).resize((hp.shape[1]*4,hp.shape[0]*4),Image.LANCZOS); d=ImageDraw.Draw(big)
for cx in (147,244):
    pts=[(cx-18+36*t/20, 260+7*np.sin(np.pi*t/20)-0) for t in range(21)]
    d.line([(x*4,y*4) for x,y in pts],fill=(74,26,44,255),width=22,joint='curve')
    for (x,y) in (pts[0],pts[-1]): d.ellipse([x*4-11,y*4-11,x*4+11,y*4+11],fill=(74,26,44,255))
save('feat-blink',big.resize((hp.shape[1],hp.shape[0]),Image.LANCZOS))
# ---- torso
save('body',np.array(Image.open('out/torso_front.png')),SB)
# ---- shoes (turn sheet comps 4,5) + leg colour
rgba,bg=matte(load('turn')); lab,cs=comps(rgba); cs=sorted(cs,key=lambda c:(c[0][0].start//250,c[0][1].start))
def crop(idx):
    s,i,a=cs[idx]; r=rgba[s].copy(); r[...,3]=(r[...,3]*(lab[s]==i)); return r
shL,shR=crop(4),crop(5); print('shoes',shL.shape,shR.shape)
def stub_info(sh):
    xs=np.where(sh[6,:,3]>128)[0]; return xs.min(),xs.max()
a0,a1=stub_info(shL); b0,b1=stub_info(shR); print('stub L',a0,a1,'R',b0,b1)
save('shoe-L',shL,SB); save('shoe-R',shR,SB)
legcol=np.median(shL[10:40,(a0+a1)//2-15:(a0+a1)//2+15,:3].reshape(-1,3),axis=0).astype(int); print('tights',legcol)
outl=np.array([74,26,44]); 
# outline colour from the head outline
sk=np.median(blank[330:350,150:250,:3].reshape(-1,3),axis=0).astype(int); print('skin',sk)
# ---- procedural tubes
def tube(w_top,w_bot,length,fill,outline,ow,top_round=True,ss=4):
    W=int(max(w_top,w_bot)+12); H=int(length+12); cx=W/2
    im=Image.new('RGBA',(W*ss,H*ss),(0,0,0,0)); d=ImageDraw.Draw(im)
    def shape(grow,col):
        wt=w_top/2+grow; wb=w_bot/2+grow; y0=6-grow; y1=H-6+grow
        poly=[((cx-wt)*ss,(y0+wt)*ss),((cx+wt)*ss,(y0+wt)*ss),((cx+wb)*ss,y1*ss),((cx-wb)*ss,y1*ss)]
        d.polygon(poly,fill=col)
        if top_round: d.ellipse([(cx-wt)*ss,(y0)*ss,(cx+wt)*ss,(y0+2*wt)*ss],fill=col)
        else: d.rectangle([(cx-wt)*ss,y0*ss,(cx+wt)*ss,(y0+wt)*ss],fill=col)
    shape(ow/2,tuple(outline)+(255,)); shape(-ow/2,tuple(fill)+(255,))
    im=im.resize((W,H),Image.LANCZOS); a=np.array(im).astype(np.float32)
    # soft shading: light stripe on the left third, darker rim on the right, only on the fill
    xs=np.arange(W)[None,:]; inner=(a[...,3]>250)&(np.abs(a[...,:3]-np.array(fill)).sum(2)<20)
    hi=np.exp(-((xs-(cx-W*.14))/(W*.07))**2)*.07; lo=np.exp(-((xs-(cx+W*.28))/(W*.09))**2)*.10
    for c in range(3): a[...,c]=np.where(inner,np.clip(a[...,c]*(1-lo)+255*hi,0,255),a[...,c])
    return a.astype(np.uint8)
ow=3.6
armA=tube(42,35,236,sk,outl,ow); Image.fromarray(armA).save(OUT+'arm-L.png'); Image.fromarray(armA[:,::-1]).save(OUT+'arm-R.png'); imgs['arm-L']=imgs['arm-R']=list(Image.fromarray(armA).size)
stubw=(a1-a0)*SB; legA=tube(stubw*.9,stubw*.9,260+8,legcol,outl,ow); Image.fromarray(legA).save(OUT+'leg-L.png'); Image.fromarray(legA).save(OUT+'leg-R.png'); imgs['leg-L']=imgs['leg-R']=list(Image.fromarray(legA).size)
print('arm',armA.shape,'leg',legA.shape,'stubw',stubw)
# ---- hands
rg,_=matte(load('hands')); lb,cs2=comps(rg); cs2=sorted(cs2,key=lambda c:(c[0][0].start//500,c[0][1].start))
print('hands',len(cs2))
def hcrop(i):
    s,ii,a=cs2[i]; r=rg[s].copy(); r[...,3]=(r[...,3]*(lb[s]==ii)); return r
names=['relaxed','open','fist','point','thumb','peace','rock','snap','dpoint']
hs={}
for i,n in enumerate(names): hs[n]=hcrop(i)
hs['thumb']=np.rot90(hs['thumb'],-1).copy()   # wrist was on the right -> bottom
def wrist(a):
    h=a.shape[0]; rows=range(h-14,h-4); best=None
    ws=[]; 
    for r in rows:
        xs=np.where(a[r,:,3]>128)[0]
        if len(xs): ws.append((xs.max()-xs.min(),(xs.max()+xs.min())/2))
    return np.mean([w for w,_ in ws]),np.mean([c for _,c in ws])
TW=30.0; handinfo={}
for n in names:
    a=hs[n] if n!='relaxed' else np.rot90(hs[n],2).copy()   # relaxed hangs down
    if n=='relaxed':
        # wrist is at the top after rotation: measure on the flipped copy
        w,c=wrist(hs[n]); k=TW/w; a2=np.rot90(hs[n],2).copy(); c2=a2.shape[1]-c
        im=save('hand-relaxed-L',a2,k); save('hand-relaxed-R',np.array(Image.fromarray(a2).transpose(Image.FLIP_LEFT_RIGHT)),k)
        handinfo['relaxed']={'cx':c2*k,'w':im.width}
    else:
        w,c=wrist(a); k=TW/w; im=save('hand-'+n,a,k); handinfo[n]={'anchor':[c*k,im.height-6]}
print({k:v for k,v in handinfo.items()})
# ---- character.json (canvas px)
bw,bh=imgs['body']; hw,hh=imgs['head']
bodyA={'neck':[412*SB,55*SB],'shoulderL':[240*SB,150*SB],'shoulderR':[560*SB,150*SB],'hipL':[330*SB,560*SB],'hipR':[470*SB,560*SB],'hip':[400*SB,560*SB]}
H0=(500,800); BO=(H0[0]-bodyA['hip'][0],H0[1]-bodyA['hip'][1])
P=lambda a:[BO[0]+a[0],BO[1]+a[1]]
neck=P(bodyA['neck']); ha=[197*S,500*S]; HO=(neck[0]-ha[0],neck[1]-ha[1])
aw,ah=imgs['arm-L']; lw_,lh_=imgs['leg-L']
armSpec=lambda s:{'img':'arm-'+s,'root':[aw/2,22],'elbow':[aw/2,22+105],'wrist':[aw/2,22+210],'bend':44,'cx':aw/2,'joint':{'r':16,'fill':'rgb(%d,%d,%d)'%tuple(sk),'stroke':'rgb(74,26,44)','lw':3.6},
   'hand':{'img':'hand-relaxed-'+s,'topRow':22+210-8,'anchor':[handinfo['relaxed']['cx'] if s=='L' else imgs['hand-relaxed-R'][0]-handinfo['relaxed']['cx'],6]}}
legSpec=lambda s:{'img':'leg-'+s,'root':[lw_/2,10],'knee':[lw_/2,10+125],'ankle':[lw_/2,10+250],'bend':40,'cx':lw_/2,'joint':{'r':lw_/2-4,'fill':'rgb(%d,%d,%d)'%tuple(legcol),'stroke':'rgb(74,26,44)','lw':3.6}}
sc=lambda sh:[((a0+a1)/2*SB) if sh=='L' else ((b0+b1)/2*SB),40*SB]
spec={'id':'ballerina','name':'Classical Ballerina','type':'puppet','version':3,'armsFront':True,'flex':{'move':1.4,'lean':1.25,'reach':.62,'kmin':.8,'kmax':1.9,'armAmp':1.3,'armBend':1.25,'legAmp':1.7,'legBend':1.3,'legReach':.8,'skirtGain':.0016,'headAmp':1.35},'canvas':{'width':1000,'height':1500},'centerX':500,'images':imgs,
 'hipMid':list(H0),'body':{'img':'body','pos':list(BO),'anchors':{k:v for k,v in bodyA.items()}},
 'head':{'img':'head','pos':list(HO),'anchor':ha,'faceCenter':[203*S,300*S],'features':{k:'feat-'+k for k in ['happy','laugh','wink','excited','left','right','blink','smug']},
   'faces':{k:{'glasses':False} for k in ['happy','laugh','wink','excited','left','right','blink','smug']}},
 'arms':{'L':armSpec('L'),'R':armSpec('R')},'legs':{'L':legSpec('L'),'R':legSpec('R')},
 'shoulders':{'L':P(bodyA['shoulderL']),'R':P(bodyA['shoulderR'])},'hips':{'L':P(bodyA['hipL']),'R':P(bodyA['hipR'])},
 'shoes':{'L':{'img':'shoe-L','anchor':sc('L')},'R':{'img':'shoe-R','anchor':sc('R')}},
 'hands':{k:{'img':'hand-'+k,'scale':1,'anchor':handinfo[k]['anchor']} for k in names[1:]},'gestureNames':names}
ankleY=spec['hips']['L'][1]+250; shH=imgs['shoe-L'][1]
spec['groundY']=round(ankleY-sc('L')[1]+shH); spec['heightRef']=round(spec['groundY']-HO[1]+10)
json.dump(spec,open(OUT+'character.json','w'),indent=1); print('groundY',spec['groundY'],'heightRef',spec['heightRef'],'headTop',HO,'legs hip',spec['hips'])
