"""将原有 Python-Markdown 方言编译成 Astro 使用的数据，不依赖 MkDocs 页面模板。"""
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit, unquote
import json
import posixpath
import re
import subprocess
import sys

from bs4 import BeautifulSoup
import markdown
import yaml

BASE = sys.argv[1] if len(sys.argv) > 1 else "/"
DOCS = Path("docs")
OUT = Path(".wiki")
FLOORS = "info/楼层"
RECIPES = "info/可合成物品"
ATLAS = json.loads(Path("art/atlas.json").read_text("utf8"))
HERO_IDS = json.loads(Path("art/heroes.json").read_text("utf8"))
AUTHORS = yaml.safe_load((DOCS / "changelogs/.authors.yml").read_text("utf8"))["authors"]
md = markdown.Markdown(extensions=[
    "tables", "admonition", "footnotes", "def_list", "abbr", "attr_list", "md_in_html",
    "pymdownx.details", "pymdownx.superfences", "pymdownx.highlight", "pymdownx.inlinehilite",
    "pymdownx.tabbed", "pymdownx.critic", "pymdownx.mark", "pymdownx.tilde", "pymdownx.keys", "toc"
])


def save(path, value):
    dest = OUT / path
    dest.parent.mkdir(exist_ok=True, parents=True)
    dest.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), "utf8")


def history():
    # 一次读取 Git 记录，避免逐页启动进程。
    result = {}
    log = subprocess.run(["git", "-c", "core.quotepath=false", "log", "--name-only",
                          "--format=@%cs %aN", "--", "docs"], capture_output=True, encoding="utf8")
    for line in log.stdout.splitlines():
        if line.startswith("@"):
            date, author = line[1:].split(" ", 1)
        elif line.startswith("docs/"):
            entry = result.setdefault(line[5:], {"updated": date, "authors": []})
            if author not in entry["authors"]:
                entry["authors"].append(author)
    return result


def text(el):
    return el.get_text().strip() if el else ""


def capture(pattern, string):
    m = re.search(pattern, string)
    return m[1].strip() if m else ""


def icon_key(slug):
    if slug.startswith("heroes/"):
        return slug.split("/")[-1]
    if slug.startswith("items/"):
        return capture(r"/([A-Za-z0-9]{4})_[^/]+$", slug)
    return ""


def unit_id(value, src):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9]{4}", value):
        raise ValueError(f"{src} 缺少有效的四字符单位 ID：{value!r}")
    return value


def url(slug):
    return BASE + (slug + "/" if slug else "")


def source_page(src, git):
    raw = (DOCS / src).read_text("utf-8-sig")
    meta = {}
    if raw.startswith("---\n"):
        _, front, raw = raw.split("---\n", 2)
        meta = yaml.safe_load(front) or {}
    if meta.get("draft") and "--drafts" not in sys.argv[2:]:
        return
    slug = re.sub(r"(^|/)index$", "", src[:-3])
    if not slug:
        # 首页的快捷入口在 Astro 模板里呈现。保留原说明、作者、锚点。
        raw = re.sub(r'## 快速入口.*?</div>', "", raw, flags=re.S)
    soup = BeautifulSoup(md.reset().convert(raw), "html.parser")
    title = text(soup.h1) or meta["title"]
    page = dict(slug=slug, src=src, title=title, id=soup.h1["id"] if soup.h1 else "_1",
                version=meta.get("map_version"), git=git.get(src), skills=[], toc=[], related=[])
    if soup.h1:
        soup.h1.decompose()
    if not slug:
        soup.h2["id"] = "_2"
    if src.startswith("changelogs/posts/"):
        date = str(meta["date"]["created"])
        part = re.sub(r"[^\w\s-]", "", title).strip().replace(" ", "-").lower()
        slug = "changelogs/" + date.replace("-", "/") + "/" + part
        page.update(slug=slug, date=date, draft=bool(meta.get("draft")), categories=meta.get("categories", []),
                    by=[AUTHORS[u]["name"] for u in meta["authors"]], excerpt=text(soup.p))
    if slug.startswith("heroes/"):
        # hero_id 是横幅主题（如 raiden），物编 ID 和图标共用同一份映射。
        page["unitId"] = unit_id(HERO_IDS.get(icon_key(slug)), src)
        intro = next((text(p) for p in soup.find_all("p") if "主属性" in text(p)), "")
        page["hero"] = dict(
            attribute=capture(r"主属性：(.{2})", intro), role=capture(r"定位：([^·]+)", intro),
            theme=meta.get("hero_id", ""), name=meta.get("hero_title", title),
            alias=meta.get("hero_subtitle", ""), intro=meta.get("hero_intro", ""),
            banner=posixpath.basename(meta.get("hero_banner", "")))
        for n, box in enumerate(soup.select("details"), 1):
            summary = text(box.summary)
            parts = summary.split("　")
            key, _, skill = parts[0].partition("·")
            anchor = box.get("id", "skill-" + str(n))
            box["id"] = anchor
            page["skills"].append(dict(id=anchor, key=key.strip(), title=skill.strip() or parts[0],
                                       info=" · ".join(parts[1:])))
    if slug.startswith("items/") and icon_key(slug):
        page.update(code=icon_key(slug), category=slug.split("/")[1],
                    quality=capture(r"品质：([^ ·\n]+)", text(soup)[:160]))
    if slug.startswith(FLOORS + "/") and "unit_id" in meta:
        page["unitId"] = unit_id(meta["unit_id"], src)
    for h in soup.select("h2[id], h3[id]"):
        title = text(h)
        if h.name == "h2":
            page["toc"].append({"id": h["id"], "title": title})
        if re.match(r"info/楼层/\d+", slug) and h.name == "h2":
            for series in re.findall(r"(\d+(?:/\d+)?) 层", title):
                for n in series.split("/"):
                    floors[int(n)] = dict(slug=slug, id=h["id"], title=title)
    return page, soup


