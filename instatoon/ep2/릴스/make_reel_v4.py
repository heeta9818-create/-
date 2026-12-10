import subprocess,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
I='/tmp/claude-0/-home-user--/4f3e2084-9c5d-5dc2-ade3-b5c4190e4782/images/'
P='/tmp/claude-0/s/428332411301/scratchpad/ep2img/인스타툰/ep2/누수벽지.jpg'
F='/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf'
OUT=sys.argv[1];W,H,FPS=1080,1920,30
BG=(246,239,228);DK=(60,45,35);OR=(232,112,40)
fb=ImageFont.truetype(F,120);fm=ImageFont.truetype(F,90);fs=ImageFont.truetype(F,64)
def fit(path,crop=None):
    im=Image.open(path).convert('RGB')
    if crop: im=im.crop(crop)
    IW,IH=1080,1350;w,h=im.size;s=max(IW/w,IH/h);im=im.resize((int(w*s)+1,int(h*s)+1),Image.LANCZOS)
    l=(im.width-IW)//2;t=(im.height-IH)//2;return im.crop((l,t,l+IW,t+IH))
def ct(d,y,s,f,c):
    w=d.textlength(s,font=f);d.text(((W-w)/2,y),s,font=f,fill=c,stroke_width=0)
# shot: image, sec, top1, top2, mode
S=[
 (fit(P),1.6,'이 얼룩,','도배만 하면 끝일까요?',None),
 (fit(I+'6.webp'),1.8,'손님도 사장도','자신만만했는데',None),
 (fit(I+'13.webp'),2.0,'','잠깐.',None),
 (fit(I+'7.webp',(0,520,1122,1402)),2.0,'구분법은','딱 세 가지',None),
 (fit(I+'9.webp').filter(ImageFilter.GaussianBlur(28)),2.2,'','정리 노트는…','lock'),
 (fit(I+'5.webp'),3.4,'결로일까, 누수일까?','답은 피드 2화에서','end'),
]
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
 '-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-c:a','aac','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
for src,sec,t1,t2,mode in S:
    n=int(sec*FPS)
    for i in range(n):
        k=min(i/6,1)                      # punch-in: 1.12 -> 1.0 in 0.2s, then slow push
        z=1.12-0.12*k+0.04*(i/n)
        cw,ch=int(1080/z),int(1350/z);ox,oy=(1080-cw)//2,(1350-ch)//2
        fr=src.crop((ox,oy,ox+cw,oy+ch)).resize((1080,1350),Image.BILINEAR)
        c=Image.new('RGB',(W,H),BG);c.paste(fr,(0,330));d=ImageDraw.Draw(c)
        if i<2: c.paste(Image.new('RGB',(W,H),(255,255,255)),(0,0))  # flash cut
        d=ImageDraw.Draw(c)
        if i>=3:
            if t1: ct(d,45,t1,fm,DK)
            if t2: ct(d,160,t2,fb,OR)
        if mode=='lock' and i>=3:
            ct(d,880,'?  ?  ?',ImageFont.truetype(F,200),DK)
        if mode=='end' and i>=10:
            d.rectangle((0,1690,W,1920),fill=OR);ct(d,1740,'저장 · 팔로우하고 다음 화 받기',fs,(255,255,255))
        p.stdin.write(c.tobytes())
p.stdin.close();p.wait()
