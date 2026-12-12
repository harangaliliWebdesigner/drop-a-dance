import numpy as np, json, os
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
SC=1.0
# joints measured on chars/<id>.png (px). sh/el/wr/hip/kn/an = (L,R). tip = hand tip y
D={
"ballerina":dict(name="Classical Ballerina",neck=(288,295),sh=((160,335),(415,335)),el=((92,430),(488,440)),wr=((70,500),(505,500)),hip=((250,505),(325,505)),kn=((250,600),(335,600)),an=((245,665),(340,665)),r=dict(t=130,a=31,f=28,h=36,l=36,ll=34,ft=80),headY=295,
   skirts=[[(15,395),(560,395),(560,520),(15,520)]],skirtAvoidArms=True,backfill=[(15,395),(560,395),(560,520),(15,520)]),
"disco":dict(name="Disco",neck=(280,290),sh=((150,340),(420,340)),el=((75,430),(500,430)),wr=((52,495),(506,495)),hip=((230,490),(330,490)),kn=((215,600),(345,600)),an=((195,690),(365,690)),r=dict(t=135,a=42,f=40,h=42,l=62,ll=75,ft=85),headY=290,rects=[(0,0,560,345,"brown")]),
"hiphop":dict(name="Hip Hop",neck=(275,290),sh=((120,345),(430,345)),el=((65,425),(490,425)),wr=((58,478),(497,478)),hip=((215,500),(345,500)),kn=((210,600),(345,600)),an=((195,670),(365,670)),r=dict(t=170,a=58,f=50,h=45,l=68,ll=62,ft=72),headY=290),
"clubber":dict(name="Clubber",neck=(276,295),sh=((126,350),(426,350)),el=((81,425),(471,425)),wr=((61,490),(491,490)),hip=((225,470),(350,470)),kn=((205,580),(365,580)),an=((186,665),(366,665)),r=dict(t=130,a=40,f=36,h=42,l=70,ll=72,ft=72),headY=290),
"grunge":dict(name="90s Grunge",neck=(275,275),sh=((130,335),(425,335)),el=((70,425),(490,425)),wr=((62,462),(495,462)),hip=((230,505),(330,505)),kn=((215,565),(335,565)),an=((200,640),(345,640)),r=dict(t=150,a=55,f=50,h=42,l=45,ll=45,ft=72),headY=275,rects=[(60,0,500,335,"hair")],
   skirts=[[(135,470),(220,470),(220,580),(145,585)],[(380,470),(432,470),(432,590),(385,570)],[(215,430),(310,430),(310,545),(215,545)]]),
"glamrock":dict(name="Glam Rock",neck=(278,295),sh=((150,350),(433,350)),el=((85,440),(493,440)),wr=((60,500),(518,500)),hip=((240,490),(350,490)),kn=((218,590),(348,590)),an=((205,705),(365,705)),r=dict(t=140,a=45,f=60,h=40,l=48,ll=70,ft=70),headY=295,rects=[(0,0,567,360,"hair")],excRects=[(0,240,170,360,"silver"),(390,240,567,360,"silver")],wings=[[(55,250),(165,250),(165,335),(115,335)],[(395,250),(515,250),(455,335),(395,335)]]),
"pop80":dict(name="80s Pop",neck=(280,310),sh=((145,350),(415,350)),el=((85,430),(480,430)),wr=((62,497),(500,497)),hip=((240,500),(320,500)),kn=((235,580),(325,580)),an=((235,700),(325,700)),r=dict(t=145,a=28,f=26,h=40,l=24,ll=26,ft=80),headY=310),
"reggae":dict(name="Reggae",neck=(276,295),sh=((125,350),(441,350)),el=((85,420),(481,420)),wr=((66,477),(489,477)),hip=((225,520),(330,520)),kn=((213,620),(346,620)),an=((200,690),(360,690)),r=dict(t=135,a=42,f=34,h=42,l=62,ll=62,ft=75),headY=295,rects=[(60,0,500,385,"dread")]),
}
def segdist(X,Y,p,q):
    px,py=p; dx,dy=q[0]-px,q[1]-py; L=dx*dx+dy*dy+1e-9
    t=np.clip(((X-px)*dx+(Y-py)*dy)/L,0,1); return np.hypot(X-(px+t*dx),Y-(py+t*dy))
def pred(name,rgb):
    r,g,b=[rgb[...,i].astype(np.float32)/255 for i in range(3)]; mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b); v=mx; s=(mx-mn)/(mx+1e-6)
    d=mx-mn+1e-6; h=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
    if name=="brown": return (h>10)&(h<55)&(s>0.38)&(v<0.7)
    if name=="hair": return (h>18)&(h<52)&(s>0.3)&(v>0.3)&(v<0.92)
    if name=="dread": return v<0.24
    if name=="silver": return (s<0.25)&(v>0.55)
    if name=="any": return np.ones(r.shape,bool)
