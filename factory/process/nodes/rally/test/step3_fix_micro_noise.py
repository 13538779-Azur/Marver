# -*- coding: utf-8 -*-
"""
第3步：修理一次极小毛刺
1. 读取 step2 的波段数据。
2. 找出涨幅在 (-1.25%, 1.25%) 之间的平盘/微型波段作为毛刺。
3. 按绝对值从小到大排序，依次尝试吞噬。
4. 若毛刺前后波段同向，则三段合一。
5. 输出：覆盖输出目录的文件，并增加【修正后波段ID】列。
（注：1.25% 阈值在正式代码中应从参数表读取，当前写死）
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    os.makedirs(base_dir, exist_ok=True)

    print("🚀 执行【第3步：修理极小毛刺】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step2_bands.csv")
        if not os.path.exists(csv_path):
            print(f"❌ 找不到: {csv_path}")
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 1. 从 DataFrame 组装出独立的波段列表
        # 我们根据 '波段类型' 变化来切出真实的波段对象
        segments = []
        current_type = None
        start_idx = 0
        
        for i in range(len(df)):
            seg_type = df.loc[i, '波段类型']
            if pd.isna(seg_type):
                continue
                
            if current_type is None:
                current_type = seg_type
                start_idx = i
            elif seg_type != current_type:
                # 结算
                segments.append({
                    "type": current_type,
                    "start_idx": start_idx,
                    "end_idx": i - 1,
                    "gain": df.loc[start_idx, '波段累加涨幅'] # 波段涨幅是一样的，取第一行
                })
                current_type = seg_type
                start_idx = i
                
        # 收尾
        segments.append({
            "type": current_type,
            "start_idx": start_idx,
            "end_idx": len(df) - 1,
            "gain": df.loc[start_idx, '波段累加涨幅']
        })

        # 2. 找出所有毛刺，并按绝对值从小到大排序
        threshold = 1.25
        noise_candidates = []
        
        for idx, s in enumerate(segments):
            if -threshold < s["gain"] < threshold:
                noise_candidates.append({
                    "idx": idx,
                    "abs_gain": abs(s["gain"])
                })
                
        noise_candidates.sort(key=lambda x: x["abs_gain"])
        
        # 3. 核心吞噬逻辑
        # 由于我们会有合并操作，segments 的索引会变化。为了稳妥，我们每次通过对象 id 或动态查找定位
        # 这里使用一个简单粗暴的做法：每次删除后，重新计算列表状态，再重新获取下一个候选者
        # （因为候选者列表是基于旧索引的，合并后索引会变）
        
        for noise in noise_candidates:
            # 重新在最新 segments 列表中寻找这个毛刺所在的波段
            target_gain = segments[noise["idx"]]["gain"] if noise["idx"] < len(segments) else None
            if target_gain is None: continue
            
            # 找到当前毛刺在列表中的真实索引
            curr_idx = -1
            for i, s in enumerate(segments):
                if s["gain"] == target_gain and abs(s["gain"]) < threshold:
                    curr_idx = i
                    break
                    
            if curr_idx == -1: continue
            if curr_idx == 0 or curr_idx == len(segments) - 1: continue
            
            prev_seg = segments[curr_idx - 1]
            next_seg = segments[curr_idx + 1]
            
            # 判定上下文：前后是否同向
            if prev_seg["type"] == next_seg["type"]:
                # 执行合并
                merged_seg = {
                    "type": prev_seg["type"],
                    "start_idx": prev_seg["start_idx"],
                    "end_idx": next_seg["end_idx"],
                    "gain": round(prev_seg["gain"] + segments[curr_idx]["gain"] + next_seg["gain"], 2)
                }
                
                # 替换列表中的这三段
                segments[curr_idx - 1] = merged_seg
                del segments[curr_idx:curr_idx+2]

        # 4. 将修正后的波段写回 DataFrame
        df['修正后波段ID'] = None
        
        for wave_id, s in enumerate(segments, 1):
            real_start = s["start_idx"]
            # 如果该波段包含了D0（索引0），则从索引1开始标注
            if real_start == 0:
                real_start = 1
            
            if real_start <= s["end_idx"]:
                df.loc[real_start:s["end_idx"], '修正后波段ID'] = wave_id
                
        # 强制 D0 起点为 0
        if len(df) > 0:
            df.loc[0, '修正后波段ID'] = 0

        # 5. 覆盖保存
        out_path = os.path.join(base_dir, f"{code}_step3_fixed.csv")
        df.to_csv(out_path, index=False)
        print(f"✅ {code} 完成 | 吞噬后剩余 {len(segments)} 段 | 保存至: {out_path}")

if __name__ == "__main__":
    main()
