# -*- coding: utf-8 -*-
"""Task3 · T03 参数"""

PARAMS = {
    "d2_configs": {
        "AR01": {
            "desc":        "根据 i 选 n，MA(n) 之后不新低",
            "ta_n_small":  15,
            "ta_n_big":    20,
            "n_mid":       60,
        },
    },
}


def get_params() -> dict:
    """返回 {键: 值} 的扁平 dict。"""
    defaults = {k: v["value"] if isinstance(v, dict) and "value" in v else v
                for k, v in PARAMS.items()}
    if not defaults:
        return defaults

    try:
        from infrastructure.core.loader import load_params
        db = load_params("T03")
        if db:
            defaults.update(db)
    except Exception:
        pass

    return defaults
