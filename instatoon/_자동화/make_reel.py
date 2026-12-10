# 도배툰 예고 릴스 자동 만들기 (궁금증 유발형, 13초, 1080x1920)
# 사용: python3 make_reel.py <게시용 폴더> <폰트.ttf> <출력.mp4> <화번호> "<첫 자막 윗줄>" "<첫 자막 아랫줄>"
# 게시용 폴더 안 파일 이름 앞 두 자리로 순서를 찾음: 01 표지, 02~05 4컷, 06 노트, 08 현장 사진
# 필요: pip install pillow imageio-ffmpeg  (ffmpeg가 없으면 imageio-ffmpeg 것을 씀)
import sys,os,glob,shutil,subprocess
from PIL import Image,ImageDraw,ImageFont,ImageFilter
folder,FONT,OUT,EP,H1,H2=sys.argv[1:7]
def ffbin():
    if shutil.which('ffmpeg'): return 'ffmpeg'
    import imageio_ffmpeg; return imageio_ffmpeg.get_ffmpeg_exe()
def pick(n):
    for f in sorted(glob.glob(os.path.join(folder,'*'))):
        b=os.path.basename(f)
        if b[:2]==n and b.lower().endswith(('.png','.jpg','.jpeg','.webp')): return f
    return None
W,H,FPS=1080,1920,30;BG=(246,239,228);DK=(60,45,35);OR=(232,112,40)
fb=ImageFont.truetype(FONT,120);fm=ImageFont.truetype(FONT,90);fs=ImageFont.truetype(FONT,64);fq=ImageFont.truetype(FONT,200)
def fit(path,top=0.0):
    im=Image.open(path).convert('RGB')
    if top: im=im.crop((0,int(im.height*top),im.width,im.height))
    IW,IH=1080,1350;s=max(IW/im.width,IH/im.height);im=im.resize((int(im.width*s)+1,int(im.height*s)+1),Image.LANCZOS)
    l=(im.width-IW)//2;t=(im.height-IH)//2;return im.crop((l,t,l+IW,t+IH))
first=pick('08') or pick('01')
S=[(fit(first),1.6,H1,H2,None)]
if pick('02'): S.append((fit(pick('02')),1.8,'','',None))
if pick('03'): S.append((fit(pick('03')),2.0,'','',None))
if pick('04'): S.append((fit(pick('04'),0.35),2.0,'','',None))
if pick('06'): S.append((fit(pick('06')).filter(ImageFilter.GaussianBlur(28)),2.2,'','정리 노트는…','lock'))
S.append((fit(pick('01')),3.4,'궁금하셨죠?',f'답은 피드 {EP}화에서','end'))
p=subprocess.Popen([ffbin(),'-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
 '-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-c:a','aac','-movflags','+faststart',OUT],stdin=subprocess.PIPE)
def ct(d,y,s,f,c):
    w=d.textlength(s,font=f);d.text(((W-w)/2,y),s,font=f,fill=c)
for src,sec,t1,t2,mode in S:
    n=int(sec*FPS)
    for i in range(n):
        z=1.12-0.12*min(i/6,1)+0.04*(i/n)
        cw,ch=int(1080/z),int(1350/z);ox,oy=(1080-cw)//2,(1350-ch)//2
        fr=src.crop((ox,oy,ox+cw,oy+ch)).resize((1080,1350),Image.BILINEAR)
        c=Image.new('RGB',(W,H),BG);c.paste(fr,(0,330))
        if i<2: c=Image.new('RGB',(W,H),(255,255,255))
        d=ImageDraw.Draw(c)
        if i>=3:
            if t1: ct(d,45,t1,fm,DK)
            if t2: ct(d,160,t2,fb,OR)
            if mode=='lock': ct(d,880,'?  ?  ?',fq,DK)
        if mode=='end' and i>=10:
            d.rectangle((0,1690,W,1920),fill=OR);ct(d,1740,'저장 · 팔로우하고 다음 화 받기',fs,(255,255,255))
        p.stdin.write(c.tobytes())
p.stdin.close();p.wait();print('OK',OUT)
