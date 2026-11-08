# -*- coding: utf-8 -*-
"""测试：基于“高点突破即趋势延续”的波段平滑算法"""
import sys, os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../..")))

import pandas as pd
from infra.core import db
from factory.process.nodes.anchors import node_find_d0, node_find_d5

STOCKS = ['002900', '002141', '002212', '603823']

def get_stock_df(code):
    sql = f"""
        SELECT * FROM (
            SELECT 日期, 开盘, 最高, 最低, 收盘, 成交量 
            FROM User_daily 
            WHERE 代码 = '{code}' 
            ORDER BY 日期 DESC 
            LIMIT 300
        ) as t ORDER BY 日期 ASC
    """
    df = db.query(sql, as_df=True)
    if df is None or df.empty: return None
    for col in ['开盘', '最高', '最低', '收盘', '成交量']:
        df[col] = pd.to_numeric(df[col], errors='coerce')
    return df

def find_peaks_and_troughs(df, d0_idx, d5_idx, noise_threshold=0.01):
    """第一步：找基础极值点（带噪音过滤）"""
    seg = df.loc[d0_idx:d5_idx].copy()
    if len(seg) < 2: return []
    
    closes = seg['收盘'].values
    dates = seg.index.tolist()
    
    points = []
    # 初始点
    points.append({"type": "start", "idx": 0, "date": str(dates[0]), "price": closes[0]})
    
    trend = 0 # 0=未知, 1=向上, -1=向下
    extreme_price = closes[0]
    extreme_idx = 0
    
    for i in range(1, len(closes)):
        price = closes[i]
        
        # 涨幅或者跌幅超过噪音阈值，我们才认为趋势开始
        if trend == 0:
            if price > extreme_price * (1 + noise_threshold):
                trend = 1
                extreme_price = price
                extreme_idx = i
            elif price < extreme_price * (1 - noise_threshold):
                trend = -1
                extreme_price = price
                extreme_idx = i
        elif trend == 1: # 向上
            if price > extreme_price:
                extreme_price = price
                extreme_idx = i
            elif price < extreme_price * (1 - noise_threshold):
                # 确认了一个波峰
                points.append({"type": "peak", "idx": extreme_idx, "date": str(dates[extreme_idx]), "price": extreme_price})
                trend = -1
                extreme_price = price
                extreme_idx = i
        elif trend == -1: # 向下
            if price < extreme_price:
                extreme_price = price
                extreme_idx = i
            elif price > extreme_price * (1 + noise_threshold):
                # 确认了一个波谷
                points.append({"type": "trough", "idx": extreme_idx, "date": str(dates[extreme_idx]), "price": extreme_price})
                trend = 1
                extreme_price = price
                extreme_idx = i
                
    # 收尾
    if trend == 1:
        points.append({"type": "peak", "idx": extreme_idx, "date": str(dates[extreme_idx]), "price": extreme_price})
    elif trend == -1:
        points.append({"type": "trough", "idx": extreme_idx, "date": str(dates[extreme_idx]), "price": extreme_price})
        
    points.append({"type": "end", "idx": len(closes)-1, "date": str(dates[-1]), "price": closes[-1]})
    
    return points

def smooth_points(points):
    """第二步：核心平滑逻辑 —— 如果后面的波峰/波谷比前面的高/低，说明趋势没断"""
    if len(points) <= 3:
        return points

    # 至少保留首尾
    simplified = [points[0]]
    
    for i in range(1, len(points) - 1):
        curr = points[i]
        prev = simplified[-1]
        
        # 如果当前点和前一个点类型相同，且当前点更极端，替换掉前一个点
        if curr["type"] == prev["type"]:
            if curr["type"] == "peak" and curr["price"] > prev["price"]:
                simplified[-1] = curr
            elif curr["type"] == "trough" and curr["price"] < prev["price"]:
                simplified[-1] = curr
        else:
            # 重点：如果是 peak-trough-peak，且后一个 peak 比前一个 peak 高，说明趋势没断，吃掉 trough
            if curr["type"] == "trough" and i + 1 < len(points) - 1:
                next_point = points[i+1]
                if next_point["type"] == "peak" and next_point["price"] > prev["price"]:
                    # 洗盘，忽略这个 trough 以及前一个 peak
                    continue 
            # 同理：如果是 trough-peak-trough，且后一个 trough 更低，忽略
            if curr["type"] == "peak" and i + 1 < len(points) - 1:
                next_point = points[i+1]
                if next_point["type"] == "trough" and next_point["price"] < prev["price"]:
                    continue
                    
            simplified.append(curr)
            
    simplified.append(points[-1])
    
    # 递归进行二次平滑，直到稳定
    if len(simplified) < len(points):
        return smooth_points(simplified)
    return simplified

def main():
    for code in STOCKS:
        df = get_stock_df(code)
        if df is None: continue
        
        context = {"df": df}
        res_d0 = node_find_d0(context, params={})
        if not res_d0 or not res_d0.get("has_d0"): continue
        
        context["d0_idx"] = res_d0["d0_idx"]
        res_d5 = node_find_d5(context, params={})
        if not res_d5 or not res_d5.get("has_d5"): continue
        
        d0_idx = res_d0["d0_idx"]
        d5_idx = res_d5["d5_idx"]
        
        # 1. 粗找极值点（带 1% 噪音过滤）
        raw_points = find_peaks_and_troughs(df, d0_idx, d5_idx, noise_threshold=0.01)
        
        # 2. 平滑极值点（高点突破则吞噬）
        smooth_pts = smooth_points(raw_points)
        
        print(f"=============================================")
        print(f"📊 股票代码: {code}")
        print(f"   D0: {res_d0['d0_date']} | D5: {res_d5['d5_date']}")
        print(f"   原始极值点数: {len(raw_points)} -> 平滑后点数: {len(smooth_pts)}")
        print(f"   --- 最终波峰/波谷明细 ---")
        
        for p in smooth_pts:
            tag = ""
            if p["type"] == "start": tag = "起点"
            elif p["type"] == "end": tag = "终点"
            elif p["type"] == "peak": tag = "🔺 波峰"
            elif p["type"] == "trough": tag = "🔻 波谷"
            print(f"   {tag} | {p['date']} | 价格: {p['price']:.2f}")

if __name__ == "__main__":
    main()
