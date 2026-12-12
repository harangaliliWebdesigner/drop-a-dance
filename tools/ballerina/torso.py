import sys; sys.path.insert(0,'.')
from common import *
from PIL import Image
rgba,bg=matte(load('turn')); lab,cs=comps(rgba); cs=sorted(cs,key=lambda c:(c[0][0].start//250,c[0][1].start))
def crop(idx):
    s,i,a=cs[idx]; r=rgba[s].copy(); r[...,3]=(r[...,3]*(lab[s]==i)); return r
A=crop(2); B=crop(3); H,W=A.shape[:2]; print(A.shape,B.shape)
cx=400.0
def build(A):
    H,W=A.shape[:2]; ys=np.arange(H,dtype=np.float32)[:,None]*np.ones((1,W),np.float32); xs=np.arange(W,dtype=np.float32)[None,:]*np.ones((H,1),np.float32)
    # per-row source x for the RIGHT half (target x >= cx)
    def srcR(y,x):
        # y: scalar row; returns source x for target x
        if y<130: return x+12.0
        # V-anchored map: target [cx .. 598] <- source [340 .. 548]; stretch to keep shape
        m=340+(x-cx)*(548-340)/(598-cx)
        t=np.clip((y-130)/40,0,1); t=t*t*(3-2*t)   # blend with the neck map in rows 130..170
        return (x+12.0)*(1-t)+m*t
    mapx=np.zeros((H,W),np.float32)
    for y in range(H):
        x=xs[0]; r=x>=cx
        sr=srcR(y,x); sl=srcR(y,2*cx-x)   # mirrored for the left half
        sx=np.where(r,sr,2*cx-(2*cx-x)*0+0)  # placeholder
        # left half: take the right-half mapping at the mirrored position, and flip
        sxl=np.where(x<cx, sl, 0)
        # for the left half the source column is the mirror image around the source axis: handled with flip below
        mapx[y]=sr
    return mapx
# simpler, explicit construction: build the right half image R (target x>=cx) from A, mirror it for the left half in rows 130..345
def right_half(A):
    H,W=A.shape[:2]; R=np.zeros_like(A)
    for y in range(H):
        x=np.arange(W,dtype=np.float32)
        if y<95: sx=x+12.0
        else:
            m=340+(x-cx)*(548-340)/(598-cx); t=np.clip((y-95)/110,0,1); t=t*t*(3-2*t); sx=(x+12.0)*(1-t)+m*t
        if y>362: sx=x.copy()   # identity (rows below the bodice)
        elif y>345-1: # blend towards identity
            t=(y-345)/17; t=t*t*(3-2*t); m=340+(x-cx)*(548-340)/(598-cx); sx=m*(1-t)+x*t
        R[y]=cv2.remap(A[y:y+1],sx[None,:].astype(np.float32),np.full((1,W),0,np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)[0]
    return R
R=right_half(A)
# cut away the socket remains on the right (target x>=604) in rows 100..330
out=R.copy()
for y in range(H):
    if 100<=y<=368: out[y,606:,3]=0
# left half = mirror of the right half in the bodice rows; below keep original
Lh=out[:, ::-1].copy()    # flipped about the image centre; shift so that cx maps to cx
shift=int(round(2*cx-(W-1)))   # flipped x' = W-1-x ; want x'' = 2cx-x  => x'' = x' + (2cx-(W-1))
Lh=np.roll(Lh,shift,axis=1)
final=A.copy()
y=np.arange(H)[:,None]
wb=np.clip((362-np.arange(H))/17,0,1); wb=(wb*wb*(3-2*wb))[:,None]  # 1 above 300, 0 below 345
xs=np.arange(W)[None,:]
left=xs<cx
# right half: use `out` for all rows (it blends to identity below)
res=np.where(left[...,None],A,out).astype(np.float32)
Lm=np.where(left[...,None],Lh,A).astype(np.float32)
# premultiplied blend of mirrored-left with original-left by wb
def pm(a): b=a.astype(np.float32); b[...,:3]*=b[...,3:]/255; return b
resl=pm(Lm)*wb[...,None]+pm(A)*(1-wb[...,None]); resl[...,:3]/=np.maximum(resl[...,3:]/255,1e-3)
res=np.where(left[...,None],resl,res)
res=np.clip(res,0,255).astype(np.uint8)
strip=A[260,198:228].copy()
for y in range(190,350):
    w=np.clip((y-190)/25,0,1)
    res[y,198:228]=(strip*w+res[y,198:228]*(1-w)).astype(np.uint8)
    res[y,572:602]=(strip[::-1]*w+res[y,572:602]*(1-w)).astype(np.uint8)
res[...,3]=np.clip(res[...,3],0,255)
Image.fromarray(res).save('out/torso_front.png')
im=Image.fromarray(res); bgim=Image.new('RGBA',im.size,(60,60,70,255)); bgim.alpha_composite(im); bgim.convert('RGB').save('torso_front_prev.png')
Image.fromarray(A).save('out/torso_A.png'); Image.fromarray(B).save('out/torso_B.png')
