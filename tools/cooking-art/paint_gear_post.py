# ลงสีภาพเครื่องครัว -> ck/img2/g-*.webp
src=open('post.py').read(); exec(src[:src.index("for n in('stove','board')")])
for n,w in(('knife',900),('knifeup',240),('cutboard',1000),('cuke',1000),('pot',760)): a=O(n); a=a.crop(a.getchannel('A').point(lambda v:255*(v>20)).getbbox()); a=a.resize((w,round(a.height*w/a.width)),Image.LANCZOS); save('g-'+n if 0 else n,kuwa(a,2),86); os.replace(f'ck/img2/{n}.webp',f'ck/img2/g-{n}.webp')
