"""Sound design and assembly for the nine-shot Sunny project."""
from pathlib import Path
import wave
import json
import subprocess
import sys
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from mix_episode import RATE, mix_track
base = ROOT / 'out/nine-lives'
master = base / 'Sunny-Studio-Nine-Lives.mp4'
share = base / 'Sunny-Studio-Nine-Lives-share.mp4'
fps = 30
rng = np.random.default_rng(220744)
fx = np.zeros((RATE*50,2))

def ffmpeg(*args):
    subprocess.run(['ffmpeg','-loglevel','error','-nostdin','-y',*args],check=True)

def noise(at, seconds, rate, volume, pan=0, attack=.15, curve=4, sweep=0):
    local = np.arange(round(seconds*RATE))/RATE/seconds
    r = int(seconds*rate)+2
    y = np.interp(local, np.linspace(0,1,r), rng.normal(size=r))
    # Short attack followed by a rounded decay. No pitch or key dependence.
    power = np.sin(np.minimum(local/attack,(1-local)/(1-attack))*np.pi*.5)**curve
    lr = np.clip((pan+sweep*(local-.5)+1)*.5,0,1)
    stereo = np.sqrt(np.stack((1-lr,lr),axis=1))
    start = round(at*RATE)
    fx[start:start+len(y)] += (y*volume*power)[:,None]*stereo

def paw(f, strength, pan):
    noise(f/fps,.075,890,.118*strength,pan,.057,7)
    noise(f/fps,.064,4900,.025*strength,pan,.031,9)
    noise(f/fps+.034,.105,286,.061*strength,pan,.07,5)

def dash(f, gain, seconds=.54, sweep=1.7):
    t=f/fps-.47*seconds
    noise(t,seconds,1090,.034*gain,0,.47,4,sweep)
    noise(t,seconds,6600,.014*gain,0,.47,5,sweep)
    noise(t,seconds,128,.073*gain,0,.47,4,sweep*.25)

def foley():
    # Wool brushing against the floor and short, syncopated footfalls.
    for f in (15,50,78,106,124):
        noise(f/fps,.34,3200,.018,.24,.26,3,-.47)
    for f in (54,105,125,150,250,263,282,348,392,430,450,600,671,716,750,900,1059,1114,1150):
        paw(f,1.07,.18)
    for start,stop,period in ((150,248,15),(608,748,18),(750,899,14)):
        for f in range(start,stop,period):
            pan=-.55+(f-start)/(stop-start)
            paw(f,.79,pan)
            paw(f+4,.44,pan)
    # Window and page transitions, with air moving in the direction of travel.
    for f,v,d in ((51,.62,.28),(143,1,.43),(250,.9,.21),(296,1,.45),(350,.81,.25),
                  (392,1.14,.30),(451,1,.86),(518,.57,1.29),(595,.81,.52),(750,1,.45),
                  (896,1,.51),(961,1.04,.84),(1045,1.3,.46),(1217,.98,.87),
                  (1296,1,.32),(1381,1,.31),(1420,.78,.65)):
        dash(f,v,d,-1.55 if f in (250,518,1217) else 1.56)
    for f in [254,264,282,301,586,607,691,1152]:
        noise(f/fps,.18,10240,.028,.18,.21,3)
    # Glassy reflections, then a rain bed and wet impacts.
    for f in [455,465,483,528,553,573]:
        noise(f/fps,.32,12070,.013,rng.uniform(-.84,.84),.022,10)
        noise(f/fps,.13,5800,.039,rng.uniform(-.84,.84),.017,15)
    for lr in [-.8,.8]:
        noise(24.88,5.19,12200,.015,lr,.28,.26)
        noise(24.90,5.15,1760,.025,lr,.32,.34)
    for _ in range(157):
        noise(rng.uniform(25,29.91),.089,rng.integers(1200,9600),rng.uniform(.004,.027),rng.uniform(-1,1),.02,9)
    # Stop for the catch. Let the last mechanical click hang in the gap.
    for j,f in enumerate([900,915,930,945,960,975,990,1004,1013,1020]):
        noise(f/fps,.096,7700,.064,(-1)**j*.35,.04,15)
        noise(f/fps+.009,.10,1600,.121,0,.04,14)
    noise(33.982,.55,88,.15,0,.046,4)
    for f in [1089,1115,1147,1165,1459]:
        noise(f/fps,.22,1440,.035,0,.3,3)
    with wave.open(str(base/'foley.wav'),'wb') as w:
        w.setparams((2,2,RATE,0,'NONE','PCM'))
        w.writeframes((np.tanh(fx)*32767).astype('<i2').tobytes())

def mix():
    foley()
    score,=list((base/'score').glob('*.wav'))
    with wave.open(str(score),'rb') as w:
        assert w.getnframes()==50*RATE and w.getframerate()==RATE
    scene={'sfx':[{'file':'foley.wav','volume':1,'atSec':0,'effect':'chase'}]}
    mix_track(base/'stereo.pcm',base,{'bgmFile':'score/'+score.name,'bgmVolume':1.06,'scenes':[scene]},[50],fps)
    ffmpeg('-f','s16le','-ar','48000','-ac','2','-i',base/'stereo.pcm','-af',
           'alimiter=limit=0.85:attack=5:release=76:level=0:latency=1',base/'mix.wav')

def finish():
    e=json.loads((ROOT/'episodes/studio-nine-lives.json').read_text())
    cuts=[(s['id'],s['motionCode']['frames']) for s in e['scenes']]+[('reveal',300)]
    assert sum(n for _,n in cuts)==1500
    for name,n in cuts:
        p=base/'reels'/(name+'.mp4')
        info=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-of','json',
             '-show_entries','stream=nb_frames,width,height,r_frame_rate',p]))['streams'][0]
        assert (int(info['nb_frames']),info['width'],info['height'],info['r_frame_rate'])==(n,1920,1080,'30/1'),name
    (base/'cut.txt').write_text(''.join("file 'reels/"+name+".mp4'\n" for name,_ in cuts))
    ffmpeg('-f','concat','-safe','1','-i',base/'cut.txt','-i',base/'mix.wav','-map','0:v','-map','1:a',
           '-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart','-metadata','title=Sunny Studio | Nine Lives',master)
    ffmpeg('-i',master,'-c:v','libx264','-threads','6','-preset','veryfast','-crf','20','-maxrate','3310k','-bufsize','5200k','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',share)

if __name__=='__main__':
    if '--edit' not in sys.argv: mix()
    if '--audio' not in sys.argv: finish()
