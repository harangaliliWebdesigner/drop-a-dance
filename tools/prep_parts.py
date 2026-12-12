"""Turns the raw cut parts into rig-ready parts (straightened limbs without the sheet's joint markers, soft-matted hair, trimmed head/body)."""
import numpy as np, cv2, json, os
from PIL import Image
P='parts/'; R='rig/'; os.makedirs(R,exist_ok=True)
paper=np.array([249,246,234.])
def load(n): return np.array(Image.open(P+n+'.png'))
def save(a,n): Image.fromarray(a.astype(np.uint8),'RGBA').save(R+n+'.png')
LAST={}
def trim(a,pad=2):
    ys,xs=np.where(a[...,3]>8); y0,x0=max(ys.min()-pad,0),max(xs.min()-pad,0); LAST['off']=(int(x0),int(y0)); return a[y0:ys.max()+pad+1,x0:xs.max()+pad+1]
# ---------- soft matte parts (hair strands, sparks): alpha from distance to the paper colour
src=np.array(Image.open('/mnt/user-data/uploads/Drop-a-Dance/cut-character.jpeg').convert('RGB')).astype(np.float32)
info=json.load(open(P+'_info.json'))
def softmatte(name,lo=75,hi=150,extra=None):
    x0,y0=info[name]['src']; w,h=info[name]['w'],info[name]['h']; c=src[y0:y0+h,x0:x0+w]; d=np.abs(c-paper).sum(2)
    a=np.clip((d-lo)/(hi-lo),0,1)
    # keep only what belongs to the part: connected to the big component and not label text
    base=load(name)[...,3]>10; near=cv2.dilate(base.astype(np.uint8),np.ones((9,9),np.uint8))>0; a=a*near
    cl=np.where(a[...,None]>.15,(c-(1-a[...,None])*paper)/np.maximum(a[...,None],.15),c); cl=np.clip(cl,0,255)
    return np.dstack([cl,a*255])
pt=softmatte('ponytail'); pt=trim(pt); save(pt,'ponytail')
# ---------- head: shorten the neck tab (the body provides the rest of the neck)
pass  # head.png + feat-*.png come from build_faces.py (clean head, expression overlays)
# ---------- body: drop the sheet's neck hanger (nub + dot): keep rows from y0 down
B=load('body'); y0=int(info.get('_body_cut',54)); Bc=B.copy(); Bc[:y0]=0; Bc=trim(Bc); save(Bc,'body'); OFFS={'body':LAST['off']}
json.dump({'body_cut':y0},open(R+'_cut.json','w'))
# ---------- limbs
def centerline(a,rows):
    al=a[...,3]>128; cx=np.full(a.shape[0],np.nan)
    for y in rows:
        xs=np.where(al[y])[0]
        if len(xs): cx[y]=(xs.min()+xs.max())/2
    ys=np.arange(a.shape[0]); ok=~np.isnan(cx); cx=np.interp(ys,ys[ok],cx[ok]); k=int(max(9,a.shape[0]*.06))|1; cx=cv2.GaussianBlur(cx.reshape(-1,1).astype(np.float32),(1,0),k/3).ravel()  # smooth: removes the global curve, keeps wavy cuffs
    return cx
def straighten(a,cx,W):
    h,w=a.shape[:2]; mapx=(np.arange(W)[None,:]-W/2+cx[:,None]).astype(np.float32); mapy=np.repeat(np.arange(h)[:,None],W,1).astype(np.float32)
    pm=a.astype(np.float32).copy(); pm[...,:3]*=pm[...,3:4]/255
    o=cv2.remap(pm,mapx,mapy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=(0,0,0,0)); al=o[...,3:4]; rgb=np.where(al>1,o[...,:3]/np.maximum(al,1)*255,0)
    return np.dstack([np.clip(rgb,0,255),al])
def erase_markers(a,mask_rows,inset=9):
    # inpaint dark ring/dot markers that sit inside the limb (not on its outline)
    al=a[...,3]>128; inner=cv2.erode(al.astype(np.uint8),np.ones((2*inset+1,)*2,np.uint8))>0
    dark=(a[...,:3].astype(int).sum(2)<300)&inner; m=np.zeros(dark.shape,np.uint8); m[mask_rows[0]:mask_rows[1]]=dark[mask_rows[0]:mask_rows[1]]; m=cv2.dilate(m,np.ones((9,9),np.uint8))
    rgb=cv2.inpaint(np.clip(a[...,:3],0,255).astype(np.uint8),(m*255).astype(np.uint8),5,cv2.INPAINT_TELEA); return np.dstack([rgb,a[...,3]])
def stitch(a,cut0,cut1):  # remove rows [cut0,cut1)
    return np.concatenate([a[:cut0],a[cut1:]],0)
AI={};LI={}
for side in 'LR':
    A=load('arm-'+side); h,w=A.shape[:2]
    cx=centerline(A,range(30,300)); S=straighten(A,cx,150)
    S=erase_markers(S,(0,175),inset=10)            # shoulder dot
    # elbow ring zone [168,228): replaced by a stretched copy of clean tube above it
    seg=S[128:168]; fill=cv2.resize(seg,(S.shape[1],60),interpolation=cv2.INTER_LINEAR)
    arm=np.concatenate([S[:168],fill,S[228:360]],0); top=int(np.where(arm[...,3].max(1)>8)[0][0]); arm=arm[top:]; arm=arm[:, :]
    hand=S[352:h]
    save(arm,'arm-'+side); save(trim(hand),'hand-relaxed-'+side); HOFF=LAST['off']
    AI[side]={'w':int(arm.shape[1]),'h':int(arm.shape[0]),'sh':[arm.shape[1]/2,35-top],'el':[arm.shape[1]/2,198-top],'wr':[arm.shape[1]/2,338-top],'hand':{'w':int(hand.shape[1]),'topInArm':352-top-0,'cx':arm.shape[1]/2,'off':list(HOFF)}}
    L=load('leg-'+side); cx=centerline(L,range(30,300)); S=straighten(L,cx,130); S=erase_markers(S,(150,260),inset=9)
    seg=S[140:188]; fill=cv2.resize(seg,(S.shape[1],48),interpolation=cv2.INTER_LINEAR); leg=np.concatenate([S[:188],fill,S[236:]],0)
    top=int(np.where(leg[...,3].max(1)>8)[0][0]); leg=leg[top:]; ys=np.where(leg[...,3].max(1)>8)[0]; leg=leg[:ys[-1]+1]; save(leg,'leg-'+side)
    LI[side]={'w':int(leg.shape[1]),'h':int(leg.shape[0]),'hip':[leg.shape[1]/2,22],'kn':[leg.shape[1]/2,207-top],'an':[leg.shape[1]/2,int(leg.shape[0])-14]}
# ---------- pass-through parts
for n in ['sunglasses','sweatband','wristband-L','wristband-R','collar','shoe-1','shoe-2','shoe-3','shoe-4']+[f'hand-{k}' for k in ['open','point','thumb','peace','fist','rock','dpoint']]: save(load(n),n)
sn=softmatte('hand-snap',lo=70,hi=140); sn=sn[:215]; save(trim(sn),'hand-snap')
print(sorted(os.listdir(R)))

json.dump(OFFS,open(R+'_offsets.json','w'))
for n in ['arm-L','arm-R','leg-L','leg-R']: print(n,Image.open(R+n+'.png').size)

json.dump({'arm':AI,'leg':LI},open(R+'_limbs.json','w'),indent=1)
