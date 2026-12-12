import numpy as np, cv2, json
from PIL import Image
SKIN=np.array([249,168,50])
def L(n): return np.array(Image.open(f'parts/{n}.png'))
def feat_alpha(a):
    rgb=a[...,:3].astype(int); d=np.abs(rgb-SKIN).sum(2)
    gloss=((rgb[...,1]-SKIN[1])>18)&((rgb[...,2]-SKIN[2])>18)&(rgb[...,2]<190)&((rgb[...,0]-SKIN[0])>-6)
    al=np.clip((d-18)/38,0,1); al[gloss]=0; return al
def eyes(a,reg):
    rgb=a[...,:3].astype(int); dark=(rgb.sum(2)<260)&(a[...,3]>200); x0,y0,x1,y1=reg; m=np.zeros_like(dark); m[y0:y1,x0:x1]=dark[y0:y1,x0:x1]
    n,lab,st,cen=cv2.connectedComponentsWithStats(m.astype(np.uint8)); c=[(st[i,4],cen[i]) for i in range(1,n) if st[i,4]>60]; c.sort(key=lambda t:-t[0]); return sorted([tuple(p[1]) for p in c[:2]])
H=L('head'); hh,hw=H.shape[:2]; print('head',hw,hh)
he=eyes(H,(70,120,hw-70,230)); print('head eyes',he)
F=L('face-happy'); fh,fw=F.shape[:2]; fe=eyes(F,(30,40,fw-30,fh-60)); print('face eyes',fe)

import os; os.makedirs('rig',exist_ok=True)
def circ_center(a):
    ys,xs=np.where(a[...,3]>128); return np.array([(xs.min()+xs.max())/2,(ys.min()+ys.max())/2]),(xs.max()-xs.min())/2
FX=L('face-excited'); cx,rx=circ_center(FX); ex=eyes(FX,(30,60,FX.shape[1]-30,135)); print('excited eyes',ex,'center',cx,rx)
emF=np.mean(ex,axis=0); emH=np.mean(he,axis=0); S=(he[1][0]-he[0][0])/(ex[1][0]-ex[0][0]); print('scale',S)
cH=emH-(emF-cx)*S
# ---- clean head: erase eyes and blush with inpainting
hrgb=H[...,:3].copy(); ha=H[...,3]
fa=feat_alpha(H); reg=np.zeros(fa.shape,bool); reg[110:208,55:195]=True
mask=((fa>0.05)&reg&(ha>200)).astype(np.uint8)*255; mask=cv2.dilate(mask,np.ones((7,7),np.uint8))
clean=cv2.inpaint(hrgb,mask,6,cv2.INPAINT_TELEA); Image.fromarray(np.dstack([clean,ha]),'RGBA').save('rig/head.png')
# ---- feature overlays, mapped into head space
GL={'face-happy':True,'face-wink':True}
info={'head':{'w':hw,'h':hh,'eyeMid':emH.tolist(),'eyeDist':float(he[1][0]-he[0][0]),'scale':float(S)}}
for n in ['face-happy','face-laugh','face-wink','face-left','face-right','face-excited']:
    a=L(n); c,r=circ_center(a); fa=feat_alpha(a); rgb=a[...,:3]
    # keep only the face interior (drop outline ring + gloss rim)
    yy,xx=np.mgrid[:a.shape[0],:a.shape[1]]; inside=((xx-c[0])**2+(yy-c[1])**2)<(r-13)**2; fa=fa*inside
    if GL.get(n):  # the sunglasses are a separate layer: remove the frame/lenses from the features
        mag=(rgb[...,0]>190)&(rgb[...,1]<90)&(rgb[...,2]>80)&(a[...,3]>200)&(yy<c[1]+20)&(yy>c[1]-50); ys,xs=np.where(mag)
        y0,y1,x0,x1=ys.min()-8,ys.max()+20,xs.min()-8,xs.max()+8; fa[y0:y1,x0:x1]=0; print(n,'glasses bbox',x0,y0,x1,y1)
        info[n+'-glasses']=[float(x0),float(y0),float(x1),float(y1)]
    # transform to head space
    M=np.array([[S,0,cH[0]-c[0]*S],[0,S,cH[1]-c[1]*S]],np.float32)
    out=np.dstack([rgb,(fa*255).astype(np.uint8)]).astype(np.uint8)
    # premultiplied warp to avoid dark fringes
    pm=out.astype(np.float32); pm[...,:3]*=pm[...,3:4]/255
    w=cv2.warpAffine(pm,M,(hw,hh),flags=cv2.INTER_AREA if S<1 else cv2.INTER_LINEAR)
    al=w[...,3:4]; rgbw=np.where(al>1,w[...,:3]/np.maximum(al,1)*255,0)
    Image.fromarray(np.dstack([np.clip(rgbw,0,255),al]).astype(np.uint8),'RGBA').save(f'rig/feat-{n[5:]}.png')
json.dump(info,open('rig/_faceinfo.json','w'),indent=1)
# preview
prev=Image.new('RGB',(250*6+70,320),(120,150,190)); 
Hc=Image.open('rig/head.png')
for i,n in enumerate(['happy','laugh','wink','left','right','excited']):
    t=Hc.copy(); t.alpha_composite(Image.open(f'rig/feat-{n}.png')); prev.paste(t,(10+i*260,10),t)
prev.save('faces_prev.png')
