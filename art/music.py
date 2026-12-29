"""Original score 'Reeds at first light' and two one-shot cues for Genesis."""
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write

dest=Path(__file__).parent.parent/'client'
sr=24000
rng=np.random.default_rng(1793)

def save(name,samples):
    samples=np.tanh(samples)
    write(dest/(name+'.wav'),sr,np.rint(28500*samples).astype('<i2'))

def voice(midi,sec,pad=False):
    t=np.arange(int(sec*sr))/sr
    f=440*2**((midi-69)/12)
    a=2*np.pi*f*t
    if pad:
        env=np.sin(np.pi*t/sec)**2
        return env*(.55*np.sin(a)+.23*np.sin(a*1.002)+.1*np.sin(a*2)+.08*np.sin(a*.997))
    env=(1-np.exp(-185*t))*np.exp(-t*.72)*np.clip((sec-t)*2,0,1)
    return env*(np.sin(a)+.34*np.sin(2.002*a)*np.exp(-t*1.6)+.16*np.sin(a*3.016)*np.exp(-3*t)+.08*np.sin(a*5.1)*np.exp(-10*t))

def play(track,at,midi,volume,pad=False):
    x=voice(midi,12 if pad else 6,pad)
    for delay,gain in [(0,1),(.34,.13),(.74,.075),(1.39,.045),(2.12,.03)]:
        start=round(sr*(at+delay))
        sl=track[start:start+len(x)]
        sl+=x[:len(sl)]*gain*volume

mix=np.zeros(sr*108)
chords=[(38,45,54,64),(35,42,50,61),(31,38,47,57),(33,40,50,59),
        (38,45,52,61),(30,37,45,57),(31,38,50,59),(28,35,43,54),
        (35,42,50,57),(33,40,49,59),(31,38,45,54),(38,45,52,62)]
phrases=[[(1,69),(2.5,66),(3,64),(5,62)],[(0,54),(2,61),(4.5,69),(6,71)],
 [(0,67),(1.5,66),(4,62)],[],[(0,57),(1,62),(2.5,64),(4,69),(6.5,73)],
 [(0,69),(2,66),(4.5,61)],[(0,59),(1,62),(2,69),(3.5,66),(5.5,64)],
 [(0,59),(2,54)],[(.5,62),(2.5,66),(3,69),(5,76),(6.5,73)],[(.5,71),(2,69),(4,64)],
 [(0,67),(1.5,62),(3,59),(5.5,57)],[(0,54),(2,57),(3,64),(4.5,62)]]
for i,chord in enumerate(chords):
    for j,key in enumerate(chord):play(mix,8*i+.14*j,key,.095 if j<2 else .053,True)
    if i not in (3,7):
        play(mix,i*8+.1,chord[0]+12,.12)
        play(mix,i*8+3.9,chord[1]+12,.07)
    for beat,key in phrases[i]:play(mix,i*8+beat+rng.uniform(0,.075),key,rng.uniform(.145,.235))
mix[:sr*4]*=np.linspace(0,1,sr*4)
mix[-sr*10:]*=np.linspace(1,0,sr*10)
save('river',mix)
t=np.arange(sr*3)/sr
noise=rng.normal(size=len(t))
dust=sosfilt(butter(3,900,fs=sr,output='sos'),noise)
rumble=sosfilt(butter(3,140,fs=sr,output='sos'),noise)
hit=np.maximum(t-.36,0)
save('impact',dust*np.minimum(t,.32)*np.exp(-hit*7)+np.minimum(hit*260,1)*np.exp(-hit*2.9)*(rumble*4+dust*.9+.52*np.sin(2*np.pi*(54*hit+6*(1-np.exp(-hit*9))))))
bell=np.zeros(sr*4)
for at,key in [(0,74),(.18,81),(.42,85)]:play(bell,at,key,.29)
save('discover',bell*np.minimum(1,np.arange(len(bell))[::-1]/sr))
