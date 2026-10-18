## 命名规则（全后缀）


## {是什么}_{步骤}

是什么：
  GE              收益评价（整体）
  D_start / D_end 起点日 / 终点日
  W_start / W_end 窗口起止
  close_D_start   起点日收盘价
  close_D_end     终点日收盘价
  Cum             累计涨幅
  i               间隔交易日数
  eva_S / eva_A   阈值

步骤：
  t0  T0 步骤（基础池）
  t1  T1 步骤后
  t2  T2 步骤后
  ...
```

## T0 的完整字段

```
GE_t0               T0 步的收益评价（S/A/B/C/D）
Cum_t0              累计涨幅
D_start_t0          起点日
D_end_t0            终点日
W_start_t0          窗口起点
W_end_t0            窗口终点
close_D_start_t0    起点日收盘价
close_D_end_t0      终点日收盘价
i_t0                间隔天数
```

## T1 步产生的那套（由 T0/GE 触发）

```
GE_t1
Cum_t1
D_start_t1
D_end_t1
close_D_start_t1
close_D_end_t1
i_t1
```

W_dstart_lo_t0          起点窗口下限
W_dstart_hi_t0          起点窗口上限
W_range_lo_t0           计算范围下限
W_range_hi_t0           计算范围上限

---
