/**
 * useRunProgress —— 运行中的逐步进度。
 *
 * 只做：running 期间轮询"最新进度"，停下即止。
 * 不做：渲染、阶段文案拼装。
 */
import { useEffect, useState } from "react";
import { latestProgress, type ProgressLine } from "@/services/serviceRunner";

export function useRunProgress(running: boolean, interval = 600): ProgressLine[] {
  const [lines, setLines] = useState<ProgressLine[]>([]);

  useEffect(() => {
    if (!running) return;
    let alive = true;
    setLines([]);
    const tick = () => {
      latestProgress()
        .then(d => { if (alive) setLines(d.lines); })
        .catch(() => {});
    };
    tick();
    const id = setInterval(tick, interval);
    return () => { alive = false; clearInterval(id); };
  }, [running, interval]);

  return lines;
}