def decorate(soup, a, target):
    key = icon_key(target)
    if not key or a.parent.name != "td" or "#skill-" in a["href"]:
        return
    if key in ATLAS:
        sheet, x, y = ATLAS[key]
        el = soup.new_tag("i", attrs={"aria-hidden": "true", "class": "sprite",
            "style": f"background-image:url('{BASE}art/{sheet}.webp');background-position:{x*100/9:.4f}% {y*100/9:.4f}%"})
        a.insert(0, el)
    elif a.parent is a.parent.parent.find("td") and (target.startswith("heroes/") or pages[target].get("code")):
        a.insert(0, soup.new_tag("i", attrs={"aria-hidden": "true", "class": "sprite fallback",
                                            "data-initial": (pages[target].get("category") or text(a))[0]}))
    code = pages[target].get("code") or pages[target].get("unitId")
    if code:
        a["data-code"] = code


def unit_subtitles(soup, src):
    """多单位攻略按标题绑定。副标题独立于标题、锚点和正文索引。"""
    sections = {}
    for heading in soup.select("h2[data-unit], h3[data-unit]"):
        codes = []
        line = soup.new_tag("div", attrs={"class": "unit-subtitle"})
        line.append("单位 ID")
        for entry in heading.attrs.pop("data-unit").split():
            value, _, name = entry.partition(":")
            codes.append(unit_id(value, src))
            part = soup.new_tag("span")
            if name:
                part.append(name + " ")
            code = soup.new_tag("code", attrs={"class": "rawcode"})
            code.string = value
            part.append(code)
            line.append(part)
        if not codes or len(codes) != len(set(codes)):
            raise ValueError(f"{src} 的 {text(heading)} 单位 ID 为空或重复")
        heading.insert_after(line)
        sections[heading["id"]] = codes
    return sections


def render(page, soup):
    slug, src = page["slug"], page["src"]
    for a in soup.select("a[href]"):
        u = urlsplit(a["href"])
        if u.scheme or not u.path.endswith(".md"):
            continue
        path = posixpath.normpath(posixpath.join(posixpath.dirname(src), unquote(u.path)))
        if path not in routes:
            raise ValueError(f"{src} 引用了未发布页面 {path}")
        target = routes[path]
        fragment = u.fragment
        if target.startswith(FLOORS) and not fragment:
            n = capture(r"^(\d+) 层$", text(a))
            if n and floors.get(int(n), {}).get("slug") == target:
                fragment = floors[int(n)]["id"]
            # 仅在链接上下文明确出现同名首领时直达该节。
            if not fragment and page.get("code"):
                for h in soups[target].select("h3[id]"):
                    if len(text(h)) >= 2 and text(h) in text(a.parent) and text(h) in bosses:
                        fragment = h["id"]
                        break
        a["href"] = url(target) + ("#" + fragment if fragment else "")
        if slug == "heroes" and a.parent.name == "td" and pages[target].get("hero"):
            hero = pages[target]["hero"]
            hero["role"] = hero["role"] or text(a.parent.find_next_sibling("td"))
        if slug != target and (page.get("code") or page.get("hero") or slug.startswith(FLOORS) or slug == RECIPES):
            refs[target].add(slug)
        decorate(soup, a, target)
    for img in soup.select("img[src]"):
        path = posixpath.normpath(posixpath.join(posixpath.dirname(src), unquote(img["src"])))
        if path.startswith("assets/info/"):
            a = soup.new_tag("a", href=BASE + path, attrs={"class": "zoom"})
            img.wrap(a)
            img["src"] = BASE + path + ".webp"
            img["loading"] = "lazy"
    for table in soup.find_all("table"):
        wrap = soup.new_tag("div", attrs={"class": "scroll-table", "tabindex": "0"})
        table.wrap(wrap)
        if len(table.find_all("tr")) >= 12 and slug != "heroes":
            wrap["data-filter"] = "筛选英雄、招式或共享规则" if slug == "info/OMG" else ""
    if slug == "heroes":
        intro = soup.new_tag("details", attrs={"class": "select-guide"})
        intro.append(soup.new_tag("summary"))
        intro.summary.string = "选人方式与主属性说明"
        for node in list(soup.h2.previous_siblings)[::-1]:
            intro.append(node.extract())
        soup.h2.insert_before(intro)
        for table in soup.find_all("table"):
            label = table.find_previous("h2")
            table["data-group"] = text(label).removesuffix("英雄") or text(label)
    body = soup.get_text(" ", strip=True)
    sections = unit_subtitles(soup, src) if slug.startswith(FLOORS + "/") else {}
    page["html"] = str(soup)
    return body, sections


