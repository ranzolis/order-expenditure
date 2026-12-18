"""Generate the PWA icons and in-app logo (public/icons/*.png) from the Tactical Order token.

Source: scripts/assets/tactical-order-token.jpg — the Tactical Order token from the
Infinity N5 core rulebook (p. 11), used as the app logo for "Tactical Awareness".
Run once (or after replacing the source image).
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
SOURCE = ROOT / "scripts" / "assets" / "tactical-order-token.jpg"
OUT.mkdir(parents=True, exist_ok=True)

BG = (15, 18, 22, 255)  # #0f1216, matches theme_color / header


def token(size: int) -> Image.Image:
    """Load the token, mask its white corners to a clean antialiased circle."""
    src = Image.open(SOURCE).convert("RGBA")
    w, h = src.size
    ss = 4
    mask = Image.new("L", (w * ss, h * ss), 0)
    d = ImageDraw.Draw(mask)
    pad = int(w * ss * 0.012)
    d.ellipse([pad, pad, w * ss - pad, h * ss - pad], fill=255)
    mask = mask.resize((w, h), Image.LANCZOS)
    src.putalpha(mask)
    return src.resize((size, size), Image.LANCZOS)


def save_png(img: Image.Image, name: str, opaque: bool = False) -> None:
    """Save compactly: RGB for opaque icons, 256-colour palette for transparent ones."""
    if opaque:
        out = img.convert("RGB")
    else:
        out = img.convert("RGBA").quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    path = OUT / name
    out.save(path, "PNG", optimize=True)
    print("wrote", path, img.width, path.stat().st_size, "bytes")


def icon(size: int, name: str, *, token_ratio: float, rounded: bool, opaque: bool) -> None:
    S = size * 4  # supersample for smooth edges
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=BG)
    else:
        d.rectangle([0, 0, S, S], fill=BG)
    t = S * token_ratio
    tk = token(int(t))
    off = int((S - t) / 2)
    img.alpha_composite(tk, (off, off))
    out = img.resize((size, size), Image.LANCZOS)
    save_png(out, name, opaque=opaque)


# "any" icons: dark rounded square + token filling most of it
icon(512, "icon-512.png", token_ratio=0.84, rounded=True, opaque=False)
icon(192, "icon-192.png", token_ratio=0.84, rounded=True, opaque=False)
# maskable: full-bleed square, token inside the 80% safe zone
icon(512, "maskable-512.png", token_ratio=0.70, rounded=False, opaque=False)
icon(192, "maskable-192.png", token_ratio=0.70, rounded=False, opaque=False)
# iOS home screen: opaque square (iOS applies its own mask)
icon(180, "apple-touch-icon.png", token_ratio=0.84, rounded=False, opaque=True)
# in-app header / splash logo: just the round token on transparent
logo = Image.new("RGBA", (128 * 4, 128 * 4), (0, 0, 0, 0))
tk = token(128 * 4)
logo.alpha_composite(tk)
save_png(logo.resize((128, 128), Image.LANCZOS), "logo.png")
