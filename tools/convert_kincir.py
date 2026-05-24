from pathlib import Path
from PIL import Image, ImageSequence

src = Path('kincir.gif')
out = Path('kincir-transparent.gif')

if not src.exists():
    print('source not found:', src)
    raise SystemExit(1)

im = Image.open(src)
frames_p = []
durations = []

for frame in ImageSequence.Iterator(im):
    rgba = frame.convert('RGBA')
    width, height = rgba.size
    pixels = rgba.load()
    for y in range(height):
        for x in range(width):
            r, g, b, a = pixels[x, y]
            if a > 0 and r >= 245 and g >= 245 and b >= 245:
                pixels[x, y] = (255, 255, 255, 0)
    p = rgba.convert('P', palette=Image.ADAPTIVE, colors=255)
    frames_p.append(p)
    durations.append(frame.info.get('duration', im.info.get('duration', 40)))

# find transparency index from first frame palette (white approx)
first_palette = frames_p[0].getpalette()
trans_index = None
for i in range(0, len(first_palette), 3):
    r, g, b = first_palette[i:i+3]
    if r >= 245 and g >= 245 and b >= 245:
        trans_index = i // 3
        break
if trans_index is None:
    trans_index = 255

first, rest = frames_p[0], frames_p[1:]
first.save(
    out,
    save_all=True,
    append_images=rest,
    loop=0,
    duration=durations,
    disposal=2,
    transparency=trans_index,
    optimize=False,
)

print('written', out.resolve())