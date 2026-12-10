import subprocess,sys
from PIL import Image,ImageDraw,ImageFont
D='/tmp/claude-0/s/428332411301/scratchpad/ep2img/인스타툰/ep2/'
F='/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf'
OUT=sys.argv[1]
W,H,FPS=1080,1920,30
BG=(246,239,228);OR=(232,112,40)
shots=[ # file, seconds, top text, bottom text
 ('누수벽지.jpg',2.4,'이 얼룩,','도배만 하면 될까요?'),
 ('게시용_13장/02-comic.png',2.0,'',''),
 ('게시용_13장/03-comic.png',1.8,'',''),
 ('게시용_13장/04-comic.png',2.0,'',''),
 ('게시용_13장/05-comic.png',1.8,'결로? 누수?','세 가지만 보면 돼요'),
 ('게시용_13장/06-comic.png',1.6,'',''),
 ('게시용_13장/07-comic.png',1.6,'',''),
 ('게시용_13장/08-comic.png',1.6,'',''),
 ('게시용_13장/09-comic.png',2.0,'',''),
 ('게시용_13장/01-cover.png',3.0,'구분법 정리는','피드 2화에 있어요'),
]
f1=ImageFont.truetype(F,110);f2=ImageFont.truetype(F,78)
def fit(im,side):
    w,h=im.size;s=side/min(w,h);im=im.resize((int(w*s),int(h*s)),Image.LANCZOS)
    l=(im.width-side)//2;t=(im.height-side)//2;return im.crop((l,t,l+side,t+side))
def text(d,y,s,f,fill):
    w=d.textlength(s,font=f);d.text(((W-w)/2,y),s,font=f,fill=fill)
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
 '-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium','-c:a','aac','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
for fn,sec,t1,t2 in shots:
    src=fit(Image.open(D+fn).convert('RGB'),1080)
    n=int(sec*FPS)
    for i in range(n):
        z=1+0.06*i/n  # slow zoom in
        side=int(1080/z);o=(1080-side)//2
        fr=src.crop((o,o,o+side,o+side)).resize((1080,1080),Image.BILINEAR)
        c=Image.new('RGB',(W,H),BG);c.paste(fr,(0,420))
        d=ImageDraw.Draw(c)
        if t1 or t2:
            text(d,150,t1,f1,(60,45,35));text(d,275,t2,f1,OR)
        text(d,1560,'초보 사장 도배 노트',f2,(60,45,35))
        text(d,1660,'도배24 세종점',f2,OR)
        p.stdin.write(c.tobytes())
p.stdin.close();p.wait()
