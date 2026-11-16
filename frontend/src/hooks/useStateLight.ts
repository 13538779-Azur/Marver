export type StateLightConfig = {
  color: string;
  shape: "circle" | "triangle" | "pause";
  size: "xs" | "sm" | "md" | "lg";
};

export function useStateLight() {
  /**
   * 根据业务状态返回对应的状态灯配置（不包含渲染）
   */
  const getLightConfig = (role?: string, status?: string): StateLightConfig | null => {
    if (!role && !status) return null;

    // 1. 已完成：超小绿圆点
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "xs" };
    }

    // 2. 挂起/冒烟：小号蓝色暂停键
    if (status === "hung" || status === "smoking") {
      return { color: "text-blue-500", shape: "pause", size: "sm" };
    }

    // 3. 当前任务：大号红色三角形
    if (role === "main") {
      return { color: "text-red-500", shape: "triangle", size: "lg" };
    }

    // 4. 关联/备忘：中号橙色圆点
    if (role === "related") {
      return { color: "text-orange-500", shape: "circle", size: "md" };
    }

    // 5. 备用：中号灰色圆点
    if (status === "standby") {
      return { color: "text-gray-500", shape: "circle", size: "md" };
    }

    return null;
  };

  return { getLightConfig };
}