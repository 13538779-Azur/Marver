# -*- coding: utf-8 -*-
"""migrate_label_kind.py —— 定义文件词汇迁移（一次性，幂等）

role: 把旧 kind 词汇改写成四列事实：kind / side / in_graph / monotone
not_do: 不做通用迁移框架、不猜未知组名（遇到直接终止）、不参与运行时
surface: 直接执行脚本，读定义文件后写回
debt: 一次性脚本，已执行；留在仓库仅作过程留痕
"""
import collections
import json
import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))  # 支持直接 python scripts/xxx.py 运行
from infra.support.domain.config_request import CONFIG_DIR, latest_config_path

SPEC = {
    "close_pct":        ("price",   "both",    True,  True),
    "open_pct":         ("price",   "both",    True,  True),
    "high_pct":         ("price",   "both",    True,  True),
    "low_pct":          ("price",   "both",    True,  True),
    "amplitude":        ("kline",   "up_only", True,  True),
    "body":             ("kline",   "both",    True,  True),
    "upper_shadow":     ("kline",   "up_only", True,  True),
    "lower_shadow":     ("kline",   "up_only", True,  True),
    "kline_body_ratio": ("kline",   "both",    False, True),
    "turnover_dod":     ("volume",  "both",    True,  False),
    "turnover_ma5":     ("volume",  "both",    True,  False),
    "boolean":          ("boolean", "fact",    True,  False),
}

DEFAULT_FAMILIES = collections.OrderedDict([
    ("price",   collections.OrderedDict([("display_name", "价格"), ("order", 1)])),
    ("kline",   collections.OrderedDict([("display_name", "K线"),  ("order", 2)])),
    ("volume",  collections.OrderedDict([("display_name", "量能"), ("order", 3)])),
    ("boolean", collections.OrderedDict([("display_name", "其他"), ("order", 4)])),
])

CANDIDATES = tuple(x for x in [
    latest_config_path("label_params"),
    os.path.join(CONFIG_DIR, "label_params", "latest.json"),
] if x)


def migrate(path: Path) -> str:
    d = json.load(open(path, encoding="utf-8"), object_pairs_hook=collections.OrderedDict)
    groups = (d.get("payload") or {}).get("groups") or []

    out, skipped, changed = [], 0, 0
    for g in groups:
        name = g.get("name")
        if name not in SPEC:
            raise SystemExit(f"❌ 未知组名 {name!r}：SPEC 里没有，请人工确认后再迁移")

        kind, side, in_graph, monotone = SPEC[name]
        if g.get("kind") in {"price", "volume", "kline", "boolean"} \
                and g.get("side") in {"both", "up_only", "fact"} \
                and "in_graph" in g and "monotone" in g:
            out.append(g)
            skipped += 1
            continue

        ng = collections.OrderedDict()
        for k, v in g.items():
            if k == "kind":
                ng["kind"] = kind
                ng["side"] = side
                ng["in_graph"] = in_graph
                ng["monotone"] = monotone
            else:
                ng[k] = v
        if "kind" not in g:
            ng["kind"], ng["side"], ng["in_graph"], ng["monotone"] = kind, side, in_graph, monotone
        out.append(ng)
        changed += 1

    payload = d["payload"]
    payload["groups"] = out
    fam_added = False
    if not (payload.get("families") or {}):
        payload["families"] = collections.OrderedDict(DEFAULT_FAMILIES)
        fam_added = True

    if not changed and not fam_added:
        return f"skip（已迁移）{path}"

    bak = path.with_suffix(".json.bak")
    if not bak.exists():
        shutil.copy2(path, bak)
    json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    tag = "补 families" if (fam_added and not changed) else f"改了 {changed} 组、跳过 {skipped} 组"
    return f"ok  {tag}  {path}（备份 {bak.name}）"


def main(argv):
    targets = [Path(p) for p in argv] if argv else [Path(p) for p in CANDIDATES if Path(p).exists()]
    if not targets:
        raise SystemExit("❌ 两个候选路径都不存在，请显式传路径")
    for t in targets:
        print(migrate(t))


if __name__ == "__main__":
    main(sys.argv[1:])