def rect_mask(shape,rc):
    m=np.zeros(shape,bool); x0,y0,x1,y1=rc; m[max(0,y0):y1,max(0,x0):x1]=True; return m
def poly_mask(shape,pts):
    im=Image.new("L",(shape[1],shape[0]),0); ImageDraw.Draw(im).polygon([tuple(p) for p in pts],fill=1); return np.asarray(im).astype(bool)
PARTS=["head","torso","upper-arm-L","forearm-L","hand-L","upper-arm-R","forearm-R","hand-R","upper-leg-L","lower-leg-L","foot-L","upper-leg-R","lower-leg-R","foot-R"]
ZORDER=["foot-R","lower-leg-R","upper-leg-R","foot-L","lower-leg-L","upper-leg-L","head","torso","hand-R","forearm-R","upper-arm-R","hand-L","forearm-L","upper-arm-L"]
PARENT={"head":"torso","upper-arm-L":"torso","upper-arm-R":"torso","forearm-L":"upper-arm-L","forearm-R":"upper-arm-R","hand-L":"forearm-L","hand-R":"forearm-R","upper-leg-L":"torso","upper-leg-R":"torso","lower-leg-L":"upper-leg-L","lower-leg-R":"upper-leg-R","foot-L":"lower-leg-L","foot-R":"lower-leg-R"}
def run(cid, write=True, outdir="out"):
    img=Image.open(f"chars/{cid}.png"); a=np.asarray(img); rgb=a[...,:3]; al=a[...,3]>40; H,W=al.shape; c=D[cid]; r=c["r"]
    Y,X=np.mgrid[0:H,0:W].astype(np.float32)
    P=dict(neck=c["neck"])
    for k,n in (("sh","shoulder"),("el","elbow"),("wr","wrist"),("hip","hip"),("kn","knee"),("an","ankle")): P[n+"-L"],P[n+"-R"]=c[k]
    cx=(c["hip"][0][0]+c["hip"][1][0])/2; sy=(c["sh"][0][1]+c["sh"][1][1])/2; hy=(c["hip"][0][1]+c["hip"][1][1])/2
    P["shoulder-mid"]=(cx,sy); P["hip-mid"]=(cx,hy)
    bottom=int(np.where(al.any(1))[0].max())
    bones={"torso":((cx,sy-20),(cx,hy-30),r["t"])}
    for s in "LR":
        e=np.array(P["elbow-"+s],float); w=np.array(P["wrist-"+s],float); d=(w-e)/np.linalg.norm(w-e)
        bones["upper-arm-"+s]=(P["shoulder-"+s],P["elbow-"+s],r["a"]); bones["forearm-"+s]=(P["elbow-"+s],P["wrist-"+s],r["f"]); bones["hand-"+s]=(P["wrist-"+s],tuple(w+d*80),r["h"])
        an=P["ankle-"+s]; bones["upper-leg-"+s]=(P["hip-"+s],P["knee-"+s],r["l"]); bones["lower-leg-"+s]=(P["knee-"+s],an,r["ll"]); bones["foot-"+s]=(an,(an[0],an[1]+max(20,bottom-an[1]-40)),r["ft"])
    names=list(bones); cost=np.full((len(names),H,W),1e9,np.float32)
    for i,n in enumerate(names):
        p,q,rad=bones[n]; cost[i]=segdist(X,Y,p,q)-rad
    lab=np.argmin(cost,0); owner=np.array(names)[lab].astype(object)
    own=np.empty((H,W),dtype=object); own[:]=None; own[al]=owner[al]
    head=al&(Y<c["headY"])
    for er in c.get("excRects",[]):
        en=er[4]; head&=~(rect_mask((H,W),er[:4])&pred(en,rgb))
    extra=np.zeros((H,W),bool)
    for rc in c.get("rects",[]): extra|=rect_mask((H,W),rc[:4])&al&pred(rc[4],rgb)
    if extra.any():
        extra=ndi.binary_opening(extra,iterations=2); lab_,n_=ndi.label(extra|head); touch=np.unique(lab_[ndi.binary_dilation(head,iterations=2)&extra]); extra&=np.isin(lab_,touch[touch>0])
        head|=extra
    own[head]="head"
    armd=np.full((H,W),1e9,np.float32)
    for n_ in names:
        if n_.startswith(("upper-arm","forearm","hand")): p_,q_,rad_=bones[n_]; armd=np.minimum(armd,segdist(X,Y,p_,q_)-rad_)
    for sk in c.get("skirts",[]):
        sm=poly_mask((H,W),sk)&al&~head
        if c.get("skirtAvoidArms"): sm&=(armd>2)
        own[sm]="torso"
    for sk in c.get("wings",[]): own[poly_mask((H,W),sk)&al&~head]="torso"
    masks={p:(own==p) for p in PARTS}
    ext={"head":("neck",.5*r["t"]),"upper-arm":("shoulder",.8*r["a"]),"forearm":("elbow",.9*r["a"]),"hand":("wrist",.9*r["f"]),"upper-leg":("hip",.8*r["l"]),"lower-leg":("knee",.9*r["l"]),"foot":("ankle",.9*r["ll"])}
    out={}; rgb_t=rgb.copy(); fill=None
    if c.get("backfill"): # tutu hidden behind the arms: paint it in so the skirt stays whole when the arms move
        import cv2
        bf=poly_mask((H,W),c["backfill"])&al; arm=np.zeros((H,W),bool)
        for p_ in PARTS:
            if p_.startswith(("upper-arm","forearm","hand")): arm|=masks[p_]
        hole=bf&arm; hole=ndi.binary_dilation(hole,iterations=2)&bf
        lum=rgb[...,:3].astype(np.float32).mean(2); hole|=ndi.binary_dilation(hole,iterations=7)&(lum<120)&bf&al # the arms' dark outlines must not bleed into the fill
        hole=ndi.binary_dilation(hole,iterations=2)&bf
        tut=bf&al&~hole; lh=np.maximum.accumulate(tut,axis=1); rh=np.maximum.accumulate(tut[:,::-1],axis=1)[:,::-1]
        hole_a=hole&lh&rh # only where the tutu really is (a row has tutu on both sides); hands below the skirt stay transparent
        src=cv2.cvtColor(rgb,cv2.COLOR_RGB2BGR); src[~al]=src[al].mean(0).astype(np.uint8) if al.any() else 0
        inp=cv2.inpaint(src,hole.astype(np.uint8)*255,7,cv2.INPAINT_TELEA); rgb_t=cv2.cvtColor(inp,cv2.COLOR_BGR2RGB); fill=hole_a
        masks["torso"]=masks["torso"]|hole_a
    for p in PARTS:
        if p=="torso": out[p]=masks[p].copy(); continue
        base=p.rsplit("-",1)[0] if p[-2:] in("-L","-R") else p; jn,dist=ext[base]; joint=P[jn+"-"+p[-1]] if p[-2:] in("-L","-R") else P[jn]
        par=PARENT.get(p); m=masks[p].copy()
        if par:
            near=np.hypot(X-joint[0],Y-joint[1])<dist; m|=masks[par]&near
        out[p]=m
    if not write: return own,P,out,(H,W)
    d=f"{outdir}/{cid}/"; os.makedirs(d,exist_ok=True); parts={}
    for p in PARTS:
        m=out[p]; ys,xs=np.where(m)
        if len(xs)==0: continue
        x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
        srcrgb=rgb_t if (p=="torso" and fill is not None) else rgb; srca=np.where(fill,255,a[...,3]) if (p=="torso" and fill is not None) else a[...,3]
        crop=np.dstack([srcrgb[y0:y1,x0:x1],(srca[y0:y1,x0:x1]*m[y0:y1,x0:x1]).astype(np.uint8)])
        im=Image.fromarray(crop,"RGBA"); im.save(d+p+".png"); parts[p]=dict(file=p+".png",x=int(x0),y=int(y0))
    piv={k:[round(v[0]),round(v[1])] for k,v in P.items()}
    top=min(p["y"] for p in parts.values())
    cfg=dict(id=cid,name=c["name"],type="raster",version=2,canvas=dict(width=int(W),height=int(H)),parts=parts,pivots=piv,zOrder=[z for z in ZORDER if z in parts],groundY=int(bottom),centerX=round(cx),shoulderWidthRef=round(abs(c["sh"][1][0]-c["sh"][0][0])),heightRef=int(bottom-top))
    json.dump(cfg,open(d+"character.json","w"),indent=1); return own,P,out,(H,W)
