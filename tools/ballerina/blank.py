import sys; sys.path.insert(0,'.')
from common import *
from PIL import Image
h=np.load('out/heads.npy'); H,W=h.shape[1:3]
# 1) register each head to head 0 by phase correlation on the alpha (sub-pixel)
al=[x[...,3].astype(np.float32)/255 for x in h]; shifts=[(0,0)]
for k in range(1,8):
    (dx,dy),_=cv2.phaseCorrelate(al[0],al[k]); shifts.append((dx,dy))
print('shifts',[(round(a,2),round(b,2)) for a,b in shifts])
aligned=[]
for k in range(8):
    dx,dy=shifts[k]; M=np.float32([[1,0,-dx],[0,1,-dy]]); aligned.append(cv2.warpAffine(h[k],M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT))
aligned=np.stack(aligned); np.save('out/heads_al.npy',aligned)
# 2) skin colour and non-skin mask inside the face rect
lab=[cv2.cvtColor(a[...,:3],cv2.COLOR_RGB2LAB).astype(np.float32) for a in aligned]
face=np.zeros((H,W),bool); y0,y1,x0,x1=195,405,82,328; face[y0:y1,x0:x1]=True
inside=(aligned[0][...,3]>250)&face
# skin colour = mode of colours of head 0 in the rect, robust: median of pixels near the forehead centre/chin area
sk=np.median(lab[0][int(H*.60):int(H*.72),int(W*.40):int(W*.60)].reshape(-1,3),axis=0); print('skin lab',sk)
mask=np.zeros((H,W),np.uint8)
for k in range(8):
    d=np.sqrt(((lab[k]-sk)**2).sum(2)); m=((d>9)&inside).astype(np.uint8); mask|=m
mask[:232,:125]=0; mask[:232,280:]=0
mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); mask=cv2.dilate(mask,np.ones((7,7),np.uint8))
Image.fromarray(mask*255).save('out/featmask.png'); print('mask px',mask.sum())
base=aligned[0][...,:3].copy(); alpha=aligned[0][...,3].copy()
# inpaint on a copy where the face rect pixels are skin-flat first, using large-radius inpaint
inp=cv2.inpaint(np.ascontiguousarray(base),mask,9,cv2.INPAINT_TELEA)
# soft fill: blur the inpainted area slightly so it's smooth, keep original elsewhere
blur=cv2.GaussianBlur(inp,(0,0),6); mk=cv2.GaussianBlur(mask.astype(np.float32),(0,0),2)[...,None]; mk=np.clip(mk*1.5,0,1)
blank=(inp*(1-mk)+blur*mk).astype(np.uint8)
np.save('out/blank.npy',np.dstack([blank,alpha]))
Image.fromarray(np.dstack([blank,alpha])).save('out/head_blank.png')
bg=Image.new('RGBA',(W*2,H),(70,70,80,255)); bg.alpha_composite(Image.fromarray(aligned[0]),(0,0)); bg.alpha_composite(Image.fromarray(np.dstack([blank,alpha])),(W,0)); bg.convert('RGB').save('blank_cmp.png')
