#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""节点 ID 生成：唯一实现。登记器与校验器都必须从这里取，禁止各自造。"""
from __future__ import annotations

import hashlib


def make_id(name: str) -> str:
    """由函数名派生节点 id：n + sha1(name) 前 10 位。

    函数名全局唯一是前提。改名即换节点，旧 id 转 retired，永不复用。
    """
    if not name or not name.isidentifier():
        raise ValueError(f"非法函数名：{name!r}")
    return "n" + hashlib.sha1(name.encode("utf-8")).hexdigest()[:10]
