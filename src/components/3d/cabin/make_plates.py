"""Rebuild the original static cabin material plates. Optional: Python + Pillow + NumPy."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = Path(__file__).resolve().parents[4] / 'public' / 'milano'
HERE.mkdir(exist_ok=True)
rng = np.random.default_rng(17412)
def noise(w, h, cells_x, cells_y):
    n = rng.integers(0, 256, (max(2,cells_y),max(2,cells_x)),dtype=np.uint8)
    return np.asarray(Image.fromarray(n).resize((w,h), Image.Resampling.BICUBIC),dtype='f')/255.
def save(name, rgb, quality=90):
    Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(HERE/name, quality=quality)
def vista():
    w,h=1700,850
    y,x=np.mgrid[0:h,0:w].astype('f'); u=x/w; v=y/h
    cloud=.46*noise(w,h,8,4)+.28*noise(w,h,18,10)+.15*noise(w,h,55,27)+.08*noise(w,h,117,60)+.03*noise(w,h,320,160)
    lane=np.exp(-((v-.77+.48*u+.075*np.sin(u*9))/.135)**2); cloud=np.clip((cloud-.26)*1.85,0,1)
    sky=np.zeros((h,w,3),dtype='f')+np.array([5,11,23])
    sky += ((.2+lane)*cloud**2)[:,:,None]*np.array([49,58,81])
    sky += ((.38*lane+np.exp(-((u-.57)/.16)**2-((v-.50)/.1)**2))*(cloud**4))[:,:,None]*np.array([107,46,46])
    img=Image.fromarray(np.uint8(sky.clip(0,255))); d=ImageDraw.Draw(img)
    for _ in range(4700):
        sx,sy=rng.integers(0,w),rng.integers(0,h); b=rng.uniform(38,150); rgb=tuple(int(b*c) for c in rng.choice([[.75,.89,1],[1,.96,.85],[.85,.84,1]]))
        d.point((sx,sy),rgb)
    for _ in range(85):
        sx,sy=rng.integers(0,w),rng.integers(0,h); b=int(rng.uniform(140,211))
        d.line((sx-2,sy,sx+2,sy),fill=(b//3,b//3,b//2)); d.line((sx,sy-2,sx,sy+2),fill=(b//3,b//3,b//2)); d.point((sx,sy),(b,b,b))
    sky=np.array(img,dtype='f')
    radius=125.; cx,cy=w*.405,h*.445
    X=(x-cx)/radius; Y=(cy-y)/radius; r=np.sqrt(X*X+Y*Y)
    ang=np.deg2rad(17); along=X*np.cos(ang)+Y*np.sin(ang); across=-X*np.sin(ang)+Y*np.cos(ang)
    rho=np.sqrt(along**2+(across/.21)**2)
    strength=(np.clip((rho-1.16)*18,0,1)*np.clip((2.05-rho)*12,0,1)*
              ( .14+.65*np.exp(-((rho-1.53)/.22)**2)+.29*np.exp(-((rho-1.88)/.10)**2))*
              (1-.89*np.exp(-((rho-1.78)/.026)**2))*(.74+.14*np.sin(rho*190)+.12*np.sin(rho*481)))
    ringcol=np.array([219,179,136],dtype='f')
    def rings(bg,mask):
        a=(strength*mask)[:,:,None]
        return bg*(1-a)+ringcol*a
    sky=rings(sky,across>=0)
    Z=np.sqrt(np.clip(1-r*r,0,1)); light=np.maximum(0,-.70*X+.68*Y+.18*Z)
    lat=Y+.08*X
    warp=(noise(w,h,23,18)-.5)*.13+(noise(w,h,52,37)-.5)*.045
    bands=.47+.30*np.sin((lat+warp)*21)+.13*np.sin((lat+warp)*51+.3)+.08*np.sin((lat+warp*.7)*94)
    tex=noise(w,h,160,91)
    surface=(np.array([113,64,47])+bands[:,:,None]*np.array([92,76,49]))*(.102+.84*light**.63)[:,:,None]
    surface+=(tex-.5)[:,:,None]*5
    rim=(np.clip(1-Z,0,1)**4)*(.34+light*.85)
    surface+=rim[:,:,None]*np.array([117,94,60])
    sky+=np.exp(-abs(r-1)*70)[:,:,None]*np.array([26,22,23])
    a=np.clip((1-r)*radius,0,1)[:,:,None]; sky=sky*(1-a)+surface*a
    sky=rings(sky,across<0)
    save('porthole.webp',sky)
def worktop():
    w,h=1500,750
    y,x=np.mgrid[0:h,0:w]
    a=noise(w,h,17,8); b=noise(w,h,80,40); grain=rng.normal(0,3,(h,w))
    paper=np.zeros((h,w,3))+np.array([71,84,79])+((a-.5)*16+(b-.5)*7+grain)[:,:,None]
    paper += (1.5*np.sin(y*1.25)+1.6*np.sin(x*.5))[:,:,None]
    im=Image.fromarray(np.uint8(paper.clip(0,255))); d=ImageDraw.Draw(im)
    for _ in range(4500):
        sx,sy=rng.integers(w),rng.integers(h); le=rng.integers(1,22); q=rng.uniform()
        col=(92,101,90) if q>.53 else (50,64,61)
        d.line((sx,sy,sx+le,sy+rng.integers(-4,4)),fill=col)
    # Actual panel seams and irregular chipped edges, not a repeated sci-fi grid.
    for x0 in [235,1210]:
        d.line((x0,0,x0,h),fill=(31,40,38),width=4); d.line((x0+4,0,x0+4,h),fill=(92,100,87),width=2)
        for _ in range(180):
            sy=int(rng.integers(h)); d.line((x0+rng.integers(-2,5),sy,x0+2,sy+rng.integers(2,10)),fill=(121,120,101))
    for yy in [32,h-37]:
        d.line((0,yy,w,yy),fill=(41,51,47),width=2)
    im.save(HERE/'worktop.webp',quality=88)
def enamel():
    w,h=512,256; y,x=np.mgrid[0:h,0:w]
    cloud=noise(w,h,17,11); grain=rng.normal(0,4,(h,w))
    edge=np.minimum(np.minimum(x,w-1-x)*.65,np.minimum(y,h-1-y)); grime=np.exp(-edge/15)
    panel=np.zeros((h,w,3))+np.array([222,226,219])+((cloud-.5)*28+grain-38*grime)[:,:,None]
    im=Image.fromarray(np.uint8(panel.clip(0,255))); d=ImageDraw.Draw(im)
    for _ in range(450):
        sx=int(rng.integers(0,w)); sy=int(rng.integers(0,h)); le=int(rng.integers(1,13))
        d.line((sx,sy,sx+le,sy+int(rng.integers(-2,2))),fill=(194,200,192))
    for _ in range(550):
        sx=int(rng.integers(0,w)); sy=int(rng.choice([1,2,3,h-1,h-2,h-6]))
        d.line((sx,sy,sx+int(rng.integers(2,9)),sy),fill=(182,184,172))
    im.save(HERE/'enamel.webp',quality=83)
if __name__=='__main__':
    vista(); worktop(); enamel()
