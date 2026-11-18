import { PageHeader } from "../../containers/PageHeader";
type Row = {
  oldFile: string;
  oldFunc: string;
  newFile: string;
  newFunc: string;
  status: "改名" | "不变" | "已删" | "移走" | "改名+移文件";
};

const ROWS: Row[] = [
  { oldFile: "indicators.py", oldFunc: "calc_daily_indicators", newFile: "indicators_lib.py", newFunc: "_daily_indicators", status: "改名" },
  { oldFile: "indicators.py", oldFunc: "calc_ta3_ta5", newFile: "indicators_lib.py", newFunc: "_ta3_ta5", status: "改名" },
  { oldFile: "indicators.py", oldFunc: "calc_mean_indicators", newFile: "indicators_lib.py", newFunc: "_mean_indicators", status: "改名" },
  { oldFile: "indicators.py", oldFunc: "calc_turnover_daily", newFile: "indicators_lib.py", newFunc: "_turnover_daily", status: "改名" },
  { oldFile: "indicators.py", oldFunc: "calc_turnover_ma5", newFile: "indicators_lib.py", newFunc: "_turnover_ma5", status: "改名" },
  { oldFile: "indicators.py", oldFunc: "calc_kline_indicators", newFile: "kline_lib.py", newFunc: "_kline_indicators", status: "改名+移文件" },
  { oldFile: "indicators.py", oldFunc: "calc_ohlc_pct", newFile: "kline_lib.py", newFunc: "_ohlc_pct", status: "改名+移文件" },
  { oldFile: "indicators.py", oldFunc: "dag_calc_daily_indicators", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "indicators.py", oldFunc: "dag_calc_mean_indicators", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "indicators.py", oldFunc: "dag_calc_kline_indicators", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "indicators.py", oldFunc: "dag_calc_ohlc_pct", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "indicators.py", oldFunc: "dag_calc_turnover_daily", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "indicators.py", oldFunc: "dag_calc_turnover_ma5", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "base_calculators.py", oldFunc: "calc_cum_return", newFile: "cum_return.py", newFunc: "_cum_return", status: "改名" },
  { oldFile: "base_calculators.py", oldFunc: "op_calc_cum_return", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "standard_evaluator.py", oldFunc: "_compare_thresholds", newFile: "evaluate_zone_lib.py", newFunc: "_compare_thresholds", status: "不变" },
  { oldFile: "standard_evaluator.py", oldFunc: "evaluate_zone", newFile: "evaluate_zone_lib.py", newFunc: "_evaluate_zone", status: "改名" },
  { oldFile: "standard_evaluator.py", oldFunc: "evaluate_zone_distribution", newFile: "evaluate_zone_lib.py", newFunc: "_evaluate_zone_distribution", status: "改名" },
  { oldFile: "standard_evaluator.py", oldFunc: "evaluate_zone_op", newFile: "—", newFunc: "—", status: "已删" },
  { oldFile: "standard_stats.py", oldFunc: "standard_stats", newFile: "standard_stats.py", newFunc: "_standard_stats", status: "改名" },
  { oldFile: "abu_tags.py", oldFunc: "check_signal", newFile: "abu_tags.py", newFunc: "_check_signal", status: "改名" },
  { oldFile: "abu_tags.py", oldFunc: "find_d3_by_abu", newFile: "abu_tags.py", newFunc: "_find_d3_by_abu", status: "改名" },
  { oldFile: "abu_tags.py", oldFunc: "scan_false_signals", newFile: "abu_tags.py", newFunc: "_scan_false_signals", status: "改名" },
  { oldFile: "abu_tags.py", oldFunc: "check_feature_u", newFile: "abu_tags.py", newFunc: "_check_feature_u", status: "改名" },
  { oldFile: "kline_shape.py", oldFunc: "calc_kline_shape", newFile: "kline_shape.py", newFunc: "_kline_shape", status: "改名" },
  { oldFile: "kline_shape.py", oldFunc: "classify_kline_shape", newFile: "kline_shape.py", newFunc: "_classify_kline_shape", status: "改名" },
  { oldFile: "volume_convert.py", oldFunc: "dod_to_ma", newFile: "volume_convert.py", newFunc: "_dod_to_ma", status: "改名" },
  { oldFile: "volume_convert.py", oldFunc: "ma_to_dod", newFile: "volume_convert.py", newFunc: "_ma_to_dod", status: "改名" },
  { oldFile: "volume_convert.py", oldFunc: "convert_volume_params", newFile: "volume_convert.py", newFunc: "_convert_volume_params", status: "改名" },
  { oldFile: "eval_axis.py", oldFunc: "_calc_eval_axis", newFile: "eval_axis.py", newFunc: "_calc_eval_axis", status: "不变" },
  { oldFile: "features.py", oldFunc: "calc_cumulative_return", newFile: "—", newFunc: "—", status: "移走" },
  { oldFile: "features.py", oldFunc: "calc_phase_stats", newFile: "—", newFunc: "—", status: "移走" },
  { oldFile: "features.py", oldFunc: "calc_daily_probes", newFile: "—", newFunc: "—", status: "移走" },
  { oldFile: "features.py", oldFunc: "calc_refine_features", newFile: "—", newFunc: "—", status: "移走" },
  { oldFile: "features.py", oldFunc: "is_d0x_feature", newFile: "—", newFunc: "—", status: "移走" },
];

const STATUS_STYLE: Record<Row["status"], string> = {
  改名: "text-blue-400",
  不变: "text-gray-400",
  "改名+移文件": "text-amber-400",
  已删: "text-red-400",
  移走: "text-purple-400",
};

export function RallyPreview() {
  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <PageTitle>calculators 重构对比</PageTitle>
        <p className="text-xs text-[#94a3b8]">
          旧包 factory/calculators.bak → 新包 calculators/ ｜ 共 {ROWS.length} 条
        </p>
      </div>

      <div className="border border-border rounded-lg bg-card overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-muted/10 text-[#94a3b8]">
            <tr>
              <th className="py-2 px-3">旧文件</th>
              <th className="py-2 px-3">旧函数</th>
              <th className="py-2 px-3">→</th>
              <th className="py-2 px-3">新文件</th>
              <th className="py-2 px-3">新函数</th>
              <th className="py-2 px-3">状态</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r, i) => (
              <tr key={i} className="border-b border-border/40 hover:bg-muted/10">
                <td className="py-1.5 px-3 font-mono text-[#94a3b8]">{r.oldFile}</td>
                <td className="py-1.5 px-3 font-mono">{r.oldFunc}</td>
                <td className="py-1.5 px-3 text-[#475569]">→</td>
                <td className="py-1.5 px-3 font-mono text-[#94a3b8]">{r.newFile}</td>
                <td className="py-1.5 px-3 font-mono">{r.newFunc}</td>
                <td className={`py-1.5 px-3 ${STATUS_STYLE[r.status]}`}>{r.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-[#94a3b8] flex gap-4">
        {Object.entries(STATUS_STYLE).map(([k, v]) => (
          <span key={k} className={v}>● {k}</span>
        ))}
      </div>
    </div>
  );
}
