import numpy as np, cv2, glob, os
from scipy import ndimage as ndi
SRC='/mnt/user-data/uploads/Drop-a-Dance/balerina/'
NAMES={'mouth':'Gemini_Generated_Image_3n9pp63n9pp63n9p.jpeg','faces':'Gemini_Generated_Image_eki12eeki12eeki1.jpeg','turn':'Gemini_Generated_Image_sjd2arsjd2arsjd2.jpeg','hands':'Gemini_Generated_Image_jcqktxjcqktxjcqk.jpeg'}
def load(k):
    return cv2.cvtColor(cv2.imread(SRC+NAMES[k]),cv2.COLOR_BGR2RGB)
def matte(rgb):
    """soft alpha vs magenta background + colour decontamination -> RGBA uint8"""
    f=rgb.astype(np.float32); bg=np.median(np.concatenate([f[:40,:40].reshape(-1,3),f[-40:,-40:].reshape(-1,3),f[:40,-40:].reshape(-1,3)]),axis=0)
    d=np.sqrt(((f-bg)**2).sum(2)); a=np.clip((d-70)/(150-70),0,1)
    a=np.where(d>150,1,a)
    c=np.where(a[...,None]>.02,(f-(1-a[...,None])*bg)/np.maximum(a[...,None],.02),f); c=np.clip(c,0,255)
    return np.dstack([c,a*255]).astype(np.uint8),bg
def comps(rgba,minarea=3000,close=9):
    m=rgba[...,3]>128; m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((close,close),np.uint8))
    lab,n=ndi.label(m); out=[]
    for i,s in enumerate(ndi.find_objects(lab),1):
        area=(lab[s]==i).sum()
        if area>=minarea: out.append((s,i,area))
    return lab,out
