import asyncio, base64, json, sys, os
from playwright.async_api import async_playwright
OUT="/home/claude/v4/e2e/"; BASE=sys.argv[1]; TAG=sys.argv[2]; IDX=int(sys.argv[3])
FACE = "face0" not in " ".join(sys.argv)
MOCK = """
window.__DAD_MOCK_TRACKER = ts => { const t = ts/1000, lm = []; for (let i=0;i<33;i++) lm.push({x:.5,y:.5,z:0,visibility:0});
  const set=(i,x,y,v=.95,z=0)=>lm[i]={x,y,z,visibility:v}, S=Math.sin;
  const sw=.07*S(t*2.2), lean=.035*S(t*2.2+.8), bn=Math.abs(S(t*2.2))*.02, yaw=S(t*1.1)*.9, turn=S(t*.7)*.8;
  set(0,.5+sw*1.2+yaw*.028,.2+bn); set(2,.53+sw,.19+bn); set(5,.47+sw,.19+bn); set(7,.56+sw,.2+bn); set(8,.44+sw,.2+bn);
  set(11,.6+sw,.34+bn+lean,.95,-turn*.14); set(12,.4+sw,.34+bn-lean,.95,turn*.14);
  set(13,.72+sw+.05*S(t*3),.32+bn+.1*S(t*2.5)); set(14,.28+sw-.05*S(t*3+1),.32+bn+.1*S(t*2.5+2));
  set(15,.74+sw+.12*S(t*1.7),.28+.24*S(t*2.1+.5)); set(16,.26+sw+.12*S(t*1.7+2),.28+.24*S(t*2.1+2.4));
  for (const i of [23,24,25,26,27,28]) set(i,.5+Math.random()*.3-.15,.9+Math.random()*.3,.08); return lm; };
window.__DAD_MOCK_FACE = ts => { const t=ts/1000, ph=Math.floor(t/1.3)%4;
  return { jaw: ph==1?.8:.05, smile: ph==0?.2:.9, blinkL: (t%2.1)<.12?1:0, blinkR:(t%2.1)<.12?1:0, gL: [1,2,3,5][ph], gR: [4,6,7,8][ph] }; };
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--autoplay-policy=no-user-gesture-required"])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,permissions=["camera"])
        pg=await ctx.new_page(); logs=[]; pg.on('console',lambda m: logs.append(m.type+': '+m.text)); pg.on('pageerror',lambda e: logs.append('PAGEERROR '+str(e)))
        await pg.add_init_script(MOCK)
        await pg.goto(BASE+"?fast=6&dev=premium"+("" if FACE else "&face=0")+("&flex=0" if "noflex" in " ".join(sys.argv) else "")); await pg.wait_for_selector("#home.on"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=OUT+TAG+"_s1_home.png")
        await pg.click("#bGo"); await pg.wait_for_timeout(1800)
        await pg.evaluate("document.querySelectorAll('.slide')[%d].scrollIntoView({inline:'center'})"%IDX); await pg.wait_for_timeout(1200)
        print("picked:", await pg.inner_text("#cName")); await pg.screenshot(path=OUT+TAG+"_s3_chars_pop.png")
        await pg.click("#bPick"); await pg.wait_for_timeout(900)
        await pg.click("#bAllow"); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+TAG+"_s5_studio_ready.png")
        await pg.click("#bStart"); await pg.wait_for_timeout(2500); await pg.screenshot(path=OUT+TAG+"_s6a.png"); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+TAG+"_s6b.png"); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+TAG+"_s6c.png")
        # frame time
        ft=await pg.evaluate("new Promise(r=>{let n=0,t0=performance.now();const f=()=>{if(++n<60)requestAnimationFrame(f);else r((performance.now()-t0)/60)};requestAnimationFrame(f)})"); print("avg frame ms:",ft)
        await pg.wait_for_selector("#hl.on",timeout=40000); await pg.wait_for_timeout(2500); await pg.screenshot(path=OUT+TAG+"_s7_highlight.png")
        await pg.click("#bHlCard"); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+TAG+"_s9_editor.png")
        await pg.click("#bSend"); await pg.wait_for_selector("#result.on",timeout=150000); await pg.wait_for_timeout(1500); await pg.screenshot(path=OUT+TAG+"_s10_result.png")
        info=await pg.evaluate("({ext:__dad.ST.result.ext,method:__dad.ST.result.method,audio:__dad.ST.result.audio,size:__dad.ST.result.blob.size,ms:__dad.ST.result.ms})"); print(info)
        b64=await pg.evaluate("new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(__dad.ST.result.blob)})")
        open(OUT+TAG+"_result."+info["ext"],"wb").write(base64.b64decode(b64))
        print("\n".join(l for l in logs if not l.startswith("debug"))[:1800]); await b.close()
asyncio.run(main())
