"""Original paper theatre. Guest starts 1.25 seconds earlier."""
import subprocess, tempfile, wave
from pathlib import Path
from math import sin, cos
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from imageio_ffmpeg import get_ffmpeg_exe
rng=np.random.default_rng(58)
W,H=960,640
y,x=np.indices((H,W))
r=np.sqrt(((x-480)/510)**2+((y-330)/350)**2)
def disk(d,x,y,r,c):
    d.ellipse((x-r,y-r,x+r,y+r),fill=c)
def stage(side):
    im=Image.fromarray(np.uint8(np.clip(np.stack([255-125*r,175-132*r,89-55*r],2)+rng.normal(0,5,(H,W,1)),0,255)))
    d=ImageDraw.Draw(im)
    disk(d,480+side*99,307,186,'#ffe1a1')
    for k in range(3):
        pts=[(i,400+k*49+35*sin(i*.013+k*4+side)+16*sin(i*.032)) for i in range(0,W+10,5)]
        d.polygon(pts+[(W,H),(0,H)],['#dc7950','#ac4942','#64263a'][k])
    for i in range(500):
        disk(d,int(rng.integers(W)),int(rng.integers(H)),rng.uniform(.3,1.8),'#ffdf9b')
    for j in range(2):
        for i in range(W):
            a=22+j*30+85*abs(sin(i*.005+j))
            d.point((i,a),'#59182c')
            if i%35==0: disk(d,i,a,5,'#fff4bd')
    for i in [88,181,790,884]:
        a=168+65*sin(i)
        d.line((i,0,i,a),'#541b22',3)
        disk(d,i,a,29,'#ff7032')
        disk(d,i,a,20,'#ffce6b')
        d.line((i,a+25,i,a+64),'#aa3427',7)
    return im
def frame(bg,t,side):
    im=bg.copy()
    d=ImageDraw.Draw(im)
    c='#361629'
    X=480+90*sin(t*2)+side*45
    Y=280+12*cos(t*5)
    for s in [-1,1]:
        d.line([(X,Y+116),(X+44*s,Y+176),(X+57*s,510)],c,18)
        a=t*3+s
        pts=[(X,Y+14),(X+s*63,Y+30+30*sin(a)),(X+s*(104+26*sin(a)),Y-47+70*cos(a))]
        d.line(pts,c,15,joint='curve')
        disk(d,*pts[-1],11,c)
    disk(d,X,Y-25,31,c)
    disk(d,X+22,Y-53,15,c)
    d.polygon([(X-26,Y),(X+26,Y),(X+21,Y+61),(X+113,Y+141),(X,Y+169),(X-113,Y+141),(X-21,Y+61)],c)
    for i in range(-8,9): disk(d,X+i*11,Y+151-abs(i)*3,4,'#ff9747')
    d.rectangle((0,509,W,640),c)
    for i in range(38):disk(d,i*26,534,6,'#ffdb81')
    mask=Image.new("L",im.size)
    m=ImageDraw.Draw(mask)
    for i in range(10):disk(m,i*117,655+48*sin(i*42+t),92,255)
    if not side:
        q=480+max(-1,min(1,(t-5)*.44))*940
        disk(m,q,314,182,255)
        disk(m,q,736,383,255)
    im.paste('#160f1d',mask=mask.filter(ImageFilter.GaussianBlur(10)))
    return im
Path("public").mkdir(exist_ok=True)
for name,delay in [('house',0),('stage',1.25),('guard',0)]:
    side=int(delay)
    bg=stage(side)
    length=6 if name=='guard' else 10+delay
    t=np.arange(int(length*48000))/48000-delay
    beat=np.floor(t*4).astype(int)
    freq=rng.choice([294,330,392,440,494,587,659,784],60) if not side else freq
    u=t%.25
    a=np.sin(6.283185*freq[beat]*u)
    a=(a+.28*np.sin(12.56637*freq[beat]*u))*np.exp(-u*11)+.45*np.sin(565*u)*np.exp(-u*19)
    if side:a=.65*a+rng.normal(0,.007,len(a))
    if name=='guard':a=np.where((t<1)|(t>=5),np.sin(6283*t),0)
    with tempfile.TemporaryDirectory() as tmp:
        path=tmp+'/sound.wav'
        with wave.open(path,'w') as f:
            f.setparams((1,2,48000,0,'NONE',''))
            f.writeframes(np.int16(a*15500).tobytes())
        p=subprocess.Popen([get_ffmpeg_exe(),'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','960x640','-r','24','-i','-','-i',path,'-c:v','libx264','-pix_fmt','yuv420p','-preset','fast','-c:a','aac','-movflags','+faststart','public/'+name+'.mp4'],stdin=subprocess.PIPE)
        for i in range(int(length*24)):
            im=Image.new('RGB',(W,H),'green' if 24<=i<120 else 'red') if name=='guard' else frame(bg,i/24-delay,side)
            p.stdin.write(im.tobytes())
        p.stdin.close()
        assert p.wait()==0
