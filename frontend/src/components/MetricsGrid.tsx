export function MetricsGrid({ taskStatus, resultData }: { taskStatus: string, resultData: any }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {[
        { 
          labelL: "累计涨幅", labelR: "累计天数", 
          valueL: taskStatus === "success" ? resultData.metrics.cumGain : "xxx", 
          valueR: taskStatus === "success" ? `${resultData.metrics.cumDays}天` : "xxx",
          colorL: "text-red-400", colorR: "text-white"
        },
        { 
          labelL: "主升浪涨幅", labelR: "日均涨幅", 
          valueL: taskStatus === "success" ? resultData.metrics.rallyGain : "xxx", 
          valueR: taskStatus === "success" ? resultData.metrics.dailyGain : "xxx",
          colorL: "text-red-400", colorR: "text-red-400"
        },
        { 
          labelL: "最大回撤", labelR: "<-5%回测天数", 
          valueL: taskStatus === "success" ? resultData.metrics.maxDd : "xxx", 
          valueR: taskStatus === "success" ? `${resultData.metrics.ddDays}天` : "xxx",
          colorL: "text-green-400", colorR: "text-white"
        },
        { 
          labelL: "评价", labelR: "", 
          valueL: taskStatus === "success" ? resultData.metrics.grade : "xxx", 
          valueR: "",
          colorL: "text-primary", colorR: ""
        }
      ].map((item, idx) => (
        <div key={idx} className="p-4 rounded-lg border border-border bg-card transition-colors flex flex-col justify-between">
          <div className="flex justify-between w-full text-xs text-muted-foreground mb-2">
            <span>{item.labelL}</span>
            <span>{item.labelR}</span>
          </div>
          <div className="flex justify-between w-full items-baseline">
            <span className={`text-[16px] font-bold ${item.colorL}`}>{item.valueL}</span>
            <span className={`text-[16px] font-bold ${item.colorR}`}>{item.valueR}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
