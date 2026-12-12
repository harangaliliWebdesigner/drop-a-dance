import sys; sys.path.insert(0,'.')
from common import *
from PIL import Image
al=np.load('out/heads_al.npy'); bl=np.load('out/blank.npy'); H,W=bl.shape[:2]
labb=cv2.cvtColor(bl[...,:3],cv2.COLOR_RGB2LAB).astype(np.float32)
rect=np.zeros((H,W),np.float32); rect[195:405,82:328]=1; rect[:232,:125]=0; rect[:232,280:]=0; rect=cv2.GaussianBlur(rect,(0,0),1.5)
names=['neutral','happy','laugh','wink','excited','left','right','smug']
out={}
for k,n in enumerate(names):
    lk=cv2.cvtColor(al[k][...,:3],cv2.COLOR_RGB2LAB).astype(np.float32); d=np.sqrt(((lk-labb)**2).sum(2))
    a=np.clip((d-5)/12,0,1)*rect; a=cv2.dilate(a,np.ones((3,3),np.uint8)); a=cv2.GaussianBlur(a,(0,0),.8)
    # un-premultiply: keep colour of head k
    o=np.dstack([al[k][...,:3],(a*255).astype(np.uint8)]); out[n]=o; Image.fromarray(o).save(f'out/feat-{n}.png')
sheet=Image.new('RGBA',(W*4,H*2),(70,70,80,255))
for i,n in enumerate(names):
    t=Image.fromarray(bl); t.alpha_composite(Image.fromarray(out[n])); sheet.alpha_composite(t,((i%4)*W,(i//4)*H))
sheet.convert('RGB').save('feat_check.png')
