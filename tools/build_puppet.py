"""Assembles the rig-ready parts into assets/characters/pop80 (type 'puppet') + character.json with all anchors (rest-pose canvas px)."""
import json, os, shutil
from PIL import Image
R='rig/'; OUT='app/assets/characters/pop80/'; shutil.rmtree(OUT,ignore_errors=True); os.makedirs(OUT)
limbs=json.load(open(R+'_limbs.json')); offs=json.load(open(R+'_offsets.json')); face=json.load(open(R+'_faceinfo.json'))
imgs={}
def put(n,src=None):
    shutil.copy(R+(src or n)+'.png',OUT+n+'.png'); imgs[n]=list(Image.open(OUT+n+'.png').size)
for n in ['head','body','ponytail','sunglasses','sweatband','shoe-1','shoe-2','shoe-3','shoe-4','arm-L','arm-R','leg-L','leg-R','hand-relaxed-L','hand-relaxed-R',
          'hand-open','hand-point','hand-thumb','hand-peace','hand-fist','hand-rock','hand-snap','hand-dpoint']+[f'feat-{k}' for k in ['happy','laugh','wink','left','right','excited']]: put(n)
H0=(500,800)                                  # hip middle in the rest pose
bw,bh=imgs['body']; bodyAnchors={'hip':[bw/2,262],'neck':[bw/2,30],'shoulderL':[38,100],'shoulderR':[bw-38,100],'hipL':[bw/2-40.5,262],'hipR':[bw/2+40.5,262]}
BO=(H0[0]-bodyAnchors['hip'][0],H0[1]-bodyAnchors['hip'][1])   # body top-left in canvas
P=lambda a:[BO[0]+a[0],BO[1]+a[1]]
neck=P(bodyAnchors['neck']); headAnchor=[125,268]; HO=(neck[0]-headAnchor[0],neck[1]-headAnchor[1])
sh={'L':P(bodyAnchors['shoulderL']),'R':P(bodyAnchors['shoulderR'])}; hp={'L':P(bodyAnchors['hipL']),'R':P(bodyAnchors['hipR'])}
def limb(kind,side):
    d=limbs[kind][side]; return d
import numpy as np
def jointInfo(name,row):
    a=np.array(Image.open(OUT+name+'.png')); r=int(row); al=a[r,:,3]>128; xs=np.where(al)[0]; x0,x1=xs.min(),xs.max()
    inner=a[r,x0+8:x1-8,:3].reshape(-1,3); fill=np.median(inner,axis=0).astype(int).tolist(); edge=a[r,x0+2:x0+5,:3].reshape(-1,3).mean(0).astype(int).tolist()
    return {'r':float((x1-x0)/2-1),'fill':'rgb(%d,%d,%d)'%tuple(fill),'stroke':'rgb(%d,%d,%d)'%tuple(edge),'lw':3.4}
arms={}; legs={}
for s in 'LR':
    a=limbs['arm'][s]; arms[s]={'img':'arm-'+s,'root':a['sh'],'elbow':a['el'],'wrist':a['wr'],'bend':46,'cx':a['w']/2,'joint':jointInfo('arm-'+s,a['el'][1]-26),
        'hand':{'img':'hand-relaxed-'+s,'topRow':a['hand']['topInArm'],'anchor':[a['hand']['cx']-a['hand']['off'][0],6]}}
    l=limbs['leg'][s]; legs[s]={'img':'leg-'+s,'root':l['hip'],'knee':l['kn'],'ankle':l['an'],'bend':40,'cx':l['w']/2,'joint':jointInfo('leg-'+s,l['kn'][1]-26)}
ankleY=hp['L'][1]-legs['L']['root'][1]+legs['L']['ankle'][1]; shoeAnchor={'L':[132,35],'R':[50,35]}
# shoe: viewer-left foot uses the toe-left shoe (shoe-1), viewer-right foot the toe-right shoe (shoe-4)
spec={'id':'pop80','name':'80s Pop','type':'puppet','version':3,'canvas':{'width':1000,'height':1500},'centerX':500,
 'groundY':round(ankleY-shoeAnchor['L'][1]+128),'images':imgs,
 'hipMid':list(H0),'body':{'img':'body','pos':list(BO),'anchors':bodyAnchors},
 'head':{'img':'head','pos':list(HO),'anchor':headAnchor,'faceCenter':[125,150],'glasses':{'img':'sunglasses','cx':124,'cy':143,'width':176},
         'band':{'img':'sweatband','cx':125,'cy':66,'width':206},'features':{k:'feat-'+k for k in ['happy','laugh','wink','left','right','excited']},
         'faces':{'happy':{'glasses':True},'wink':{'glasses':True},'laugh':{'glasses':False},'left':{'glasses':False},'right':{'glasses':False},'excited':{'glasses':False}}},
 'pony':{'img':'ponytail','anchor':[205,118],'headPos':[78,44],'front':False},
 'arms':arms,'legs':legs,'shoulders':{'L':sh['L'],'R':sh['R']},'hips':{'L':hp['L'],'R':hp['R']},
 'shoes':{'L':{'img':'shoe-1','anchor':shoeAnchor['L']},'R':{'img':'shoe-4','anchor':shoeAnchor['R']}},
 'hands':{k:{'img':'hand-'+k,'scale':.6} for k in ['open','point','thumb','peace','fist','rock','snap','dpoint']},
 'gestureNames':['relaxed','open','fist','point','thumb','peace','rock','snap','dpoint']}
spec['heightRef']=round(spec['groundY']-HO[1]+10)
json.dump(spec,open(OUT+'character.json','w'),indent=1); print('groundY',spec['groundY'],'heightRef',spec['heightRef'],'headTop',HO)
