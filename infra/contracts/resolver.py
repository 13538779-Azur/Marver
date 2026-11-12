# -*- coding: utf-8 -*-
"""resolver.py —— 函数解析器

职责：函数名 → 函数对象。纯读取，不碰 DB、不写台账。

搜索范围：
  1. factory/process/{子目录}/{name}.py
  2. factory/calculators/{name}.py

行为：
  - 模块 import 后进 sys.modules，同进程内只执行一次
  - 找不到 raise
"""
import importlib
import os

_BASE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "factory",
)


def _iter_candidates(name):
    """按搜索顺序产出 (模块路径, 文件路径)。"""
    process_dir = os.path.join(_BASE, "process")
    if os.path.isdir(process_dir):
        for sub in sorted(os.listdir(process_dir)):
            sub_dir = os.path.join(process_dir, sub)
            if not os.path.isdir(sub_dir) or sub.startswith("__"):
                continue
            py = os.path.join(sub_dir, f"{name}.py")
            if os.path.exists(py):
                yield f"factory.process.{sub}.{name}", py

    calc_py = os.path.join(_BASE, "calculators", f"{name}.py")
    if os.path.exists(calc_py):
        yield f"factory.calculators.{name}", calc_py


def resolve(name: str):
    """按函数名解析出函数对象。找不到 raise。"""
    if not name:
        raise ValueError("❌ resolve: name 不能为空")

    for module_path, _ in _iter_candidates(name):
        try:
            mod = importlib.import_module(module_path)
        except Exception as e:
            raise RuntimeError(f"❌ import 失败: {module_path} ({e})") from e
        fn = getattr(mod, name, None)
        if fn is not None:
            return fn

    raise ValueError(f"❌ 未找到函数: {name}（process/* 与 calculators/ 均未命中）")