if __name__=="__main__":
    cols={"head":(255,80,80),"torso":(80,160,255),"upper-arm-L":(80,220,120),"forearm-L":(240,220,60),"hand-L":(255,140,0),"upper-arm-R":(60,180,90),"forearm-R":(200,180,20),"hand-R":(220,100,0),"upper-leg-L":(190,90,255),"lower-leg-L":(255,90,200),"foot-L":(0,200,200),"upper-leg-R":(150,60,210),"lower-leg-R":(210,60,160),"foot-R":(0,150,150)}
    tiles=[]
    for cid in D:
        own,P,out,(H,W)=run(cid); lab=np.full((H,W,3),255,np.uint8)
        for p,cc in cols.items(): lab[own==p]=cc
        im=Image.fromarray(lab); dr=ImageDraw.Draw(im)
        for k,v in P.items(): dr.ellipse([v[0]-8,v[1]-8,v[0]+8,v[1]+8],outline=(0,0,0),width=3)
        t=Image.new("RGB",(580,850),"white"); t.paste(im,(0,0)); tiles.append(t)
    for k in range(2):
        sh=Image.new("RGB",(580*4,850),"white")
        for j in range(4): sh.paste(tiles[k*4+j],(j*580,0))
        sh.save(f"labels{k}.png")
    print("ok")
