# Generates card backgrounds/decor/card.json and config/characters.json for Drop-a-Dance (run from anywhere).
import json, os, math
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")+"/"
F=1080/416   # tile (416x624 reference grid) -> card px (1080x1620)
INK="#2A1230"
CH=[ # id, name, tagline, premium, music key, label, accent, bg
("ballerina","Classical Ballerina","Move with grace.",False,"ballerina","Classical","#F27BA6","#C7E4F0"),
("disco","Disco","Own the dance floor.",False,"disco","Disco","#DE1376","#F5B817"),
("hiphop","Hip Hop","Find your flow.",False,"hiphop","Hip-hop","#1B5EF1","#EFB01E"),
("clubber","Clubber","Turn it up.",True,"clubber","Club / electronic","#B1E751","#2E1F53"),
("grunge","90's Grunge","Do it your way.",False,"grunge","90s grunge","#E8AE35","#C76A47"),
("glamrock","Glam Rock","Born to shine.",True,"glamrock","Glam rock","#FAC530","#491949"),
("pop80","80's Pop","Get energized.",False,"pop80","80s pop","#F83695","#00BFC0"),
("reggae","Reggae","Take it easy.",False,"reggae","Reggae","#448E4E","#F9D252")]
def svg(w,h,body): return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'
def star4(c,s=None,sw=0,op=1): return svg(200,200,f'<path d="M100 6 L124 76 L194 100 L124 124 L100 194 L76 124 L6 100 L76 76Z" fill="{c}" fill-opacity="{op}" '+(f'stroke="{s}" stroke-width="{sw}" stroke-linejoin="round"' if s else '')+'/>')
def star8(c,s): return svg(200,200,''.join(f'<line x1="100" y1="100" x2="{100+95*math.cos(a*math.pi/4):.1f}" y2="{100+95*math.sin(a*math.pi/4):.1f}" stroke="{s}" stroke-width="{9 if a%2==0 else 5}" stroke-linecap="round"/>' for a in range(8))+f'<circle cx="100" cy="100" r="10" fill="{c}" stroke="{s}" stroke-width="4"/>')
def sparkle(c): return svg(200,200,f'<path d="M100 4 Q108 92 196 100 Q108 108 100 196 Q92 108 4 100 Q92 92 100 4Z" fill="{c}"/>')
def note(c,s=INK,sw=7): return svg(160,200,f'<path d="M60 150 V30 L130 14 V130" fill="none" stroke="{s}" stroke-width="{14+sw}" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="42" cy="152" rx="{26+sw/2}" ry="{20+sw/2}" fill="{s}"/><ellipse cx="112" cy="132" rx="{26+sw/2}" ry="{20+sw/2}" fill="{s}"/><path d="M60 150 V30 L130 14 V130" fill="none" stroke="{c}" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="42" cy="152" rx="26" ry="20" fill="{c}"/><ellipse cx="112" cy="132" rx="26" ry="20" fill="{c}"/>')
def zig(c,s=None): return svg(200,100,(f'<path d="M12 80 L56 20 L100 80 L144 20 L188 80" fill="none" stroke="{s}" stroke-width="30" stroke-linejoin="miter"/>' if s else '')+f'<path d="M12 80 L56 20 L100 80 L144 20 L188 80" fill="none" stroke="{c}" stroke-width="18" stroke-linejoin="miter"/>')
def squig(c): return svg(200,80,f'<path d="M10 46 q20 -40 40 0 t40 0 t40 0 t40 0" fill="none" stroke="{c}" stroke-width="14" stroke-linecap="round"/>')
def tri(c,s=None): return svg(200,200,f'<polygon points="100,10 190,185 10,185" fill="{c}" '+(f'stroke="{s}" stroke-width="6" stroke-linejoin="round"' if s else '')+'/>')
def dot(c,s=None): return svg(100,100,f'<circle cx="50" cy="50" r="46" fill="{c}"/>')
def arcs(c): return svg(200,200,f'<path d="M30 40 Q120 60 170 150" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round"/><path d="M10 90 Q90 105 140 190" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round"/><path d="M70 10 Q150 20 190 80" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round"/>')
def rays(c): return svg(200,200,''.join(f'<line x1="{100+34*math.cos(a*math.pi/6):.1f}" y1="{100+34*math.sin(a*math.pi/6):.1f}" x2="{100+92*math.cos(a*math.pi/6):.1f}" y2="{100+92*math.sin(a*math.pi/6):.1f}" stroke="{c}" stroke-width="8" stroke-linecap="round"/>' for a in range(12)))
def bg(base,shapes): return f'<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1620" viewBox="0 0 416 624" preserveAspectRatio="none"><rect width="416" height="624" fill="{base}"/>{shapes}</svg>'
def poly(pts,fill,extra=""): return f'<polygon points="{" ".join(f"{x},{y}" for x,y in pts)}" fill="{fill}" {extra}/>'
def D(kind,s,x,y,w,anim,z="back",op=1): return dict(kind=kind,svg=s,x=x,y=y,w=w,anim=anim,z=z,op=op)
A=lambda t,a,sp: {"type":t,"amplitude":a,"speed":sp}
CARDS={
"ballerina":dict(
 bg=bg("#F7DADB",poly([(0,0),(416,0),(416,168),(0,395)],"#C7E4F0")+'<path d="M0 560 Q208 520 416 560 V624 H0Z" fill="#F4C4CD" opacity=".55"/><ellipse cx="208" cy="522" rx="108" ry="15" fill="#E69AAC" opacity=".45"/>'),
 decor=[D("sparkle",sparkle("#FFFFFF"),283,157,34,A("pulse",.18,.6)),D("sparkle",sparkle("#FFFFFF"),125,445,26,A("pulse",.15,.5)),D("sparkle",sparkle("#FFFFFF"),98,214,22,A("pulse",.2,.8)),D("note",note("#FFFFFF","#F2B8C6",5),76,262,26,A("float",12,.5)),D("note",note("#FFFFFF","#F2B8C6",5),350,258,24,A("float",10,.6)),D("note",note("#FFFFFF","#F2B8C6",5),322,421,28,A("float",12,.45))],
 head=dict(color="#FFF3DD",stroke="#8A4A52",font="Gveret Levin",weight=400,size=170,rotate=-1.5),msg="#6B2F3A",brandc="#6B2F3A",
 en=("Happy Birthday!","A year of grace and good things!"),he=("יום הולדת שמח!","שנה של קלילות וחן!")),
"disco":dict(
 bg=bg("#DE1376",poly([(335,0),(416,0),(416,305),(0,517),(0,328),(104,268),(232,180),(299,60)],"#F5B817")+poly([(0,185),(135,265),(0,328)],"#401E62")),
 decor=[D("star8",star8("#FFF3D6",INK),355,160,56,A("spin",0,.1)),D("star8",star8("#FFD84A",INK),75,198,32,A("pulse",.1,.6)),D("star8",star8("#FFF3D6",INK),372,383,42,A("pulse",.1,.7)),D("star8",star8("#FFD84A",INK),105,420,40,A("spin",0,-.1))],
 head=dict(color="#FFF3D6",stroke=None,font="Rubik",weight=800,size=170,rotate=0),msg="#FFF3D6",brandc="#FFF3D6",
 en=("Have a great week!","A week full of dance floor!"),he=("שבוע טוב!","שבוע שכולו מרכז הרחבה!")),
"hiphop":dict(
 bg=bg("#1B5EF1",poly([(328,0),(416,0),(416,365),(0,500),(0,265),(110,300),(190,232),(255,140),(300,60)],"#EFB01E")),
 decor=[D("arcs",arcs("#14183A"),443,176,30,A("pulse",.1,1.0),"front"),D("arcs",arcs("#14183A"),447,325,28,A("pulse",.1,1.2),"front")],
 head=dict(color="#FFF8E6",stroke="#11163A",font="Rubik",weight=800,size=170,rotate=0),msg="#FFF8E6",brandc="#FFF8E6",
 en=("Happy Birthday!","A strong day full of style and beat!"),he=("יום שמח!","יום חזק מלא בסטייל וביט!")),
"clubber":dict(
 bg=bg("#2E1F53",poly([(325,0),(416,0),(416,238),(0,517),(0,316),(90,240),(150,150),(240,110),(300,45)],"#B1E751")+f'<circle cx="45" cy="215" r="58" fill="#FB725D"/>'+poly([(352,418),(416,352),(416,446)],"#17C2B0")),
 decor=[D("zig",zig("#F5D33B"),372,214,48,A("float",12,.7)),D("zig",zig("#F5D33B"),38,398,50,A("float",10,.6)),D("star4",star4("#FFFFFF"),295,70,26,A("pulse",.2,.7))],
 head=dict(color="#FFD93B",stroke="#E6307F",font="Rubik",weight=800,size=170,rotate=-1,shadow=("#E6307F",6,7)),msg="#FFFFFF",brandc="#FFFFFF",
 en=("Mazal Tov!","A year of full volume and celebrations!"),he=("מזל טוב!","שנה של פול ווליום וחגיגות!")),
"grunge":dict(
 bg=bg("#C76A47",'<rect x="0" y="342" width="416" height="122" fill="#DEAD78"/><rect x="0" y="395" width="416" height="69" fill="#D79A68"/>'),
 decor=[D("note",note("#F5C06E","#4B2A1B",8),335,175,34,A("float",12,.55)),D("note",note("#F5C06E","#4B2A1B",8),76,250,26,A("float",10,.7))],
 head=dict(color="#F8E7CB",stroke="#5A2C1C",font="Rubik",weight=800,size=170,rotate=0),msg="#F8E7CB",brandc="#F8E7CB",
 en=("I love you!","Truly and your way."),he=("אוהב אותך!","הכי אמיתי ובדרך שלך!")),
"glamrock":dict(
 bg=bg("#FAC530",poly([(306,0),(416,0),(416,290),(330,410),(150,490),(0,556),(0,300),(75,290),(205,290),(215,170),(250,80)],"#491949")+'<ellipse cx="208" cy="522" rx="110" ry="14" fill="#C9902A" opacity=".5"/>'),
 decor=[D("sparkle",sparkle("#FFFFFF"),339,170,42,A("pulse",.18,.6)),D("sparkle",sparkle("#FFFFFF"),92,148,24,A("pulse",.2,.8)),D("sparkle",sparkle("#FFFFFF"),359,207,22,A("pulse",.2,.9)),D("sparkle",sparkle("#FFFFFF"),74,385,46,A("pulse",.15,.5)),D("sparkle",sparkle("#FFE7A0"),108,427,22,A("pulse",.2,.7)),D("note",note("#F5C06E","#491949",6),352,285,24,A("float",12,.5)),D("note",note("#491949","#2A1230",3),319,463,24,A("float",10,.6))],
 head=dict(color="#FFF3DD",stroke="#3A1241",font="Rubik",weight=800,size=170,rotate=-4),msg="#2A1230",brandc="#2A1230",
 en=("Happy Birthday!","Always shine like a star!"),he=("יום הולדת שמח!","שתמיד תזרחו כמו כוכבים!")),
"pop80":dict(
 bg=bg("#00BFC0",poly([(188,0),(416,0),(416,265),(273,165),(243,100),(208,40)],"#F83695")+poly([(0,226),(95,330),(165,410),(200,470),(215,540),(270,624),(0,624)],"#F83695")),
 decor=[D("tri",tri("#F9D54A"),385,168,46,A("float",10,.6)),D("dot",dot("#F5A55A"),322,425,46,A("pulse",.08,.6)),D("squig",squig("#B88AE8"),75,455,56,A("sway",.12,.6))],
 head=dict(color="#FFFFFF",stroke="#0A6F78",font="Rubik",weight=800,size=170,rotate=0),msg="#FFFFFF",brandc="#FFFFFF",
 en=("Have a great week!","A week full of color and rhythm!"),he=("שבוע טוב!","שבוע צבעוני ומלא בקצב!")),
"reggae":dict(
 bg=bg("#F9D252",'<path d="M0 395 C50 365 120 372 165 415 C120 445 60 470 0 470Z" fill="#F2A03A"/><path d="M0 480 C100 462 170 440 230 385 C300 322 360 290 416 283 V624 H0Z" fill="#448E4E"/>'),
 decor=[D("note",note("#F2A03A","#8A4A12",5),89,185,24,A("float",12,.5)),D("note",note("#F2A03A","#8A4A12",5),337,236,26,A("float",10,.6)),D("note",note("#F9D252","#2F6B38",5),364,340,24,A("float",10,.55)),D("rays",rays("#F2A03A"),323,165,34,A("spin",0,.08)),D("rays",rays("#F2A03A"),68,283,30,A("spin",0,-.08)),D("rays",rays("#F9D252"),322,467,30,A("spin",0,.08))],
 head=dict(color="#2E7D3E",stroke="#F9E7A0",font="Rubik",weight=800,size=170,rotate=-2),msg="#FFF4C2",brandc="#FFF4C2",
 en=("Happy Day!","A calm day with good vibes!"),he=("יום שמח!","יום של רוגע וייב טוב!"))}
