import subprocess,sys
from PIL import Image,ImageDraw,ImageFont
D='/tmp/claude-0/-home-user--/4f3e2084-9c5d-5dc2-ade3-b5c4190e4782/images/'
F='/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf'
OUT=sys.argv[1]
W,H,FPS=1080,1920,30
BG=(246,239,228);OR=(232,112,40)
shots=[
 ('/tmp/claude-0/s/428332411301/scratchpad/ep2img/인스타툰/ep2/누수벽지.jpg',2.2,'이 얼룩,','도배만 하면 될까요?'),
 ('5.webp',2.2,'',''),('6.webp',2.0,'',''),('13.webp',2.0,'',''),('7.webp',2.6,'',''),('8.webp',2.0,'',''),
 ('9.webp',2.6,'',''),('10.webp',2.4,'',''),('11.webp',2.0,'',''),('12.webp',2.8,'','')]
f1=ImageFont.truetype(F,110);f2=ImageFont.truetype(F,78)
def fit(im,side):
    IW,IH=1080,1350;w,h=im.size;s=max(IW/w,IH/h);im=im.resize((int(w*s)+1,int(h*s)+1),Image.LANCZOS)
    l=(im.width-IW)//2;t=(im.height-IH)//2;return im.crop((l,t,l+IW,t+IH))
def text(d,y,s,f,fill):
    w=d.textlength(s,font=f);d.text(((W-w)/2,y),s,font=f,fill=fill)
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
 '-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','medium','-c:a','aac','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
for fn,sec,t1,t2 in shots:
    src=fit(Image.open(fn if fn.startswith('/') else D+fn).convert('RGB'),1080)
    n=int(sec*FPS)
    for i in range(n):
        z=1+0.05*i/n
        cw,ch=int(1080/z),int(1350/z);ox,oy=(1080-cw)//2,(1350-ch)//2
        fr=src.crop((ox,oy,ox+cw,oy+ch)).resize((1080,1350),Image.BILINEAR)
        c=Image.new('RGB',(W,H),BG);c.paste(fr,(0,330))
        d=ImageDraw.Draw(c)
        if t1 or t2:
            text(d,40,t1,f1,(60,45,35));text(d,165,t2,f1,OR)
        text(d,1730,'초보 사장 도배 노트 2화',f2,(60,45,35))
        p.stdin.write(c.tobytes())
p.stdin.close();p.wait()
