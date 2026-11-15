import { useState, useEffect } from "react";

export function useSampleTask() {
  const [stockCode, setStockCode] = useState(() => sessionStorage.getItem("marver_stockCode") || "605179");
  const [stockName, setStockName] = useState("-");
  const [isCollected, setIsCollected] = useState(false);
  const [startDate, setStartDate] = useState(() => sessionStorage.getItem("marver_startDate") || "2026-06-29");
  const [endDate, setEndDate] = useState(() => sessionStorage.getItem("marver_endDate") || "2026-10-19");
  const [strategyId, setStrategyId] = useState("");
  const [workOrderList, setWorkOrderList] = useState<any[]>([]);
  
  const [taskStatus, setTaskStatus] = useState<"idle" | "submitting" | "polling" | "success" | "error">(
    () => (sessionStorage.getItem("marver_taskStatus") as any) || "idle"
  );
  const [taskId, setTaskId] = useState<string | null>(() => sessionStorage.getItem("marver_taskId"));
  const [runId, setRunId] = useState<string | null>(() => sessionStorage.getItem("marver_runId"));
  const [errorMsg, setErrorMsg] = useState<string | null>(() => sessionStorage.getItem("marver_errorMsg"));
  const [showQlib, setShowQlib] = useState(false);
  
  const [resultData, setResultData] = useState<any>(() => {
    const saved = sessionStorage.getItem("marver_resultData");
    return saved ? JSON.parse(saved) : null;
  });

  // 监听股票代码变化，自动拉取名称 & 收藏状态
  useEffect(() => {
    if (!stockCode.trim()) {
      setStockName("-");
      setIsCollected(false);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/stock_name/${stockCode.trim()}`)
        .then(res => res.json())
        .then(data => {
          if (data.status === "success") setStockName(data.name);
          else setStockName("-");
        })
        .catch(() => setStockName("-"));
        
      fetch("/api/case_stocks")
        .then(res => res.json())
        .then(data => {
          if (data.status === "success" && data.data) {
            const exists = data.data.some((item: any) => item.code === stockCode.trim());
            setIsCollected(exists);
          }
        })
        .catch(() => setIsCollected(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [stockCode]);

  // 加载最新交易日，更新 endDate
  useEffect(() => {
    fetch("/api/latest_date")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success") setEndDate(data.date);
      })
      .catch(err => console.error("获取最新日期失败", err));
  }, []);

  // 加载工作单列表
  useEffect(() => {
    fetch("/api/work_orders")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success" && data.data.length > 0) {
          setWorkOrderList(data.data);
          if (!strategyId) setStrategyId(data.data[0].name);
        }
      })
      .catch(err => console.error("加载工单列表失败", err));
  }, []);

  // 持久化状态到 sessionStorage
  useEffect(() => {
    sessionStorage.setItem("marver_stockCode", stockCode);
    sessionStorage.setItem("marver_startDate", startDate);
    sessionStorage.setItem("marver_endDate", endDate);
    sessionStorage.setItem("marver_taskStatus", taskStatus);
    if (taskId) sessionStorage.setItem("marver_taskId", taskId); else sessionStorage.removeItem("marver_taskId");
    if (runId) sessionStorage.setItem("marver_runId", runId); else sessionStorage.removeItem("marver_runId");
    if (errorMsg) sessionStorage.setItem("marver_errorMsg", errorMsg); else sessionStorage.removeItem("marver_errorMsg");
    if (resultData) sessionStorage.setItem("marver_resultData", JSON.stringify(resultData)); else sessionStorage.removeItem("marver_resultData");
  }, [stockCode, startDate, endDate, taskStatus, taskId, runId, errorMsg, resultData]);

  const handleSaveCase = async () => {
    if (!stockCode.trim() || stockName === "-") {
      alert("请先输入有效的股票代码并等待名称加载");
      return;
    }
    
    if (isCollected) {
      if (!window.confirm("确定要取消收藏吗？")) return;
      try {
        const res = await fetch(`/api/case_stocks/${stockCode.trim()}`, { method: "DELETE" });
        const data = await res.json();
        if (data.status === "success") {
          setIsCollected(false);
          alert("✅ 已取消收藏");
        } else alert("❌ 取消失败：" + data.msg);
      } catch (err) { alert("请求异常"); }
    } else {
      const tag = window.prompt("请输入收藏标签（如：V型正样本、反例、重点观察）", "V型正样本");
      if (tag === null) return;
      try {
        const res = await fetch("/api/case_stocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: stockCode.trim(), name: stockName, tag: tag || "默认", note: "从前测页收藏" })
        });
        const data = await res.json();
        if (data.status === "success") {
          setIsCollected(true);
          alert("⭐️ 已成功加入案例池！");
        } else alert("❌ 保存失败：" + data.msg);
      } catch (err) { alert("请求异常"); }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskStatus("submitting");
    setErrorMsg(null);
    setResultData(null);
    setRunId(null);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          strategy_id: strategyId,
          codes: [stockCode.trim()],
          target_return: "主升浪", 
          patterns: ["单边下跌"],
          start_date: startDate,
          end_date: endDate,
        }),
      });

      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      setTaskId(data.task_id);
      setTaskStatus("polling");
    } catch (err: any) {
      setErrorMsg(err.message || "提交失败");
      setTaskStatus("error");
    }
  };

  // 轮询
  useEffect(() => {
    if (taskStatus !== "polling" || !taskId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) throw new Error("查询状态失败");
        const data = await res.json();

        if (data.status === "success") {
          setTaskStatus("success");
          setRunId(data.run_id);
          setResultData({
            shapeLabel: data.shape_label || "未知",
            rules: data.rules || "无规则返回",
            pipeline: data.pipeline || { error: "后端未返回 pipeline" },
            features: data.features || {},
            params: {}, 
            metrics: {
              cumGain: data.features?.cumulative_return_total !== undefined ? `${data.features.cumulative_return_total}%` : "xxx",
              cumDays: data.features?.total_gain_days || 0,
              rallyGain: data.features?.rally_cum_gain !== undefined ? `${data.features.rally_cum_gain}%` : "xxx",
              dailyGain: data.features?.rally_daily_avg !== undefined ? `${data.features.rally_daily_avg}%` : "xxx",
              maxDd: data.features?.max_dd !== undefined ? `${data.features.max_dd}%` : "xxx",
              ddDays: data.features?.drawdown_days !== undefined ? data.features.drawdown_days : 0,
              grade: data.features?.rally_A || "未达标" 
            }
          });
          clearInterval(interval);
        } else if (data.status === "failed") {
          setTaskStatus("error");
          setErrorMsg(data.error || "后台计算失败");
          clearInterval(interval);
        }
      } catch (err) {
        console.error("轮询错误", err);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [taskStatus, taskId]);

  return {
    stockCode, setStockCode, stockName,
    startDate, setStartDate, endDate, setEndDate,
    strategyId, setStrategyId, workOrderList,
    taskStatus, errorMsg, resultData, isCollected,
    showQlib, setShowQlib,
    handleSaveCase, handleSubmit
  };
}