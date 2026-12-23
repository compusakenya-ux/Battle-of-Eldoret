"""Generate desktop (.ico, .png) and web icons from build/icon-master.png."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
MASTER = ROOT / "build" / "icon-master.png"
BUILD_DIR = ROOT / "build"
PUBLIC_ICONS = ROOT / "public" / "icons"

PUBLIC_ICONS.mkdir(parents=True, exist_ok=True)
BUILD_DIR.mkdir(parents=True, exist_ok=True)

if not MASTER.exists():
    raise SystemExit(f"Missing master icon: {MASTER}")

src = Image.open(MASTER).convert("RGBA")
master = ImageOps.fit(src, (1024, 1024), method=Image.Resampling.LANCZOS)

master.save(BUILD_DIR / "icon.png", format="PNG", optimize=True)
master.save(PUBLIC_ICONS / "icon-1024.png", format="PNG", optimize=True)

ico_sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
master.save(BUILD_DIR / "icon.ico", format="ICO", sizes=ico_sizes)

for name, size in [
    ("icon-512.png", 512),
    ("icon-192.png", 192),
    ("favicon-32.png", 32),
    ("favicon-16.png", 16),
]:
    resized = master.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(PUBLIC_ICONS / name, format="PNG", optimize=True)

apple = Image.new("RGB", (180, 180), (20, 11, 6))
apple_fg = master.resize((180, 180), Image.Resampling.LANCZOS)
apple.paste(apple_fg, (0, 0), apple_fg)
apple.save(PUBLIC_ICONS / "apple-touch-icon.png", format="PNG", optimize=True)

maskable = Image.new("RGBA", (512, 512), (20, 11, 6, 255))
inner_size = int(512 * 0.82)
inner = master.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
offset = (512 - inner_size) // 2
maskable.paste(inner, (offset, offset), inner)
maskable.save(PUBLIC_ICONS / "icon-maskable-512.png", format="PNG", optimize=True)

print("Generated icon set:")
for p in sorted([BUILD_DIR / "icon.png", BUILD_DIR / "icon.ico", *PUBLIC_ICONS.glob("*.png")]):
    print(f"  {p.relative_to(ROOT)} ({p.stat().st_size:,} bytes)")
