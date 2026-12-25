import bpy, sys, os, math, glob, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; src, out, cols, w, h = a[0], a[1], int(a[2]), int(a[3]), int(a[4]); fs = sorted(glob.glob(src)); rows = math.ceil(len(fs) / cols); big = np.zeros((rows * h, cols * w, 4), np.float32); big[..., 3] = 1
for i, f in enumerate(fs):
    im = bpy.data.images.load(f); im.scale(w - 6, h - 6); px = np.array(im.pixels[:], np.float32).reshape(h - 6, w - 6, 4); r = rows - 1 - i // cols; big[r * h + 3:r * h + h - 3, (i % cols) * w + 3:(i % cols) * w + w - 3] = px
o = bpy.data.images.new('o', cols * w, rows * h); o.pixels = big.ravel(); o.filepath_raw = out; o.file_format = 'JPEG'; o.save(); print('OK', len(fs))
