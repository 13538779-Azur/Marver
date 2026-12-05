"""_template_operator.py —— 节点模板（文件名 `_` 前缀，不参与注册；复制出去改名即用）

节点 = 一个文件一个算子，算子身份 = 文件名 stem。
本文件改名成 my_node.py，就注册成 my_node，CONTRACT["slot"] 也必须是 "my_node"。
前端 key、后端查表、落盘 operator 三处同源，改一处就得改三处。

硬规矩
  1 契约挂模块级 CONTRACT = {...}（纯字面量），不挂到函数上
  2 入口恒为 _run(context, params) -> dict，返回 {列名: 值}，由 runner 更新进 context
  3 本文件其余顶层函数一律 `_` 前缀，它们不进注册表
  4 params 只放标量；一组配置写 params_aux，type=object 必须给 default（键序来源）
  5 reads 必须列到列（table + cols）；df 由 runner 每票注入，不写进 reads
  6 辅助产物写 emit_aux，主流程不依赖；runner 会把它们收进 out["aux"]
"""

CONTRACT = {
    "display_name": "模板节点",
    "slot": "_template_operator",
    "status": "draft",
    "guard": "raise",
    "params": {
        "window": {"type": "number", "default": 5, "desc": "滚动窗口根数"},
    },
    "params_aux": {
        "bin_size": {"type": "number", "default": 20, "desc": "统计分箱根数"},
        # 一组配置的样子（object 必须给 default）：
        # "bands": {"type": "object", "default": {"low": 5, "high": 30}, "desc": "档位边界"},
    },
    "emit": ["sample_value"],
    "emit_aux": ["sample_stats"],
    "depend_on": [],
    "reads": [],
    "calls": [],
}


def _run(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    window = int(params.get("window", 5))
    aux = params.get("aux") or {}
    bin_size = aux.get("bin_size")

    series = _smooth(df, window)
    out = {"sample_value": float(series.iloc[-1])}
    if bin_size is not None:
        out["sample_stats"] = _bin(series, int(bin_size))
    return out


def _smooth(frame, window):
    """辅助函数：`_` 前缀，不进注册表。"""
    return frame["close"].rolling(window, min_periods=1).mean().round(4)


def _bin(series, size):
    """返回 [[起, 止, 计数], ...]，供 emit_aux 使用。"""
    vals = [v for v in series.dropna().tolist() if size > 0]
    if not vals:
        return []
    lo = min(vals)
    n = int((max(vals) - lo) // size) + 1
    counts = [0] * n
    for v in vals:
        counts[min(int((v - lo) // size), n - 1)] += 1
    return [[round(lo + i * size, 4), round(lo + (i + 1) * size, 4), counts[i]] for i in range(n)]
