# -*- coding: utf-8 -*-
import sys
import os
import pandas as pd

_current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(_current_dir, '../../')))

from evaluate.Core import calc_macro_label, calc_micro_label

def add_labels(df: pd.DataFrame, eval_params: dict, label_type="micro") -> pd.DataFrame:
    if '$close' in df.columns:
        df['close'] = df['$close']
        
    if label_type == "macro":
        df['target_label'] = calc_macro_label(df, eval_params)
    else:
        df['target_label'] = calc_micro_label(df, eval_params)
        
    df = df.dropna(subset=['target_label']).copy()
    df['target_label'] = df['target_label'].astype(int)
    return df
