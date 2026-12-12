import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
ids=["ballerina","disco","hiphop","clubber","grunge","glamrock","pop80","reggae"]
im=Image.open('/mnt/user-data/uploads/Drop-a-Dance/Gemini_Generated_Image_qwrueyqwrueyqwru.png')
a=np.array(im); al=a[...,3]
H,W=al.shape
# split into cells
xs=[0,576,1152,1728,2304]; ys=[0,864,1728]
for k,cid in enumerate(ids):
    r,c=divmod(k,4)
    x0,x1,y0,y1=xs[c],xs[c+1],ys[r],ys[r+1]
    sub=a[y0:y1,x0:x1].copy(); m=sub[...,3]>20
    lab,n=ndi.label(ndi.binary_dilation(m,iterations=14))
    sizes=ndi.sum(m,lab,range(1,n+1)); keep=1+int(np.argmax(sizes))
    km=(lab==keep)&m
    # also keep other components that are close above label (hair wisps) -> they are in same dilated comp normally
    sub[...,3]=np.where(km,sub[...,3],0)
    ysn,xsn=np.where(sub[...,3]>20); bb=(xsn.min(),ysn.min(),xsn.max()+1,ysn.max()+1)
    pad=20; X0=max(0,bb[0]-pad); Y0=max(0,bb[1]-pad); X1=min(sub.shape[1],bb[2]+pad); Y1=min(sub.shape[0],bb[3]+pad)
    out=Image.fromarray(sub[Y0:Y1,X0:X1],"RGBA"); out.save(f"chars/{cid}.png"); print(cid,out.size,bb)
# grid sheets (2 chars each at scale 1)
def sheet(names,out):
    tiles=[]
    for n in names:
        im=Image.open(f"chars/{n}.png"); bg=Image.new("RGBA",im.size,(255,255,255,255)); bg.alpha_composite(im); t=bg.convert("RGB"); d=ImageDraw.Draw(t)
        for g in range(0,t.width,50):
            d.line([(g,0),(g,t.height)],fill=(255,0,0) if g%100==0 else (200,200,255),width=1)
            if g%100==0: d.text((g+2,2),str(g),fill=(255,0,0))
        for g in range(0,t.height,50):
            d.line([(0,g),(t.width,g)],fill=(255,0,0) if g%100==0 else (200,200,255),width=1)
            if g%100==0: d.text((2,g+2),str(g),fill=(255,0,0))
        tiles.append(t)
    Wt=sum(t.width for t in tiles); Ht=max(t.height for t in tiles); sh=Image.new("RGB",(Wt,Ht),"white"); x=0
    for t in tiles: sh.paste(t,(x,0)); x+=t.width
    sh.save(out)
for i in range(4): sheet(ids[2*i:2*i+2],f"grid{i}.png")
