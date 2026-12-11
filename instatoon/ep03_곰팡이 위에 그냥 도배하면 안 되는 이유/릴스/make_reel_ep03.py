# 3화 예고 릴스 (영상툰식: 결과 먼저 → 컷마다 대사 → 정답 가림), 1080x1920, 약 14초
# 사용: python3 make_reel_ep03.py <게시용_10장 폴더> <붓글씨 폰트> <굵은 폰트> <출력.mp4>
import subprocess,sys,math,os
from PIL import Image,ImageDraw,ImageFont,ImageFilter
G,FB,FH,OUT=sys.argv[1:5];W,H,FPS=1080,1920,30
BG=(246,239,228);DK=(55,40,30);OR=(232,112,40);WH=(255,255,255)
def f(p,s):return ImageFont.truetype(p,s)
fb=f(FH,104);fm=f(FB,118);fs=f(FH,54)
def img(n,blur=0,crop=None):
    p=[x for x in os.listdir(G) if x.startswith(n)][0];im=Image.open(os.path.join(G,p)).convert('RGB').resize((1080,1350))
    if crop: im=im.crop(crop).resize((1080,1350),Image.LANCZOS)
    return im.filter(ImageFilter.GaussianBlur(blur)) if blur else im
def ct(d,y,s,font,c,stroke=0,sc=None):
    w=d.textlength(s,font=font);d.text(((W-w)/2,y),s,font=font,fill=c,stroke_width=stroke,stroke_fill=sc)
# (그림, 초, 윗줄(붓글씨), 아랫줄(굵게 주황), 효과)
S=[
 (img('08',crop=(250,160,830,885)),1.8,'실제 현장 벽 모서리,','덮으면 끝일까요?',None),
 (img('01',crop=(380,300,1080,1175)),1.6,'벽지 뜯었더니…','이게 나왔어요','shake'),
 (img('02'),1.9,'시작은','검은 점 몇 개',None),
 (img('03'),2.3,'근데 김반장님이','"뒤부터 보자"','shake'),
 (img('04'),2.0,'덮으면','또 올라온대요',None),
 (img('05'),2.2,'이제 붙이면 되죠?','"아직."',None),
 (img('06',blur=22),1.6,'순서는','딱 4단계','lock'),
 (img('01'),2.4,'검은 점, 벽지로 덮으면 끝?','답은 피드 3화','end'),
]
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
 '-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-c:a','aac','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
for src,sec,t1,t2,mode in S:
    n=int(sec*FPS)
    for i in range(n):
        k=min(i/6,1);z=1.10-0.10*k+0.05*(i/n)
        cw,ch=int(1080/z),int(1350/z);ox,oy=(1080-cw)//2,(1350-ch)//2
        if mode=='shake' and 3<=i<14: ox+=int(14*math.sin(i*2.3));oy+=int(10*math.cos(i*3.1))
        ox=max(0,min(ox,1080-cw));oy=max(0,min(oy,1350-ch))
        fr=src.crop((ox,oy,ox+cw,oy+ch)).resize((1080,1350),Image.BILINEAR)
        c=Image.new('RGB',(W,H),BG);c.paste(fr,(0,330));d=ImageDraw.Draw(c)
        if i<2: c.paste(Image.new('RGB',(W,H),WH),(0,0))
        d=ImageDraw.Draw(c)
        if i>=3: ct(d,40,t1,fm,DK)
        if i>=8: ct(d,165,t2,fb,OR)
        if mode=='lock' and i>=3: ct(d,900,'?  ?  ?',f(FH,180),DK)
        if mode=='end' and i>=10:
            d.rectangle((0,1690,W,1920),fill=OR);ct(d,1755,'저장 · 팔로우하고 4화 받기',fs,WH)
        p.stdin.write(c.tobytes())
p.stdin.close();p.wait()
