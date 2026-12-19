# Prints, for every interface sound, where the audible part starts and ends and a coarse loudness curve.
# Nobody could listen in the build environment; this is how the sounds were compared.  python3 -I envelope.py <dir>
import subprocess, sys, os, glob
import numpy as np
d = sys.argv[1]
bars = ' .:-=+*#%@'
for f in sorted(glob.glob(os.path.join(d, '*.mp3'))):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', '22050', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    if len(x) == 0: continue
    sr = 22050
    peak = float(np.abs(x).max())
    win = int(sr * 0.005)
    n = len(x) // win
    rms = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms / (rms.max() + 1e-12) + 1e-9)
    on = np.argmax(db > -30) * 0.005
    last = (len(db) - 1 - np.argmax(db[::-1] > -30)) * 0.005
    total = len(x) / sr
    k = 24
    seg = [s for s in np.array_split(rms, k) if len(s)]
    env = ''.join(bars[min(9, int(max(0, (20 * np.log10(s.max() / rms.max() + 1e-9) + 45) / 45 * 9)))] for s in seg)
    print(f"{os.path.basename(f):28s} {total:5.2f}s on {on:4.2f} off {last:4.2f} peak {peak:4.2f} rms {20*np.log10(np.sqrt((x**2).mean())+1e-9):6.1f}dB |{env}|")
