"""Generate the PWA icons (public/icons/*.png) with Pillow. Run once."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    r"C:\Windows\Fonts\bahnschrift.ttf",
]


def font(size):
    for f in FONT_CANDIDATES:
        if Path(f).exists():
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def make(size: int, name: str, pad_ratio: float = 0.0):
    S = size * 4  # supersample
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = int(S * pad_ratio)
    # background rounded square
    d.rounded_rectangle([pad, pad, S - pad, S - pad], radius=int(S * 0.2), fill=(15, 18, 22, 255))
    # amber chip
    m = int(S * (0.16 + pad_ratio * 0.9))
    d.rounded_rectangle([m, m, S - m, S - m], radius=int(S * 0.12), fill=(255, 180, 84, 255))
    # "OE" text
    f = font(int(S * (0.34 - pad_ratio * 0.6)))
    text = "OE"
    box = d.textbbox((0, 0), text, font=f)
    tw, th = box[2] - box[0], box[3] - box[1]
    d.text(((S - tw) / 2 - box[0], (S - th) / 2 - box[1] - int(S * 0.01)), text, font=f, fill=(26, 18, 6, 255))
    out = img.resize((size, size), Image.LANCZOS)
    out.save(OUT / name, "PNG", optimize=True)
    print("wrote", OUT / name, size)


make(192, "icon-192.png")
make(512, "icon-512.png")
make(192, "maskable-192.png", pad_ratio=0.09)
make(512, "maskable-512.png", pad_ratio=0.09)
make(180, "apple-touch-icon.png")