def recipes():
    # 只解析合成总表。随机打造、掉落与普通引用不能推算为合成。
    outputs = defaultdict(list)
    def code(a):
        return icon_key(a["href"].removeprefix(BASE).strip("/"))
    for table in soups[RECIPES].select("table"):
        heading = table.find_previous("h2")
        for row in table.select("tbody tr"):
            cols = row.select("td")
            product = code(cols[0].a)
            values = []
            for a in cols[1].select("a"):
                count = capture(r"^\s*×(\d+)", str(a.next_sibling))
                values.append(dict(code=code(a), count=int(count or 1)))
            if text(heading) == "Bug 系列":
                values.append(dict(code=code(heading.find_next("p").a), count=1))
            note = text(cols[2]) if len(cols) > 2 else ""
            if note == "亚丝娜":
                note += "专用，材料暂时无法获得"
            if text(heading) == "料理":
                note = "完成料理任务后，每次制作 3 份"
            outputs[product].append(dict(parts=values, label=text(heading), id=heading["id"],
                                         note=note))
    for li in soups[RECIPES].select("li"):
        if "→" not in text(li):
            continue
        chain = [code(a) for a in li.select("a")]
        for start, end in zip(chain, chain[1:]):
            outputs[end].append(dict(parts=[dict(code=start, count=1)], label="逐级提升",
                                     id=li.find_previous("h2")["id"], note=""))
    return outputs


def log_pages():
    posts = sorted([p for p in pages.values() if p.get("date")], key=lambda p: p["date"], reverse=True)
    groups = {"changelogs": posts}
    for p in posts:
        groups.setdefault("changelogs/archive/" + p["date"][:4], []).append(p)
        for category in p["categories"]:
            groups.setdefault("changelogs/category/" + category, []).append(p)
    for group, entries in groups.items():
        paths = [group + (f"/page/{i//10+1}" if i else "") for i in range(0, len(entries), 10)]
        for n, path in enumerate(paths):
            doc = pages.setdefault(path, dict(slug=path, title=group.split("/")[-1] + " · 更新日志", html="",
                                               src="changelogs/index.md", toc=[], skills=[], related=[], id="_1"))
            doc.update(posts=[p["slug"] for p in entries[n*10:n*10+10]], pagination=paths, groups=list(groups))
            if group.startswith("changelogs/archive/"):
                doc["id"] = group.split("/")[-1]
            if group == "changelogs":
                doc["title"] = "改图更新日志"


pages, soups, routes, floors = {}, {}, {}, {}
git = history()
refs = defaultdict(set)
for file in sorted(DOCS.rglob("*.md")):
    src = file.relative_to(DOCS).as_posix()
    record = source_page(src, git)
    if not record:
        continue
    page, soup = record
    slug = page["slug"]
    if slug in pages:
        raise ValueError(f"重复的地址 {slug}")
    pages[slug], soups[slug], routes[src] = page, soup, slug

bosses = {text(h) for key, soup in soups.items() if key.startswith(FLOORS)
          for h in soup.select("h3[id]") if text(h) not in {"掉落", "机制与打法", "进入方式", "注意事项"}}
if set(floors) != set(range(1, 76)):
    raise ValueError("楼层索引未完整覆盖 1–75 层")
names, full = [], []
for key, page in pages.items():
    soup = soups[key]
    body, sections = render(page, soup)
    category = page.get("category") or {"heroes": "英雄", "items": "物品", "info": "攻略",
                "changelogs": "更新", "vote": "投票", "": "首页"}[key.split("/")[0]]
    # 检索别名单列，搜索提示和正文摘录继续用名称。
    code = page.get("code") or page.get("unitId")
    names.append([page["title"], key, category, "", [code] if code else []])
    full.append(body)
    for skill in page["skills"]:
        names.append([skill["title"], key + "#" + skill["id"], "技能", page["title"]])
    if key.startswith(FLOORS):
        for h in soup.select("h2[id],h3[id]"):
            if h.name == "h2" or text(h) in bosses:
                names.append([text(h), key + "#" + h["id"], "楼层", page["title"], sections.get(h["id"], [])])
for key in pages:
    pages[key]["related"] = sorted(refs[key], key=lambda x: (not x.startswith("heroes/"), x))
for n, loc in floors.items():
    names.append([f"{n} 层", loc["slug"] + "#" + loc["id"], "直达", f"第{n}层"])
log_pages()
save("public/search/names.json", names)
save("public/search/text.json", dict(zip(soups, full)))
save("wiki.json", dict(pages=pages, floors=floors, recipes=recipes()))
print(f"已读取 {len(pages)} 页，{len(names)} 个搜索入口")
