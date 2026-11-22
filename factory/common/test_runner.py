# -*- coding: utf-8 -*-
"""
test_runner.py —— 节点级测试执行器
逻辑：
1. 按 DAG 拓扑顺序遍历节点。
2. 每个节点按 stock_input 的模式（单票/组票/全市场），循环执行并收集结果。
3. 读节点配置的 primary_output 判断是否有结果。
4. 落盘 Parquet + stats.json。
5. 异常进报错日志，跑完统一抛出。
"""
import os
import json
import pandas as pd

from infra.core import db
from infra.contracts.tools.time_utils import make_timestamp
from infra.core.paths import DATA_DIR
from infra.contracts.registry import (
    CALC_REGISTRY, ACT_REGISTRY, VERIFY_REGISTRY, EVALUATE_REGISTRY, CLASSIFY_REGISTRY
)

ALL_REGISTRY = {}
ALL_REGISTRY.update(CALC_REGISTRY)
ALL_REGISTRY.update(ACT_REGISTRY)
ALL_REGISTRY.update(VERIFY_REGISTRY)
ALL_REGISTRY.update(EVALUATE_REGISTRY)
ALL_REGISTRY.update(CLASSIFY_REGISTRY)
FLAT_REGISTRY = {k: v["func"] for k, v in ALL_REGISTRY.items()}


def _gen_test_id():
    return make_timestamp()


def _topo_sort(nodes, edges):
    in_degree = {n["id"]: 0 for n in nodes}
    adj = {n["id"]: [] for n in nodes}
    node_map = {n["id"]: n for n in nodes}
    for e in edges:
        adj[e["source"]].append(e["target"])
        in_degree[e["target"]] += 1
    queue = [nid for nid, d in in_degree.items() if d == 0]
    order = []
    while queue:
        cur = queue.pop(0)
        order.append(node_map[cur])
        for nxt in adj[cur]:
            in_degree[nxt] -= 1
            if in_degree[nxt] == 0:
                queue.append(nxt)
    return order


def run_test_dag(dag_json: dict, stock_input: dict, test_id: str = None):
    """
    stock_input: {"mode": "single"/"group"/"full_market", "codes": [...]}
    """
    test_id = test_id or _gen_test_id()
    out_dir = os.path.join(DATA_DIR, "test", test_id)
    os.makedirs(out_dir, exist_ok=True)
    print(f"🚀 test_id: {test_id} | 模式: {stock_input['mode']} | 输出: {out_dir}")

    codes = stock_input["codes"]

    # 一次性拉数据
    codes_str = "','".join(codes)
    df_all = db.query(
        f"SELECT code, date, open, high, low, close, volume, amount "
        f"FROM User_daily WHERE code IN ('{codes_str}') ORDER BY code, date ASC",
        as_df=True)
    if df_all is None or df_all.empty:
        raise ValueError("❌ User_daily 无数据")
    print(f"  股票数: {len(codes)}，行数: {len(df_all)}")

    # 拓扑排序
    ordered_nodes = _topo_sort(dag_json.get("nodes", []), dag_json.get("edges", []))

    error_logs = []           # [(code, step, error)]
    all_step_data = {}        # {node_id: DataFrame(code + 本步输出)}

    for step_i, node in enumerate(ordered_nodes, 1):
        node_id = node["id"]
        n_type = node.get("type") or node.get("data", {}).get("type")
        params = node.get("params", {})
        primary_output = node.get("primary_output")
        stats_cfg = params.get("stats", {})

        func = _resolve_func(n_type)

        # 前面步骤的产出作为本步的额外输入（用于下游依赖）
        prev_merged = _merge_prev(all_step_data, df_all, codes)

        step_rows = []
        for code in codes:
            df_code = df_all[df_all['code'] == code].copy()
            if df_code.empty:
                error_logs.append((code, node_id, "无该股历史数据"))
                continue

            # 把前序产出 merge 进本步 df
            df_code = _merge_prev_into_df(df_code, prev_merged, code)

            ctx = {"df": df_code, "code": code}
            try:
                out = func(ctx, params)
            except Exception as e:
                error_logs.append((code, node_id, str(e)))
                continue

            if not out:
                # 无结果，不记录
                continue

            row = {"code": code}
            for k, v in out.items():
                if isinstance(v, (pd.DataFrame, list, dict)):
                    continue
                row[k] = v
            step_rows.append(row)

        # 落 Parquet
        df_step = pd.DataFrame(step_rows).drop_duplicates(subset=['code'])
        path = os.path.join(out_dir, f"{step_i:02d}_{n_type}.parquet")
        df_step.to_parquet(path, index=False)
        all_step_data[node_id] = df_step
        print(f"  💾 {path}  ({len(df_step)} 只有结果)")

        # 生成 stats.json
        stats = _build_stats(df_step, len(codes), primary_output, stats_cfg)
        stats_path = os.path.join(out_dir, f"{step_i:02d}_{n_type}_stats.json")
        with open(stats_path, "w", encoding="utf-8") as f:
            json.dump(stats, f, ensure_ascii=False, indent=2)
        print(f"  📊 {stats_path}")

    # 汇总报错
    if error_logs:
        err_path = os.path.join(out_dir, "errors.csv")
        pd.DataFrame(error_logs, columns=["code", "step", "error"]).to_csv(err_path, index=False)
        print(f"\n❌ 共 {len(error_logs)} 条报错，明细: {err_path}")
        for c, s, m in error_logs[:5]:
            print(f"  - [{s}] {c}: {m}")
        raise RuntimeError(f"🚨 测试执行完毕，{len(error_logs)} 条报错，请检查 {err_path}")

    print(f"\n✅ 测试全量执行成功: {out_dir}")
    return out_dir


