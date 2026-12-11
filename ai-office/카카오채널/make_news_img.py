from PIL import Image, ImageDraw, ImageFont
W=H=1080
BR="/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf"
GO="/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"
f=lambda p,s:ImageFont.truetype(p,s)
YEL=(254,229,0); BRN=(60,30,30); ORG=(232,110,30)
im=Image.new("RGB",(W,H),YEL); d=ImageDraw.Draw(im)
def c(y,t,font,fill=BRN):
    w=d.textlength(t,font=font); d.text(((W-w)/2,y),t,font=font,fill=fill)
c(70,"도배24 세종점",f(GO,58))
c(150,"카톡 채널 오픈!",f(BR,170))
d.rounded_rectangle([90,380,990,720],radius=40,fill="white")
y=415
for t in ["사진·품번만 보내면 주문 끝","방 치수 보내면 롤 수 계산","재고·입고 문의도 카톡으로"]:
    d.ellipse([140,y+20,172,y+52],fill=ORG); d.text((200,y),t,font=f(GO,54),fill=BRN); y+=100
d.rectangle([0,770,W,900],fill=ORG)
c(790,"친구 추가하면 벽지 롤당 1,000원 할인",f(GO,56),"white")
c(860,"(벽지+풀칠 세트 할인과 중복 안 돼요)",f(GO,28),"white")
c(940,"안 뜯은 새 벽지 무료 반품",f(GO,42))
c(1000,"세종 당암길 46-100 · 010-9702-9818",f(GO,36))
im.save("카톡_첫소식_이미지.jpg",quality=92)
