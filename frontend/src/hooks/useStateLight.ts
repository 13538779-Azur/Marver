import type { StateLightShape, StateLightSize } from "@/widgets";
import type { AssetRebuildTaskState } from "@/types/typesAssetRebuild";

// 统一定义输入的业务类型（直接从业务类型派生，彻底对齐）
export type StateLightRole = AssetRebuildTaskState["role"];
export type StateLightStatus = AssetRebuildTaskState["status"];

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
  status: StateLightStatus = "modifying"
): StateLightConfig | null {
  
  // ================= 1. 主线（有形状切换） =================
  if (role === "main") {
    if (status === "hung" || status === "smoking") {
      return { color: "var(--state-doing-fg)", shape: "pause", size: "lg" };
    }
    if (status === "done") {
      return { color: "var(--state-done-fg)", shape: "circle", size: "lg" };
    }
    // modifying (doing)
    return { color: "var(--ar-modifying-main-fg)", shape: "triangle", size: "lg" };
  }

  // ================= 2. 关联文件（始终圆点） =================
  if (role === "related") {
    if (status === "hung" || status === "smoking") {
      return { color: "var(--state-doing-fg)", shape: "circle", size: "md" };
    }
    if (status === "done") {
      return { color: "var(--state-done-fg)", shape: "circle", size: "xs" };
    }
    // modifying (doing)
    return { color: "var(--ar-modifying-related-fg)", shape: "circle", size: "md" };
  }

  // ================= 3. 备忘文件（只有两态，始终圆点） =================
  if (role === "memo") {
    if (status === "done") {
      return { color: "var(--state-done-fg)", shape: "circle", size: "xs" };
    }
    // modifying (doing) - 默认紫色
    return { color: "var(--ar-modifying-memo-fg)", shape: "circle", size: "md" };
  }

  return null;
}