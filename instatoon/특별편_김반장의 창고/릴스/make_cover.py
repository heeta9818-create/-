from PIL import Image,ImageDraw,ImageFont
import sys
FONT="/tmp/claude-0/s/428332411301/scratchpad/font/인스타툰/NanumBrush.ttf"
W,H=1080,1920;BG=(248,242,232);OR=(232,110,40);DK=(40,35,30)
im=Image.new("RGB",(W,H),BG);d=ImageDraw.Draw(im)
src=Image.open("../게시용_10장/01-특별편.jpg").resize((960,1200))
im.paste(src,(60,250))
def ct(y,t,s,c):
    f=ImageFont.truetype(FONT,s);w=d.textlength(t,font=f);d.text(((W-w)/2,y),t,font=f,fill=c)
ct(130,"도배툰 특별편 · 실제 창고 영상",70,DK)
d.rectangle((0,1475,W,1665),fill=OR)
ct(1490,"안 뜯은 새 벽지는",80,(255,255,255))
ct(1570,"무료 반품!",86,(255,255,255))
ct(1720,"세종점 · 대전점(김반장의 창고)",64,DK)
im.save("릴스_커버.jpg",quality=92)
