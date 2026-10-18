# -*- coding: utf-8 -*-
"""common/registry.py —— 字段注册 + 后缀工具

区块 1：字段注册
  register(suffix, depends, outputs)
    把 {base}_{suffix} 追加到 manifest_com.py

区块 2：后缀工具
  rename_with_suffix(df, bases, suffix)
  extra_outputs(bases, suffix)
"""

from pathlib import Path

_DIR = Path(__file__).parent
_MANIFEST_PATH = _DIR / "manifest_com.py"


# 基础字段名 → dtype（新增字段在此登记）
_FIELD_DTYPE = {
    "D_start":       "DATE",
    "D_end":         "DATE",
    "close_D_start": "DECIMAL(10,4)",
    "close_D_end":   "DECIMAL(10,4)",
    "Cum":           "DECIMAL(5,2)",
    "Cum_Dv":          "DECIMAL(5,2)",
    "Cum_featurecode": "VARCHAR(64)",
    "Cum_feature_class": "INT",
    "GE":            "VARCHAR(2)",
    "i":             "INT",
    "W_dstart_lo":   "DATE",
    "W_dstart_hi":   "DATE",
    "W_range_lo":    "DATE",
    "W_range_hi":    "DATE",
}


# ============================================================
# 区块 1：字段注册
# ============================================================

def _load():
    """读 manifest_com.py，返回 (depends, outputs)。"""
    if not _MANIFEST_PATH.exists():
        return [], []
    ns = {}
    exec(_MANIFEST_PATH.read_text(encoding="utf-8"), ns)
    return ns.get("DEPENDS", []), ns.get("OUTPUTS", [])


def _save(depends, outputs):
    """写回 manifest_com.py。"""
    content = (
        '# -*- coding: utf-8 -*-\n'
        '"""common/manifest_com.py —— 公共字段注册表（自动生成，勿手改）\n\n'
        '由 registry.register() 维护。\n'
        '"""\n\n'
    )
    content += f"DEPENDS = {depends!r}\n\n"
    content += f"OUTPUTS = {outputs!r}\n"
    _MANIFEST_PATH.write_text(content, encoding="utf-8")


def _append_fields(lst, bases, suffix):
    """把 {base}_{suffix} 追加到 lst（去重）。"""
    existing = {d["field"] for d in lst}
    for base in bases:
        field = f"{base}_{suffix}"
        if field in existing:
            continue
        dtype = _FIELD_DTYPE.get(base, "VARCHAR(64)")
        lst.append({"field": field, "dtype": dtype})


def register(suffix, depends, outputs):
    """注册字段。

    suffix：如 "t01"
    depends：基础字段名列表，如 ["D_start", "close_D_start", "W_dstart_lo", "W_dstart_hi"]
    outputs：基础字段名列表，如 ["D_end", "close_D_end", "Cum", "GE", "i"]
    """
    dep_lst, out_lst = _load()
    _append_fields(dep_lst, depends, suffix)
    _append_fields(out_lst, outputs, suffix)
    _save(dep_lst, out_lst)


# ============================================================
# 区块 2：后缀工具
# ============================================================

def rename_with_suffix(df, bases, suffix):
    """给 df 的指定列加后缀。

    df：DataFrame
    bases：基础字段名列表，如 ["Cum", "GE", "i"]
    suffix：如 "t01"

    返回：新 df
    """
    mapping = {b: f"{b}_{suffix}" for b in bases if b in df.columns}
    return df.rename(columns=mapping)


def extra_outputs(bases, suffix):
    """生成字段声明列表。

    bases：基础字段名列表
    suffix：如 "t01"

    返回：[{"field": "Cum_t01", "dtype": "DECIMAL(5,2)"}, ...]
    """
    out = []
    for base in bases:
        dtype = _FIELD_DTYPE.get(base, "VARCHAR(64)")
        out.append({"field": f"{base}_{suffix}", "dtype": dtype})
    return out