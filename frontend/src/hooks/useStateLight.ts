import type { StateLightShape, StateLightSize } from "@/components/widgets/status/StateLight";

// 统一定义输入的业务类型
export type StateLightRole = "main" | "related" | "memo";
export type StateLightStatus = "doing" | "paused" | "done";

// 统一定义输出的渲染配置类型
export interface StateLightConfig {
  color: string;
  shape: StateLightShape;
  size: StateLightSize;
}

/**
 * 状态灯翻译官（纯逻辑，无副作用）
 * 根据业务规则，将角色和状态翻译为视觉属性
 */
export function getStateLightConfig(
  role: StateLightRole,
  status: StateLightStatus = "doing"
): StateLightConfig | null {
  
  // ================= 1. 主线（只对任务） =================
  if (role === "main") {
    // 主线尺寸始终固定为 lg
    if (status === "paused") {
      return { color: "text-gray-500", shape: "pause", size: "lg" };
    }
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "lg" };
    }
    // 默认：进行中
    return { color: "text-red-500", shape: "triangle", size: "lg" };
  }

  // ================= 2. 关联文件 =================
  if (role === "related") {
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "xs" };
    }
    // 默认：进行中（橙色 md）
    return { color: "text-orange-500", shape: "circle", size: "md" };
  }

  // ================= 3. 备忘文件 =================
  if (role === "memo") {
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "xs" };
    }
    // 默认：进行中（蓝色 md）
    return { color: "text-blue-500", shape: "circle", size: "md" };
  }

  return null;
}