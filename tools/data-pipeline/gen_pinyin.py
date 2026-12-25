"""为 web/data/items.json 中有中文名的条目生成拼音索引 -> web/data/pinyin.json
用法：python -I tools/data-pipeline/gen_pinyin.py <项目根目录>
输出：{ id: { "full": "m77tujibuqiang", "initials": "m77tjbq" } }
"""
import json
import sys
from pathlib import Path

from pypinyin import Style, lazy_pinyin

root = Path(sys.argv[1]) / "web"
items = json.loads((root / "data" / "items.json").read_text(encoding="utf-8"))
_extra = root / "data" / "default-unlocked.json"
if _extra.exists():
    items += json.loads(_extra.read_text(encoding="utf-8"))
_ov = root / "data" / "overrides.json"
override_names = json.loads(_ov.read_text(encoding="utf-8")).get("names", {}) if _ov.exists() else {}
out = {}
for it in items:
    zh = override_names.get(it["id"]) or it.get("name_zh") or ""
    if not zh:
        continue
    full = lazy_pinyin(zh, style=Style.NORMAL, errors="default")
    first = lazy_pinyin(zh, style=Style.FIRST_LETTER, errors="default")
    norm = lambda parts: "".join(parts).lower().replace(" ", "")
    out[it["id"]] = {"full": norm(full), "initials": norm(first)}

(root / "data" / "pinyin.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8"
)
print(f"pinyin entries: {len(out)}")
