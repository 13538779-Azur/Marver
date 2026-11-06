# tests/test_classify.py 或直接 python -c 跑
from Factory.labels.classify import classify_label

MOCK_LABELS = {
    "p_limit_up": {
        "kind": "feature",
        "rule": {"all": [
            {"left": "p_change", "eq": "p_limit_zone"},
            {"atom": "close_eq_high"},
        ]},
    },
    "one_word_board": {
        "kind": "feature",
        "rule": {"all": [
            {"label": "p_limit_up"},
            {"atom": "open_eq_close"},
        ]},
    },
    "shrink_one_word": {
        "kind": "composite",
        "rule": {"all": [
            {"label": "one_word_board"},
            {"left": "volume", "eq": "v_extreme_shrink"},
        ]},
    },
}

band = {"p_change": "p_limit_zone", "volume": "v_extreme_shrink"}
atom = {"close_eq_high": True, "open_eq_close": False}

r = classify_label(MOCK_LABELS, band, atom)
print(r)
# 预期：{'p_limit_up': True, 'one_word_board': False, 'shrink_one_word': False}