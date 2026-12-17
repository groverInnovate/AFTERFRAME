"""Independent dense comparison, short synthetic clips only."""
import subprocess
import numpy as np
from imageio_ffmpeg import get_ffmpeg_exe

def decode(name):
    raw = subprocess.check_output([get_ffmpeg_exe(), '-loglevel', 'error', '-i',
        'public/'+name+'.mp4', '-vn', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'])
    return np.frombuffer(raw, dtype='<f4')

def bands(sound):
    frames = np.lib.stride_tricks.sliding_window_view(sound, 512)[::80]
    magnitude = abs(np.fft.rfft(frames*np.hanning(512)))[:, 5:229]
    return np.log1p(magnitude.reshape(-1, 56, 4).sum(axis=2))

def normalize(x):
    x = x-x.mean(axis=1, keepdims=True)
    x -= x.mean(axis=0)
    return x/np.sqrt((x*x).sum()+1e-10)

query = normalize(bands(decode('house')[8000:72000]))
guest = bands(decode('stage'))
scores = [(query*normalize(guest[i:i+len(query)])).sum()
          for i in range(len(guest)-len(query)+1)]
print('offset ms', 10*np.argmax(scores), 'score', max(scores))
assert abs(np.argmax(scores)-225) <= 5
