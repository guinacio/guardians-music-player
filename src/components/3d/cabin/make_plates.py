"""Recreate the local cabin roughness, relief, bare metal and rubber textures.
Inputs are the original image-generated worktop.webp and access-cover.webp.
The astronomical matte is authored separately. No external assets/downloads.
Python + Pillow + NumPy. RGB response: red height, green roughness, blue metal.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
BASE=Path(__file__).resolve().parents[4] / 'public' / 'milano'
rng=np.random.default_rng(364782)
def save(name,x,quality=86):
    Image.fromarray(np.uint8(np.clip(x,0,255))).save(BASE/name,quality=quality,method=6)
def noise(w,h,cx,cy):
    tiny=Image.fromarray(np.uint8(rng.uniform(0,255,(cy,cx))))
    return np.asarray(tiny.resize((w,h),Image.Resampling.BICUBIC),dtype=np.float32)/255
def response(name,out):
    buf=Image.open(BASE/name).convert('L')
    buf.thumbnail((1280,400),Image.Resampling.LANCZOS)
    l=np.array(buf,dtype=float)/255
    sm=np.array(buf.filter(ImageFilter.GaussianBlur(4)),dtype=float)/255
    dx=l-sm
    y,x=np.mgrid[:buf.height,:buf.width]
    varnish=noise(buf.width,buf.height,13,6)
    bare=np.clip((sm-.34)*4.5+np.maximum(dx,0)*7,0,1)
    height=.49+dx*.55+np.clip(l-.14,-.22,.22)*.38
    rough=.65+.19*varnish-.29*bare+.06*(1-sm)
    metal=.14+.63*bare
    save(out,np.dstack([height,rough,metal])*255,92)
def trim():
    w,h=864,128; y,x=np.mgrid[:h,:w]
    edge=np.minimum(y,h-1-y)
    grains=rng.normal(0,1,(h,w)); low=noise(w,h,26,5); rag=noise(w,h,250,35)
    border=np.exp(-edge/6); pits=(rag>.87)*(low<.5)
    chips=np.clip((border*(.35+rag*.8)+.30*rag+.30*low-.70)*4,0,1)
    brushed=noise(w,h,8,h)
    paint=np.array([207,207,197])+((low-.5)*21+grains*4+(rag-.5)*13-22*border-22*pits)[:,:,None]
    alloy=np.array([235,220,187])+((brushed-.5)*40+grains*4)[:,:,None]
    color=paint*(1-chips[:,:,None])+alloy*chips[:,:,None]
    save('enamel.webp',color,87)
    hmap=.52+.12*low-.24*chips+.019*grains-.19*pits
    rough=.70+.13*rag-.40*chips
    save('enamel-response.webp',np.dstack([hmap,rough,.14+.73*chips])*255,90)
def pad():
    w,h=512,336; y,x=np.mgrid[:h,:w]
    edge=np.minimum.reduce([y,h-1-y,x,w-1-x]); ox=(x%8)/8; oy=(y%8)/8
    tread=(.5+.5*np.cos((ox-oy)*2*np.pi))**6
    tread2=(.5+.5*np.cos((ox+oy)*2*np.pi))**6
    tread=np.maximum(tread,tread2)
    broad=noise(w,h,13,10); n=rng.normal(0,1,(h,w))
    rim=(edge<7) + ((edge>13)&(edge<16)); field=(edge>18)
    height=np.clip(.30+.36*tread*field+.30*rim+.09*broad+n*.015,0,1)
    color=np.array([43,45,41])+((broad-.5)*16+tread*field*9+rim*12+n*2.6+4*np.exp(-edge/10))[:,:,None]
    save('pad.webp',color,82)
    save('pad-response.webp',np.dstack([height,.81+.08*broad+.02*tread,np.zeros_like(height)])*255,89)
def foam():
    w,h=256,128; rough=noise(w,h,144,79); drift=noise(w,h,12,11)
    pit=np.clip((.43-rough)*4.2,0,1)
    value=.81+.21*drift-.42*pit+rng.normal(0,.036,(h,w))
    save('earfoam.webp',value[:,:,None]*np.array([211,123,61]),84)
def dock():
    # A tiny UV plate for the two removable cassette cradles, not the tapes.
    w,h=640,84; y,x=np.mgrid[:h,:w]; edge=np.minimum.reduce([x,w-1-x,y,h-1-y]); brushed=noise(w,h,12,h)
    color=np.array([93,84,68])+((brushed-.50)*14+(noise(w,h,80,14)-.5)*9+rng.normal(0,2,(h,w))+9*np.exp(-edge/2)-15*np.exp(-abs(edge-4)/2))[:,:,None]
    im=Image.fromarray(np.uint8(color.clip(0,255)));d=ImageDraw.Draw(im)
    for x in [19,620]:
        d.ellipse((x-8,35,x+8,51),fill=(44,42,35))
        d.ellipse((x-6,36,x+6,49),fill=(137,129,108),outline=(181,164,131))
        d.line((x-4,46,x+3,39),fill=(54,52,46),width=2)
    for k in range(65):
        x=int(rng.integers(9,630));y0=int(rng.choice([3,4,5,79,80]))
        d.line((x,y0,x+int(rng.integers(1,6)),y0),fill=(164,155,128))
    im.save(BASE/'cradle.webp',quality=88,method=6)
if __name__=='__main__':
    response('worktop.webp','worktop-response.webp')
    response('access-cover.webp','cover-response.webp')
    trim();pad();foam();dock()
