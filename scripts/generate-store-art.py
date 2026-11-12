"""Frame three real app captures: python scripts/generate-store-art.py CAPTURE_DIR."""
from pathlib import Path
import sys

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'store'
CAPTURES = Path(sys.argv[1])
FONT = sys.argv[2] if len(sys.argv) > 2 else 'DejaVuSans-Bold.ttf'
SLIDES = [
    ('plan', 'Plan your day', 'Keep habits and tasks in one place.'),
    ('streak', 'Build a streak', 'See how many days you show up.'),
    ('progress', 'See your progress', 'See what you completed over time.'),
]

for folder, size in [('iphone-large', (1320, 2868)), ('iphone-medium', (1206, 2622)), ('google-play', (1080, 2340))]:
    target = OUT / folder
    target.mkdir(parents=True, exist_ok=True)
    width, height = size
    for number, (capture, headline, detail) in enumerate(SLIDES, 1):
        card = Image.new('RGB', size, '#09224A')
        draw = ImageDraw.Draw(card)
        for y in range(height):
            t = y / height
            draw.line((0, y, width, y), fill=(round(18 - 12*t), round(72 - 55*t), round(150 - 116*t)))
        for copy, top, scale, color in [
            ('Habit Cash - Build. Grow. Compete.', .06, .031, '#BDE5FF'),
            (headline, .105, .077, '#FFFFFF'),
            (detail, .161, .034, '#ECF6FF'),
        ]:
            draw.text((width // 2, round(height * top)), copy, font=ImageFont.truetype(FONT, round(width * scale)),
                      fill=color, anchor='mt')
        x, y = round(width * .085), round(height * .228)
        frame_size = (width - 2*x, height - y - round(height * .045))
        screen = ImageOps.fit(Image.open(CAPTURES / f'{capture}.png').convert('RGB'), frame_size, centering=(.5, 0))
        mask = Image.new('L', frame_size)
        radius = round(width * .048)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, frame_size[0]-1, frame_size[1]-1), radius, fill=255)
        draw.rounded_rectangle((x-5, y-5, x+frame_size[0]+4, y+frame_size[1]+4), radius+5, fill='#8EB9F4')
        card.paste(screen, (x, y), mask)
        card.save(target / f'{number:02}-{capture}.png', optimize=True)

icon = Image.open(ROOT / 'assets' / 'images' / 'icon.png')
icon.resize((512, 512), Image.Resampling.LANCZOS).convert('RGBA').save(OUT / 'google-play' / 'icon.png', optimize=True)
