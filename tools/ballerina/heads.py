import sys; sys.path.insert(0,'.')
from common import *
from PIL import Image
os.makedirs('out',exist_ok=True)
rgba,bg=matte(load('faces')); lab,cs=comps(rgba)
cs=sorted(cs,key=lambda c:(c[0][0].start//250,c[0][1].start))
heads=[];
for s,i,a in cs[:8]:
    r=rgba[s].copy(); r[...,3]=(r[...,3]*(lab[s]==i)); r=r[:527,:407]
    if r.shape[0]<527 or r.shape[1]<407: r=np.pad(r,((0,527-r.shape[0]),(0,407-r.shape[1]),(0,0)))
    heads.append(r)
print([h.shape for h in heads])
H,W=heads[0].shape[:2]
# alignment check: diff of alpha between heads
for k in range(1,8): print(k,'alpha diff px',int((np.abs(heads[k][...,3].astype(int)-heads[0][...,3])>100).sum()))
# face rectangle (in head coordinates)
a=heads[0]; Image.fromarray(a).save('out/head0_raw.png')
np.save('out/heads.npy',np.stack(heads))
eyes=[]
for s,i,aa in cs[8:]:
    r=rgba[s].copy(); r[...,3]=(r[...,3]*(lab[s]==i)); eyes.append(r)
print([(e.shape,) for e in eyes])
import pickle; pickle.dump({'eyes':eyes,'boxes':[(c[0][0].start,c[0][0].stop,c[0][1].start,c[0][1].stop) for c in cs]},open('out/eyes.pkl','wb'))
