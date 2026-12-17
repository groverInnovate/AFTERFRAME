"""Small synthetic mobile-format regressions. No external footage."""
from pathlib import Path
import subprocess
from imageio_ffmpeg import get_ffmpeg_exe

out = Path('build/mobile')
out.mkdir(exist_ok=True, parents=True)
for name, flags in {
    'partial.mp4': ['-ss','2','-t','6','-c:v','libx264','-c:a','aac'],
    'portrait.mov': ['-vf','transpose=1,scale=320:480','-c:v','libx265','-preset','ultrafast','-tag:v','hvc1','-c:a','aac'],
    'variable.mp4': ['-vf', "select='if(lt(t,4),1,not(mod(n,2)))'", '-fps_mode','vfr','-c:v','libx264','-c:a','aac'],
    'android.webm': ['-vf','scale=480:320','-c:v','libvpx-vp9','-deadline','realtime','-c:a','libopus'],
    'rotated.mov': ['-c','copy'],
    'long.mp4': ['-c','copy','-t','60'],
}.items():
    loop = ['-stream_loop','8'] if name == 'long.mp4' else (['-display_rotation:v:0','90'] if name == 'rotated.mov' else [])
    subprocess.run([get_ffmpeg_exe(),'-v','error','-y',*loop,'-i','public/house.mp4',*flags,str(out/name)],check=True)