def _merge_prev(all_step_data, df_all, codes):
    """合并所有前序步骤的产出为一张宽表（code + 各步输出列）"""
    if not all_step_data:
        return None
    merged = None
    for df_step in all_step_data.values():
        merged = df_step if merged is None else merged.merge(df_step, on='code', how='outer')
    return merged


def _merge_prev_into_df(df_code, prev_merged, code):
    if prev_merged is None:
        return df_code
    row = prev_merged[prev_merged['code'] == code]
    if row.empty:
        return df_code
    for col in row.columns:
        if col != 'code':
            df_code[col] = row[col].iloc[0]
    return df_code


def _resolve_func(node_name):
    """先查内存注册表；未命中则扫 factory/process/*/{node_name}.py 动态加载。"""
    if node_name in FLAT_REGISTRY:
        return FLAT_REGISTRY[node_name]

    import importlib.util
    base = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "process")
    for sub in os.listdir(base):
        sub_dir = os.path.join(base, sub)
        if not os.path.isdir(sub_dir) or sub.startswith("__"):
            continue
        py = os.path.join(sub_dir, f"{node_name}.py")
        if not os.path.exists(py):
            continue
        mod_name = f"factory.process.{sub}.{node_name}"
        spec = importlib.util.spec_from_file_location(mod_name, py)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        fn = getattr(mod, node_name, None)
        if fn is None:
            raise ValueError(f"❌ {py} 中未找到函数 {node_name}")
        return fn

    raise ValueError(f"❌ 未找到算子: {node_name}（registry 与 factory/process 均未命中）")


def _build_stats(df_step, total_codes, primary_output, stats_cfg=None, params=None):
    """生成 stats.json"""
    stats_cfg = stats_cfg or {}
    total = total_codes
    has_result = 0
    if primary_output and primary_output in df_step.columns:
        has_result = int(df_step[primary_output].notna().sum())
    else:
        has_result = len(df_step)
    stats = {
        "total": total,
        "has_result": has_result,
        "no_result": total - has_result,
    }
    # 分布状态
    field = stats_cfg.get("field")
    bin_size = stats_cfg.get("bin_size")
    if field and bin_size and field in df_step.columns:
        vals = df_step[field].dropna()
        if len(vals) > 0:
            mn, mx = float(vals.min()), float(vals.max())
            bins = []
            cur = mn
            while cur <= mx:
                nxt = cur + bin_size
                cnt = int(((vals >= cur) & (vals < nxt)).sum())
                pct = round(cnt / len(vals) * 100, 2) if len(vals) > 0 else 0.0
                bins.append({"range": f"{cur}-{nxt}", "count": cnt, "pct": pct})
                cur = nxt
            stats["distribution"] = {"field": field, "bin_size": bin_size, "bins": bins}

    if params:
        from calculators.evaluate.evaluate_zone_lib import _evaluate_zone_distribution as evaluate_zone_distribution
        zone_dist = {}
        for f in df_step.columns:
            if f in params and isinstance(params[f], dict) and "min_edge" in params[f]:
                vals = df_step[f].dropna().tolist()
                if vals:
                    zone_dist[f] = evaluate_zone_distribution(vals, params[f])
        if zone_dist:
            stats["zone_distribution"] = zone_dist

    return stats


def _load_params(group_name):
    """从 params 表读最新版本的参数，返回 {key: param_json}。"""
    r = db.query(
        "SELECT MAX(def_version) AS v FROM params WHERE group_name = %s",
        (group_name,), as_df=True)
    if r is None or r.empty or r.iloc[0]["v"] is None:
        raise RuntimeError(f"❌ params 表无 group_name={group_name} 的参数，请人工输入")
    def_version = r.iloc[0]["v"]
    rows = db.query(
        "SELECT `key`, param_json FROM params "
        "WHERE group_name = %s AND def_version = %s AND enabled = 1",
        (group_name, def_version), as_df=True)
    if rows is None or rows.empty:
        raise RuntimeError(f"❌ params 表 def_version={def_version} 无数据")
    out = {}
    for _, row in rows.iterrows():
        v = row["param_json"]
        if isinstance(v, str):
            v = json.loads(v)
        out[row["key"]] = v
    return out


