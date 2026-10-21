# -*- coding: utf-8 -*-
"""core/output.py —— 输出管理

读 Manifest，自动建列 + 统一写库。
支持 extra_outputs：在 Manifest 之外追加动态列（如 G0_t1_*）。
"""

import pandas as pd


def prepare(manifest, table="User_base", extra_outputs=None):
    """按 Manifest + manifest_com + extra_outputs 声明，确保表有这些列（幂等）。"""
    from infrastructure.core.loader import query, execute
    from pathlib import Path

    cols = [r[0] for r in query(f"DESCRIBE `{table}`")]

    all_outputs = list(manifest.get("outputs", []))

    # ── 追加公共注册表 ──
    com_path = Path(__file__).parent.parent / "strategy" / "common" / "manifest_com.py"
    if com_path.exists():
        ns = {}
        exec(com_path.read_text(encoding="utf-8"), ns)
        all_outputs += ns.get("DEPENDS", [])
        all_outputs += ns.get("OUTPUTS", [])

    if extra_outputs:
        all_outputs += extra_outputs

    for out in all_outputs:
        f = out["field"]
        if f not in cols:
            execute(f"ALTER TABLE `{table}` ADD COLUMN `{f}` {out['dtype']} NULL")


def write(manifest, df, table="User_base", extra_fields=None, only_extra=False):
    """统一写库。

    extra_fields  = ["G0_t1_Cum", ...]       额外要写的列
    only_extra    = True → 只写 extra_fields，忽略 Manifest.outputs
    """
    from infrastructure.core.loader import execute

    if only_extra:
        outs = list(extra_fields or [])
    else:
        outs = [o["field"] for o in manifest.get("outputs", [])]
        if extra_fields:
            outs += extra_fields

    if not outs or df is None or len(df) == 0:
        return 0

    set_clause = ", ".join(f"`{f}`=%s" for f in outs)

    rows = []
    for tup in df[outs + ["code"]].itertuples(index=False, name=None):
        rows.append(tuple(None if pd.isna(v) else v for v in tup))

    execute(
        f"UPDATE `{table}` SET {set_clause} WHERE code=%s",
        rows,
        many=True,
    )
    return len(rows)