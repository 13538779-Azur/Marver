import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

plt.rcParams['font.sans-serif'] = ['Arial Unicode MS']
plt.rcParams['axes.unicode_minus'] = False

df = pd.read_csv('data/quadrant.csv')
df = df.dropna(subset=['X', 'Y'])

# 裁掉极端值
df_plot = df[(df['X'] < 3) & (df['Y'] < 6)]
print(f'原始 {len(df)}  裁后 {len(df_plot)}')
print(f'被裁掉的：')
print(df[~((df['X'] < 3) & (df['Y'] < 6))][['code','X','Y','类型','Cum']].to_string(index=False))

COLORS = {
    '缩量平稳': '#1f77b4',
    '缩量震荡': '#ff7f0e',
    '放量平稳': '#2ca02c',
    '放量震荡': '#d62728',
}

fig, ax = plt.subplots(figsize=(13, 9))

for t, c in COLORS.items():
    sub = df_plot[df_plot['类型'] == t]
    ax.scatter(sub['X'], sub['Y'], c=c, s=35, alpha=0.7,
               edgecolors='white', linewidths=0.5,
               label=f'{t} ({len(sub)})')

ax.axvline(0.8, color='gray', linestyle='--', linewidth=1)
ax.axhline(1.2, color='gray', linestyle='--', linewidth=1)

ax.set_xlim(0, 2.5)
ax.set_ylim(0, 5)
ax.set_xlabel('X = CV2 / CV1  (量比：缩量 ←→ 放量)', fontsize=12)
ax.set_ylabel('Y = CV3 / CV2  (后期震荡比)', fontsize=12)
ax.set_title(f'{len(df_plot)} 支 四象限 (X=0.8, Y=1.2)', fontsize=14)
ax.legend(loc='best', fontsize=11)
ax.grid(alpha=0.3)

plt.tight_layout()
plt.savefig('data/quadrant_plot.png', dpi=130)
print('已保存 data/quadrant_plot.png')
