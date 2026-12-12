"""Cuts the animation rig sheet (opaque JPEG, cream grid background) into transparent part PNGs.
Each part is a connected component of the 'not paper' mask; holes are filled (white soles, teeth), edges are de-haloed and feathered."""
import numpy as np, cv2, sys, os, json
from PIL import Image
SRC=sys.argv[1]; OUT=sys.argv[2]; os.makedirs(OUT,exist_ok=True)
rgb=np.array(Image.open(SRC).convert('RGB')); im=rgb.astype(np.int16)
paper=np.array([249,246,234]); d=np.abs(im-paper).sum(2)
fg=((d>110).astype(np.uint8)); fg=cv2.morphologyEx(fg,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
fg_soft=((d>60).astype(np.uint8))
n,lab,st,cen=cv2.connectedComponentsWithStats(fg,8)
# component ids found by sheet.cc (bbox x,y)
WANT={ # name: (x,y) a point inside the bbox top-left region to find the component by bbox top-left
 'head':(111,352),'body':(392,439),'ponytail':(634,334),'sweatband':(989,382),'sunglasses':(1342,382),'collar':(984,607),
 'wristband-L':(1372,671),'wristband-R':(1491,671),
 'face-happy':(103,1027),'face-laugh':(366,1028),'face-wink':(628,1028),'face-left':(894,1028),'face-right':(1158,1028),'face-excited':(1418,1028),
 'hand-open':(85,1520),'hand-point':(285,1524),'hand-thumb':(468,1535),'hand-peace':(687,1518),
 'hand-fist':(105,1859),'hand-rock':(291,1829),'hand-snap':(467,1846),'hand-dpoint':(656,1833),
 'arm-L':(936,1528),'arm-R':(1130,1528),'leg-L':(1361,1527),'leg-R':(1475,1526),
 'shoe-1':(914,2081),'shoe-2':(1104,2081),'shoe-3':(1337,2064),'shoe-4':(1468,2066)}
Ws={'hand-snap':30}
info={}
for name,(x,y) in WANT.items():
    ids=[i for i in range(1,n) if abs(st[i,0]-x)<=8 and abs(st[i,1]-y)<=8 and st[i,4]>2000]
    if not ids: print('MISSING',name); continue
    i=max(ids,key=lambda k:st[k,4]); m=(lab==i).astype(np.uint8)
    # pull in thin satellites (spark lines) near the component
    near=cv2.dilate(m,np.ones((2*Ws.get(name,3)+1,)*2,np.uint8)); m2=((near>0)&(fg_soft>0)).astype(np.uint8)|m
    m2=cv2.morphologyEx(m2,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
    # fill holes
    cnts,_=cv2.findContours(m2,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); fill=np.zeros_like(m2); cv2.drawContours(fill,cnts,-1,1,-1)
    if name=='hand-snap': fill=np.maximum(fill,m2)
    ys,xs=np.where(fill>0); pad=8; x0,x1,y0,y1=max(xs.min()-pad,0),xs.max()+pad+1,max(ys.min()-pad,0),ys.max()+pad+1
    a=fill[y0:y1,x0:x1].astype(np.float32); a=cv2.erode(a,np.ones((3,3),np.uint8)); a=cv2.GaussianBlur(a,(0,0),0.9); a=np.clip((a-.15)/.7,0,1)
    c=rgb[y0:y1,x0:x1].copy().astype(np.float32)
    # de-halo: colour of edge pixels comes from the nearest inner pixel
    inner=cv2.erode((a>.98).astype(np.uint8),np.ones((3,3),np.uint8)); dist,lbl=cv2.distanceTransformWithLabels(1-inner,cv2.DIST_L2,3,labelType=cv2.DIST_LABEL_PIXEL)
    ys2,xs2=np.where(inner>0); lut=np.zeros(lbl.max()+2,np.int64); lut[lbl[ys2,xs2]]=ys2*inner.shape[1]+xs2
    src=lut[lbl]; fy,fx=src//inner.shape[1],src%inner.shape[1]; edge=(a<.98)&(a>0); c[edge]=c[fy[edge],fx[edge]]
    out=np.dstack([np.clip(c,0,255).astype(np.uint8),(a*255).astype(np.uint8)])
    Image.fromarray(out,'RGBA').save(f'{OUT}/{name}.png'); info[name]={'w':int(x1-x0),'h':int(y1-y0),'src':[int(x0),int(y0)]}
json.dump(info,open(f'{OUT}/_info.json','w'),indent=1); print(len(info),'parts')
