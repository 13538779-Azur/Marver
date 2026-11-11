# -*- coding: utf-8 -*-
def _safe_int(val, default):
    try:
        if val is None or val == "": return default
        return int(val)
    except (ValueError, TypeError):
        return default
