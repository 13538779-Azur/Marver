# -*- coding: utf-8 -*-
"""loader.py —— 读 params 表，组装后交给 label_registry"""
import json

from Infra.core import db


def load(def_version=None):
    """从 params 表读取定义，返回 {def_version, levels, rules, valids, params, display}

    levels:  {group: [{"key", "cmp"}, ...]}          按 id 排序，即 seq
    rules:   {key: {"rule", "semantic_key"}}          复合标签
    valids:  {key: {"rule", "semantic_key", "group"}} valid 三段
    params:  {group: {key: value}}                    band / threshold / param 的数值
    display: {key: display_name}
    """
    if def_version is None:
        r = db.query("SELECT MAX(def_version) AS v FROM params", as_df=True)
        if r is None or r.empty or r.iloc[0]["v"] is None:
            raise RuntimeError("params 表为空")
        def_version = r.iloc[0]["v"]

    rows = db.query(
        "SELECT id, `key`, group_name, kind, cmp, display_name, rule, semantic_key, param_num, param_str "
        "FROM params WHERE def_version = %s ORDER BY id",
        (def_version,), as_df=True,
    )
    if rows is None or rows.empty:
        raise RuntimeError(f"def_version={def_version} 无数据")

    levels = {}
    rules = {}
    valids = {}
    params = {}
    display = {}

    for _, row in rows.iterrows():
        key = row["key"]
        group = row["group_name"]
        kind = row["kind"]
        if row["display_name"] is not None:
            display[key] = row["display_name"]

        if kind == "band":
            lv = {"key": key}
            if row["cmp"] is not None:
                lv["cmp"] = row["cmp"]
            levels.setdefault(group, []).append(lv)
            if row["param_num"] is not None:
                params.setdefault(group, {})[key] = float(row["param_num"])

        elif kind == "threshold" or kind == "param":
            if row["param_num"] is not None:
                params.setdefault(group, {})[key] = float(row["param_num"])
            elif row["param_str"] is not None:
                params.setdefault(group, {})[key] = row["param_str"]

        elif kind == "valid":
            rule = row["rule"]
            if isinstance(rule, str):
                rule = json.loads(rule)
            valids[key] = {"rule": rule, "semantic_key": row["semantic_key"], "group": group}

        elif kind == "feature" or kind == "composite":
            rule = row["rule"]
            if isinstance(rule, str):
                rule = json.loads(rule)
            rules[key] = {"rule": rule, "semantic_key": row["semantic_key"]}

    return {
        "def_version": def_version,
        "levels": levels,
        "rules": rules,
        "valids": valids,
        "params": params,
        "display": display,
    }