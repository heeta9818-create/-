import subprocess,os
from PIL import Image,ImageDraw,ImageFont
F="/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf"
A="/root/.claude/uploads/4f3e2084-9c5d-5dc2-ade3-b5c4190e4782/3b1d2be2-20261211_090949.mp4"
B="/mnt/user-data/uploads/37657cf6-5ca0-4d6a-b0be-8126d15cfe76/20261211_091018.mp4"
W,H=1080,1920;OR=(232,112,40);BG=(246,239,228);DK=(60,45,35)
fb=ImageFont.truetype(F,128);fs=ImageFont.truetype(F,70)
def ctext(d,y,t,f,fill,stroke=None,sw=0):
    w=d.textlength(t,font=f);d.text(((W-w)/2,y),t,font=f,fill=fill,stroke_width=sw,stroke_fill=stroke)
def sub(name,l1,l2):
    im=Image.new("RGBA",(W,H),(0,0,0,0));d=ImageDraw.Draw(im)
    d.rectangle((0,90,W,200),fill=OR+(235,));ctext(d,100,"김반장의 창고 · 도배24 대전점",fs,(255,255,255))
    ctext(d,1230,l1,fb,(255,255,255),(30,20,10),10)
    if l2: ctext(d,1390,l2,fb,(255,228,120),(30,20,10),10)
    im.save(name)
def card(name,l1,l2,l3=None,l4=None):
    im=Image.new("RGB",(W,H),BG);d=ImageDraw.Draw(im)
    ctext(d,560 if l4 else 700,l1,fb,DK);ctext(d,720 if l4 else 860,l2,fb,DK)
    if l3:
        b0=1000 if l4 else 1150;d.rectangle((0,b0,W,b0+180),fill=OR);ctext(d,b0+30,l3,fb,(255,255,255))
    if l4:
        for k,ln in enumerate(l4.split("|")): ctext(d,1380+k*88,ln,fs,OR if ln.startswith("[") else DK) if not ln.startswith("[") else ctext(d,1380+k*88,ln.strip("[]"),fs,OR)
    im.save(name)
segs=[(B,13.5,2.2,"벽지 넉넉히 샀다가","남으면?"),
      (B,0.0,3.0,"안 뜯은 새 벽지는","무료 반품"),
      (B,61.0,2.8,"기간 제한 없고","영수증 없어도 돼요"),
      (B,54.0,3.0,"세종점·대전점","어디든 가져오세요"),
      (B,41.0,3.0,"그러니까","넉넉히 사도 손해 없어요")]
cards=[("c1.png",2.2,"풀칠했거나 뜯은 벽지는","반품이 안 돼요",None,None),
       ("c2.png",3.8,"멋지고 좋은","김반장님 창고","도배24 세종점 · 대전점","[세종점]|당암길 46-100 · 010-9702-9818|[대전점 (김반장의 창고)]|갈마로183번길 30 · 010-8469-5789")]
parts=[]
for i,(src,ss,du,l1,l2) in enumerate(segs):
    s=f"s{i}.png";sub(s,l1,l2);o=f"p{i}.mp4"
    subprocess.run(["ffmpeg","-y","-loglevel","error","-ss",str(ss),"-t",str(du),"-i",src,"-i",s,"-filter_complex",
      f"[0:v]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps=30,setsar=1[v];[v][1:v]overlay=0:0,format=yuv420p[vo];[0:a]volume=0.35,aresample=44100,aformat=channel_layouts=stereo[ao]",
      "-map","[vo]","-map","[ao]","-c:v","libx264","-preset","medium","-crf","20","-c:a","aac","-shortest",o],check=True);parts.append(o)
for j,(n,du,a,b,c,e) in enumerate(cards):
    card(n,a,b,c,e);o=f"q{j}.mp4"
    subprocess.run(["ffmpeg","-y","-loglevel","error","-loop","1","-t",str(du),"-i",n,"-f","lavfi","-t",str(du),"-i","anullsrc=r=44100:cl=stereo",
      "-vf","fps=30,format=yuv420p,setsar=1","-c:v","libx264","-preset","medium","-crf","20","-c:a","aac","-shortest",o],check=True);parts.append(o)
inp=[];fc=""
for k,p in enumerate(parts): inp+=["-i",p];fc+=f"[{k}:v][{k}:a]"
fc+=f"concat=n={len(parts)}:v=1:a=1[v][a]"
subprocess.run(["ffmpeg","-y","-loglevel","error",*inp,"-filter_complex",fc,"-map","[v]","-map","[a]","-c:v","libx264","-preset","medium","-crf","21","-c:a","aac","-movflags","+faststart","reel_v6.mp4"],check=True)