def _load_codes(mode):
    """读取股票池：single/group 读本地 txt；full_market 读库。"""
    from factory.common.stock_input import resolve_stock_input
    if mode == "full_market":
        return resolve_stock_input("full_market")["codes"]
    path = os.path.join(DATA_DIR, "test", "stock_list.txt")
    if not os.path.exists(path):
        raise FileNotFoundError(f"❌ 找不到股票名单: {path}")
    with open(path, "r", encoding="utf-8") as f:
        codes = [ln.strip() for ln in f if ln.strip() and not ln.startswith("#")]
    if not codes:
        raise ValueError("❌ 股票名单为空")
    if mode == "single":
        return codes[:1]
    return codes


def run_test_func(node_name, mode="single"):
    """单函数测试入口：不跑 DAG，动态取函数，params 从表读。"""
    func = _resolve_func(node_name)
    params = _load_params(node_name)
    codes = _load_codes(mode)

    codes_str = "','".join(codes)
    df_all = db.query(
        f"SELECT code, date, open, high, low, close, volume, amount "
        f"FROM User_daily WHERE code IN ('{codes_str}') ORDER BY code, date ASC",
        as_df=True)
    if df_all is None or df_all.empty:
        raise ValueError("❌ User_daily 无数据")

    import glob
    upstream_df = None
    upstream_files = sorted(glob.glob(os.path.join(DATA_DIR, "test", "test_find_d0_*.parquet")))
    if upstream_files:
        latest_file = upstream_files[-1]
        try:
            upstream_df = pd.read_parquet(latest_file)
            print(f"📥 读取上游依赖: {os.path.basename(latest_file)}")
        except Exception as e:
            print(f"⚠️ 读取上游依赖失败: {e}")

    # 一次性加载概要表流通股本（小表 3197 行，0.08s）
    float_share_map = {}
    cap_df = db.query("SELECT pcode, float_share FROM 概要", as_df=True)
    if cap_df is not None and not cap_df.empty:
        for _, r in cap_df.iterrows():
            if r["float_share"] is not None:
                float_share_map[str(r["pcode"])] = float(r["float_share"])
    print(f"📋 概要表加载: {len(float_share_map)} 条流通股本")

    rows = []
    groups = {str(c): g for c, g in df_all.groupby('code')}
    for code in codes:
        g = groups.get(str(code))
        if g is None or g.empty:
            continue
        df_code = g.reset_index(drop=True)
        ctx = {"df": df_code, "code": code}
        if str(code) in float_share_map:
            ctx["float_share"] = float_share_map[str(code)]
        if upstream_df is not None:
            row_up = upstream_df[upstream_df['code'].astype(str) == str(code)]
            if not row_up.empty:
                for col in row_up.columns:
                    if col != 'code':
                        ctx[col] = row_up[col].iloc[0]
        out = func(ctx, params)
        if not out:
            continue
        row = {"code": code}
        for k, v in out.items():
            if isinstance(v, (pd.DataFrame, list, dict)):
                continue
            row[k] = v
        rows.append(row)

    df_step = pd.DataFrame(rows)

    if mode == "single":
        if not rows:
            print("⚠️ 无结果")
            return
        print("  ".join(rows[0].keys()))
        print("  ".join(str(v) for v in rows[0].values()))
        return

    test_id = _gen_test_id()
    base = os.path.join(DATA_DIR, "test", f"test_{node_name}_{test_id}")
    os.makedirs(os.path.dirname(base), exist_ok=True)
    df_step.to_parquet(base + ".parquet", index=False)
    print(f"💾 {base}.parquet  ({len(df_step)} 只有结果)")

    if mode == "full_market":
        cfg = {"field": "d0_dist_end", "bin_size": params.get("bin_size_days", {}).get("bin_size_days")} if "bin_size_days" in params else {}
        stats = _build_stats(df_step, len(codes), "d0_idx", cfg, params)
        with open(base + "_stats.json", "w", encoding="utf-8") as f:
            json.dump(stats, f, ensure_ascii=False, indent=2)
        print(f"📊 {base}_stats.json")


if __name__ == "__main__":
    import sys
    node = sys.argv[1] if len(sys.argv) > 1 else "find_d0"
    mode = sys.argv[2] if len(sys.argv) > 2 else "single"
    run_test_func(node, mode)
