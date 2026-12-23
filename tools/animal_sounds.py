"""Cuts audio/animals.mp3 out of the "Baby Animals" sounds (public domain, see audio/CREDITS.md).

    python animal_sounds.py FOLDER_WITH_THE_OGG_FILES out.mp3

One take every 1.4 seconds. The first take of each animal is the long one, for when it is beaten.
"""
import subprocess, sys

SLOT = 1.4
# file, start, end, speed (below 1 is deeper)
TAKES = [('Moo', .20, 1.27, 1), ('Moo', .22, .88, 1.03), ('Moo', .46, 1.27, .94), ('Moo', .30, 1.05, .97),
         ('Squeal', .02, .98, 1), ('Squeal', .02, .52, 1), ('Squeal', .46, .97, 1), ('Squeal', .24, .76, 1.08),
         ('Baa', .06, .90, .86), ('Baa', .13, .62, .86), ('Baa', .36, .90, .90)]

folder, out = sys.argv[1:]
args, graph = ['ffmpeg', '-y', '-loglevel', 'error'], []
for i, (name, a, b, speed) in enumerate(TAKES):
    long = (b - a) / speed
    args += ['-i', f'{folder}/{name}.ogg']
    graph.append(f'[{i}]aformat=channel_layouts=mono,aresample=48000,atrim={a}:{b},asetpts=PTS-STARTPTS,asetrate={48000 * speed:.0f},aresample=44100,'
                 f'highpass=f=85:p=2,afade=t=in:d=0.018,afade=t=out:st={long - .11:.3f}:d=0.11,loudnorm=I=-15:TP=-2:LRA=20,aresample=44100,'
                 f'adelay=40,apad=whole_dur={SLOT},atrim=0:{SLOT}[t{i}]')
graph.append(''.join(f'[t{i}]' for i in range(len(TAKES))) + f'concat=n={len(TAKES)}:v=0:a=1,asetpts=N/SR/TB[o]')
subprocess.run(args + ['-filter_complex', ';'.join(graph), '-map', '[o]', '-c:a', 'libmp3lame', '-b:a', '80k', '-ac', '1', '-map_metadata', '-1', out], check=True)
