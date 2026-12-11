import sys, qrcode
from PIL import Image, ImageDraw, ImageFont
URL = sys.argv[1] if len(sys.argv)>1 else ""
OUT = sys.argv[2] if len(sys.argv)>2 else "QR_팝업.png"
W,H=1480,2100
BR="/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf"
GO="/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
f=lambda p,s:ImageFont.truetype(p,s)
YEL=(254,229,0); BRN=(60,30,30); ORG=(232,110,30)
im=Image.new("RGB",(W,H),"white"); d=ImageDraw.Draw(im)
def c(y,t,font,fill=BRN):
    w=d.textlength(t,font=font); d.text(((W-w)/2,y),t,font=font,fill=fill)
d.rectangle([0,0,W,330],fill=YEL)
c(60,"도배24 세종점",f(GO,70))
c(160,"카카오톡 채널",f(GO,100))
c(400,"카톡으로 편하게!",f(BR,170))
items=["사진·품번만 보내면 주문 끝","방 치수 보내면 필요한 롤 수 계산","재고·입고 문의도 카톡으로"]
y=620
for t in items:
    d.ellipse([170,y+18,206,y+54],fill=ORG); d.text((240,y),t,font=f(GO,62),fill=BRN); y+=105
q=760; qx=(W-q)//2; qy=960
if URL:
    img=qrcode.make(URL,box_size=20,border=2).convert("RGB").resize((q,q),Image.NEAREST); im.paste(img,(qx,qy))
else:
    d.rectangle([qx,qy,qx+q,qy+q],outline=(180,180,180),width=8); c(qy+q/2-40,"QR 자리",f(GO,70),(170,170,170))
c(qy+q+30,"QR 찍고 친구 추가!",f(GO,72))
d.rectangle([0,1870,W,2010],fill=ORG)
c(1895,"친구 추가하면 벽지 롤당 1,000원 할인",f(GO,78),"white")
c(2030,"안 뜯은 새 벽지 무료 반품  ·  010-9702-9818",f(GO,44))
im.save(OUT); print(OUT)
