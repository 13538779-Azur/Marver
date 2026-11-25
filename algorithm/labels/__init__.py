# -*- coding: utf-8 -*-
"""algorithm/labels/__init__.py —— 门面。

职责边界
  只做：re-export。任何逻辑都不许写在这里。
  对外只有五个名字：get / build / check / graph / grade / apply（build 与 check 成对，不可拆开用）。

依赖方向（单向，无横向）
  label_get → label_defs → label_classify → label_apply
"""
from .label_get import get
from .label_defs import build, check, graph
from .label_classify import fold, rule, grade, topo
from .label_apply import apply

__all__ = ["get", "build", "check", "graph", "grade", "apply", "fold", "rule", "topo"]