def main():
    chars=[]
    for cid,name,tag,prem,mus,lab,acc,bgc in CH:
        chars.append(dict(id=cid,name=name,tagline=tag,premium=prem,music=mus,musicLabel=lab,card=cid,rig=f"assets/characters/{cid}/",palette=dict(accent=acc,bg=bgc)))
        c=CARDS[cid]; d=R+f"assets/cards/{cid}/"; os.makedirs(d,exist_ok=True)
        open(d+"background.svg","w").write(c["bg"]); decor=[]
        for i,dd in enumerate(c["decor"]):
            fn=f"decor-{i}-{dd['kind']}.svg"; open(d+fn,"w").write(dd["svg"]); vb=dd["svg"].split('viewBox="0 0 ')[1].split('"')[0].split(); ar=float(vb[1])/float(vb[0])
            w=dd["w"]*F; h=w*ar; decor.append(dict(file=fn,x=round(dd["x"]*F-w/2),y=round(dd["y"]*F-h/2),width=round(w),z=dd["z"],anim=dd["anim"]))
        h=c["head"]; hs=dict(box=dict(x=40,y=70,width=1000,height=260),maxLines=2,font=dict(family=h["font"],weight=h["weight"]),size=h["size"],color=h["color"],align="center",rotate=h["rotate"])
        if h["stroke"]: hs["stroke"]=h["stroke"]; hs["strokeWidth"]=round(h["size"]*.1)
        if h.get("shadow"): hs["shadow"]=dict(color=h["shadow"][0],dx=h["shadow"][1],dy=h["shadow"][2])
        ms=dict(box=dict(x=70,y=1330,width=940,height=170),maxLines=2,font=dict(family="Heebo",weight=800),size=70,color=c["msg"],align="center")
        card=dict(id=cid,character=cid,name=name,size=dict(width=1080,height=1620),duration=6,fps=30,fonts=sorted({h["font"],"Heebo","Rubik"}),
          layers=dict(background="background.svg",decor=decor),
          characterPlacement=dict(x=540,y=1330,height=1000),
          studioPlacement=dict(x=540,y=1520,height=1220),
          cam=dict(x=808,y=1005,width=236,height=315,radius=26),
          text=dict(headline=dict(**hs,presetEn=c["en"][0],presetHe=c["he"][0]),message=dict(**ms,presetEn=c["en"][1],presetHe=c["he"][1])),
          brand=dict(y=1560,size=30,color=c["brandc"],opacity=.92),
          defaults=dict(headline=c["he"][0],message=c["he"][1]))
        json.dump(card,open(d+"card.json","w"),indent=1,ensure_ascii=False)
    json.dump({"characters":chars},open(R+"config/characters.json","w"),indent=1)
    print("ok",len(chars))
main()
