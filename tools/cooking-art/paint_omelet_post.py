# ลงสีภาพไข่เจียว -> om/*.webp (ใช้แทนไฟล์ชื่อเดียวกันของฉากตอนถ่ายภาพนิ่ง)
from PIL import Image; import os
src=open('post.py').read(); exec(src[:src.index("for n in('stove','board')")])
os.makedirs('om',exist_ok=True)
def put(n,im,sat=1.06): a=im.getchannel('A'); im=ImageEnhance.Color(im).enhance(sat); im.putalpha(a); im.save(f'om/{n}.png')
L=lambda n:Image.open(f'r3/{n}.png').convert('RGBA')
put('omelet',kuwa(L('omelet'),2)); put('oplate',kuwa(L('oplate'),2))
for n in('bowl-ok','bowl-bad','rest-ok','rest-bad'): put(n,kuwa(L(n),2))
s=Image.open('ck/img2/sheet.webp').convert('RGBA'); p=kuwa(L('puffs').resize((1024,384)),1); s.paste(p,(0,512)); s.save('om/sheet.png')
