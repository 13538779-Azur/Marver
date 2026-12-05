"""migrate_params_init.py —— 初始参数灌库（一次性）

role: 把 band 档位等初始参数按 DEF_VERSION 灌进 params 表
not_do: 不在运行时调用、不做增量与回滚、不校验契约
surface: 直接执行脚本（python scripts/migrate_params_init.py）
debt: 参数与版本号写死在脚本里；已执行，仅作留痕
"""
from infra.core import db
import json

DEF_VERSION = '261103_2100'

# ---------- band 档位（39 行）----------
BAND_ROWS = [
    # P 涨跌
    ('p_change', 'extreme_up',       '极端涨',   9.8),
    ('p_change', 'sharp_up',         '强烈涨',   5.0),
    ('p_change', 'moderate_up',      '中等涨',   2.5),
    ('p_change', 'slight_up',        '轻微涨',   0.5),
    ('p_change', 'negligible_up',    '极微涨',   0.0),
    ('p_change', 'flat',             '平',       0.0),
    ('p_change', 'negligible_down',  '极微跌',   -0.5),
    ('p_change', 'slight_down',      '轻微跌',   -2.5),
    ('p_change', 'moderate_down',    '中等跌',   -5.0),
    ('p_change', 'sharp_down',       '强烈跌',   -9.8),
    ('p_change', 'extreme_down',     '极端跌',   -9.8),
    # Gap 跳空
    ('gap', 'extreme_gap_up',      '极端高开',   9.8),
    ('gap', 'sharp_gap_up',        '强烈高开',   5.0),
    ('gap', 'moderate_gap_up',     '中等高开',   2.5),
    ('gap', 'slight_gap_up',       '轻微高开',   0.5),
    ('gap', 'negligible_gap_up',   '极微高开',   0.0),
    ('gap', 'flat_gap',                '平开',       0.0),
    ('gap', 'negligible_gap_down', '极微低开',   -0.5),
    ('gap', 'slight_gap_down',     '轻微低开',   -2.5),
    ('gap', 'moderate_gap_down',   '中等低开',   -5.0),
    ('gap', 'sharp_gap_down',      '强烈低开',   -9.8),
    ('gap', 'extreme_gap_down',    '极端低开',   -9.8),
    # V 量能（中点 1.0）
    ('volume', 'extreme_expand',    '极端放量',   3.0),
    ('volume', 'sharp_expand',      '强烈放量',   2.0),
    ('volume', 'moderate_expand',   '中等放量',   1.5),
    ('volume', 'slight_expand',     '轻微放量',   1.2),
    ('volume', 'negligible_expand', '极微放量',   1.0),
    ('volume', 'flat_volume',              '平量',       1.0),
    ('volume', 'negligible_shrink', '极微缩量',   0.9),
    ('volume', 'slight_shrink',     '轻微缩量',   0.8),
    ('volume', 'moderate_shrink',   '中等缩量',   0.65),
    ('volume', 'sharp_shrink',      '强烈缩量',   0.5),
    ('volume', 'extreme_shrink',    '极端缩量',   0.5),
    # A 振幅（单向，7 档）
    ('amplitude', 'extreme_amplitude',    '极端波动',     19.6),
    ('amplitude', 'huge_amplitude',       '巨幅波动',     15.0),
    ('amplitude', 'sharp_amplitude',      '强烈波动',     10.0),
    ('amplitude', 'moderate_amplitude',   '中等波动',     5.0),
    ('amplitude', 'slight_amplitude',     '轻微波动',     2.5),
    ('amplitude', 'negligible_amplitude', '极轻微波动',   0.0),
    ('amplitude', 'flat_amplitude',       '无波动',       0.0),
]

# ---------- valid 定义（3 行）----------
VALID_ROWS = [
    ('share_cap_valid', 'share_cap', '股本有效性',
     {'advers_min': 'share_cap_advers_min', 'advers_max': 'share_cap_advers_max',
      'valid_min':  'share_cap_valid_min',  'valid_max':  'share_cap_valid_max'}),
    ('mkt_cap_valid', 'mkt_cap', '市值有效性',
     {'advers_min': 'mkt_cap_advers_min', 'advers_max': 'mkt_cap_advers_max',
      'valid_min':  'mkt_cap_valid_min',  'valid_max':  'mkt_cap_valid_max'}),
    ('stage_low_valid', 'stage_low', '阶段低位有效性',
     {'advers_min': 'stage_low_advers_min', 'advers_max': 'stage_low_advers_max',
      'valid_min':  'stage_low_valid_min',  'valid_max':  'stage_low_valid_max'}),
]

# ---------- valid 阈值（12 行）----------
THRESHOLD_ROWS = [
    ('share_cap', 'share_cap_advers_min', '股本对抗下限', 1.0),
    ('share_cap', 'share_cap_advers_max', '股本对抗上限', 50.0),
    ('share_cap', 'share_cap_valid_min',  '股本合理下限', 2.0),
    ('share_cap', 'share_cap_valid_max',  '股本合理上限', 20.0),
    ('mkt_cap',   'mkt_cap_advers_min',   '市值对抗下限', 0.75),
    ('mkt_cap',   'mkt_cap_advers_max',   '市值对抗上限', 240.0),
    ('mkt_cap',   'mkt_cap_valid_min',    '市值合理下限', 10.0),
    ('mkt_cap',   'mkt_cap_valid_max',    '市值合理上限', 60.0),
    ('stage_low', 'stage_low_advers_min', '阶段低位对抗下限', 1.0),
    ('stage_low', 'stage_low_advers_max', '阶段低位对抗上限', 50.0),
    ('stage_low', 'stage_low_valid_min',  '阶段低位合理下限', 2.5),
    ('stage_low', 'stage_low_valid_max',  '阶段低位合理上限', 25.0),
]


def insert_bands():
    for group, key, display, value in BAND_ROWS:
        db.execute(
            "INSERT INTO params (def_version, `key`, group_name, kind, display_name, param_num) "
            "VALUES (%s, %s, %s, 'band', %s, %s)",
            (DEF_VERSION, key, group, display, value),
        )
    print(f"band: {len(BAND_ROWS)}")


def insert_valids():
    for key, group, display, rule in VALID_ROWS:
        db.execute(
            "INSERT INTO params (def_version, `key`, group_name, kind, display_name, rule, semantic_key) "
            "VALUES (%s, %s, %s, 'valid', %s, %s, %s)",
            (DEF_VERSION, key, group, display, json.dumps(rule), f'valid:{group}'),
        )
    print(f"valid: {len(VALID_ROWS)}")


def insert_thresholds():
    for group, key, display, value in THRESHOLD_ROWS:
        db.execute(
            "INSERT INTO params (def_version, `key`, group_name, kind, display_name, param_num) "
            "VALUES (%s, %s, %s, 'threshold', %s, %s)",
            (DEF_VERSION, key, group, display, value),
        )
    print(f"threshold: {len(THRESHOLD_ROWS)}")


if __name__ == "__main__":
    insert_bands()
    insert_valids()
    insert_thresholds()

    r = db.query(
        "SELECT kind, COUNT(*) AS cnt FROM params WHERE def_version = %s GROUP BY kind",
        (DEF_VERSION,), as_df=True,
    )
    print(r.to_string())