"""Shrink player photos and team logos so they load fast on auction day.

Usage (from the repo root, needs Pillow: pip install Pillow):
    python scripts/optimize_images.py            # resize in place
    python scripts/optimize_images.py --dry-run  # only report

Run it after adding new photos or logos. File names and formats stay the
same (the database stores the names), and a file is only rewritten when the
result is smaller, so running it twice changes nothing.

- Player photos: longest side at most 1000 px (the projector shows them at
  about 480x620), JPEG quality 82. Face positions in
  src/utils/playerPhotoFocus.json are percentages, so they stay valid.
- Team logos: longest side at most 384 px (shown at 64 px or less),
  transparency kept.
"""
import argparse
import io
import os
import sys

from PIL import Image, ImageOps

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "images")
TARGETS = [("player-photos", 1000), ("team-logos", 384)]
EXTS = (".jpg", ".jpeg", ".png", ".webp")


def encode(im, ext):
    buf = io.BytesIO()
    if ext in (".jpg", ".jpeg"):
        im.convert("RGB").save(buf, "JPEG", quality=82, optimize=True, progressive=True)
    elif ext == ".png":
        im.save(buf, "PNG", optimize=True)
    else:
        im.save(buf, "WEBP", quality=82)
    return buf.getvalue()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    total_before = total_after = 0
    for folder, max_side in TARGETS:
        path = os.path.join(ROOT, folder)
        for name in sorted(os.listdir(path)):
            ext = os.path.splitext(name)[1].lower()
            if ext not in EXTS:
                continue
            file_path = os.path.join(path, name)
            before = os.path.getsize(file_path)
            with Image.open(file_path) as src:
                # Bake in camera rotation so the photo looks the same as before
                im = ImageOps.exif_transpose(src)
                im.load()
            if max(im.size) <= max_side and before < 150_000:
                total_before += before
                total_after += before
                continue
            im.thumbnail((max_side, max_side), Image.LANCZOS)
            data = encode(im, ext)
            after = len(data) if len(data) < before else before
            if after < before and not args.dry_run:
                with open(file_path, "wb") as fh:
                    fh.write(data)
            total_before += before
            total_after += after
        print(f"{folder}: done")
    print(f"total {total_before / 2**20:.1f} MB -> {total_after / 2**20:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
