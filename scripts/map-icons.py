"""按物编导出图标原始像素，供 pack-icons.mjs 打包。可选导入步骤，正常构建无须地图。"""
from pathlib import Path
import base64
import json
import re
import sys

from PIL import Image

root = Path(sys.argv[1])
resources = root / "resource"
files = {p.relative_to(resources).as_posix().lower(): p for p in resources.rglob("*") if p.is_file()}


def read_art(name):
    source = (root / "table" / (name + ".ini")).read_text("utf-8-sig")
    for code, body in re.findall(r"^\[(\w{4})\]\n(.*?)(?=^\[|\Z)", source, re.S | re.M):
        match = re.search(r'^Art = "([^"]+)"', body, re.M)
        if match:
            yield code, match[1].replace("\\\\", "/").lower()


def unpack(pairs, table):
    art = dict(read_art(table))
    for key, code in pairs:
        name = art.get(code, "")
        path = files.get(name) or files.get(name + ".blp")
        if not path:
            continue
        with Image.open(path) as image:
            if table == "item" and (image.width != image.height or image.width > 256):
                continue
            raw = image.convert("RGBA").tobytes()
            yield key, [image.width, image.height, base64.b64encode(raw).decode()]


heroes = json.loads(Path("art/heroes.json").read_text("utf-8"))
items = [(p.stem[:4], p.stem[:4]) for p in sorted(Path("docs/items").rglob("????_*.md"))]
print(json.dumps([dict(unpack(heroes.items(), "unit")), dict(unpack(items, "item"))]))
