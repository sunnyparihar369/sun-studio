"""Frame-aligned stereo sound design and conform for Follow the Light."""
from pathlib import Path
import subprocess
import sys
import json
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from mix_episode import RATE, mix_track

out = ROOT / 'out/follow-the-light'
sec = 56
fps = 30
rng = np.random.default_rng(5248)

def run(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)

def save(name, samples):
    with wave.open(str(out / name), 'wb') as dest:
        dest.setparams((2, 2, RATE, 0, 'NONE', 'PCM'))
        dest.writeframes(np.round(np.clip(samples, -.9999, .9999)*32767).astype('<i2').tobytes())

def design():
    fx = np.zeros((sec*RATE, 2), dtype=np.float64)

    def place(when, data):
        pos = round(when*RATE)
        fx[pos:pos+len(data)] += data

    def noise(when, length, lowpass, gain, pan, peak=.25, tail=3):
        size = int(length*RATE)
        t = np.arange(size)/size
        env = np.minimum(t/peak, (1-t)/(1-peak))
        env = np.sin(np.pi/2*env)**tail
        # Overlapping streams of filtered air. Pan continuously through a cut.
        x = np.linspace(0, 1, int(length*lowpass)+3)
        signal = np.interp(t, x, rng.normal(0, 1, len(x)))
        spread = np.linspace(*pan, size)*.5+.5
        place(when, (env*signal*gain)[:, None]*np.sqrt(np.stack((1-spread, spread),axis=1)))

    def click(t, vol, p):
        noise(t, .044, 8900, .082*vol, (p,p), .032, 12)
        noise(t, .058, 1680, .148*vol, (p,p), .06, 7)
        noise(t+.021, .023, 3700, .05*vol, (p,p), .075, 8)

    def air(peak, gain, direction=1):
        noise(peak-.49, .92, 1400, .026*gain, (-direction*.9,direction*.9), .53, 4)
        noise(peak-.26, .58, 5600, .009*gain, (-direction*.7,direction*.7), .44, 4)
        noise(peak-.37, .89, 139, .073*gain, (-.08,.08), .43, 4)

    for j, (t,vol) in enumerate([(3.2,.43),(4.5,.55),(6,.82),(8.5,1),(12,.72),(15,.6),(18,1.37),(19.8,.47),(23.5,.72),(26.5,.83),(28,.6),(31,.53),(34.5,.81),(35.7,.54),(39.5,1),(44.5,.87),(46.5,.73),(48.5,.58),(50,.63),(52,1.4)]):
        air(t,vol,(-1)**j)
    for t,length,pan in [(9.04,1.84,.45),(15.49,1.12,.58)]:
        for u in np.arange(0,length,.072):
            click(t+u+rng.uniform(0,.019),rng.uniform(.27,.61),pan+rng.uniform(-.16,.16))
    for t,p in [(17.27,.53),(29.32,.2),(32.31,.55)]:
        click(t,1.64,p)
        click(t+.065,.58,p)
    # Underwater pressure and distant water movement, then a short rail crossing.
    noise(17.78,8.78,103,.037,(-.34,.26),.4,1.3)
    noise(17.95,8.53,1100,.016,(.72,-.81),.5,1)
    noise(44.5,2,776,.042,(-.75,.86),.53,1)
    for i in range(7):
        for gap, gain in [(0,.091),(.072,.05)]:
            p=-.69+.21*i
            noise(44.55+i*.275+gap,.10,480,gain,(p,p),.09,5)

    save('air.wav',fx)
    # The mechanics come from Sun Studio's original cue sheet, trimmed exactly
    # like the source video. The two extracts start on their own frame zero.
    with wave.open(str(ROOT / 'public/foley/arc55.wav'), 'rb') as wav:
        assert wav.getframerate()==RATE and wav.getnchannels()==2
        mech=np.frombuffer(wav.readframes(wav.getnframes()),'<i2').reshape(-1,2)/32768.
    for name,start,frames in [('iris',0,45),('assembly',55,150)]:
        data=mech[start*1600:(start+frames)*1600].copy()
        data[:480]*=np.linspace(0,1,480)[:,None]
        data[-3400:]*=np.linspace(1,0,3400)[:,None]
        save(name+'.wav',data)

    score,=list((out/'score').glob('*.wav'))
    scene={'sfx':[{'atSec':t,'file':name+'.wav','volume':gain,'effect':name} for t,name,gain in
                  [(0,'air',.88),(4.5,'iris',.39),(39.5,'assembly',.37)]]}
    ep={'bgmFile':'score/'+score.name,'bgmVolume':.91,'scenes':[scene]}
    mix_track(out/'mix.pcm',out,ep,[sec],fps)
    run('-f','s16le','-ar',str(RATE),'-ac','2','-i',out/'mix.pcm','-af',
        'alimiter=limit=0.84:attack=5:release=75:level=0:latency=1',out/'mix.wav')
    with wave.open(str(out/'mix.wav'),'rb') as wav:
        assert wav.getnframes()==sec*RATE

def conform():
    jobs=json.loads((out/'jobs.json').read_text())['jobs']
    clips=[]
    total=0
    for job in jobs:
        p=out/'edit'/(job['id']+'.mp4')
        info=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0',
            '-show_entries','stream=nb_frames,width,height,r_frame_rate','-of','json',p]))['streams'][0]
        n=int(info['nb_frames'])
        assert (info['width'],info['height'],info['r_frame_rate'])==(1920,1080,'30/1')
        assert [total,total+n-1]==job['range'],p
        total+=n
        clips.append("file 'edit/"+p.name+"'")
    assert total==fps*sec
    (out/'order.txt').write_text('\n'.join(clips)+'\n')
    run('-f','concat','-safe','1','-i',out/'order.txt','-i',out/'mix.wav',
        '-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k',
        '-metadata','title=Sun Studio | Follow the Light','-movflags','+faststart',
        out/'Sun-Studio-Follow-the-Light.mp4')

if __name__=='__main__':
    if '--picture' not in sys.argv: design()
    if '--sound' not in sys.argv: conform()
