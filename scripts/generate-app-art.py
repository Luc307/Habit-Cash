"""Generate the app's existing tracking mark as store and launch assets."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[1] / 'assets' / 'images'
OUT.mkdir(parents=True, exist_ok=True)
SCALE = 4
ICON_BLUE = '#1463CE'


def mark(size, background, color, *, icon=False, spread=1):
    image = Image.new('RGBA', (size * SCALE, size * SCALE), background)
    draw = ImageDraw.Draw(image)
    # The Tracking icon, centred within Android's adaptive-icon safe area.
    points = [(29, 66), (43, 51), (54, 57), (71, 34)] if icon else [(34, 62), (45, 50), (54, 55), (67, 36)]
    points = [(50 + (x - 50) * spread, 50 + (y - 50) * spread) for x, y in points]
    points = [(round(x * size * SCALE / 100), round(y * size * SCALE / 100)) for x, y in points]
    width = round(size * SCALE * (.085 * spread if icon else .055))
    draw.line(points, fill=color, width=width, joint='curve')
    for x, y in points:
        draw.ellipse((x-width/2, y-width/2, x+width/2, y+width/2), fill=color)
    return image.resize((size, size), Image.Resampling.LANCZOS)


mark(1024, ICON_BLUE, '#FFFFFF', icon=True, spread=1.3).convert('RGB').save(OUT / 'icon.png')
mark(1024, (0, 0, 0, 0), '#FFFFFF', icon=True).save(OUT / 'adaptive-icon.png')
mark(1024, (0, 0, 0, 0), '#FFFFFF', icon=True).save(OUT / 'monochrome-icon.png')
mark(512, (0, 0, 0, 0), '#2C89FF').save(OUT / 'splash.png')
mark(64, '#030F1B', '#2C89FF').save(OUT / 'favicon.png')
