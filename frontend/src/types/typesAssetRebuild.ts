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
      return { color: "text-blue-500", shape: "pause", size: "lg" };
    }
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "lg" };
    }
    // modifying (doing)
    return { color: "text-red-500", shape: "triangle", size: "lg" };
  }

  // ================= 2. 关联文件（始终圆点） =================
  if (role === "related") {
    if (status === "hung" || status === "smoking") {
      return { color: "text-blue-500", shape: "circle", size: "md" };
    }
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "xs" };
    }
    // modifying (doing)
    return { color: "text-orange-500", shape: "circle", size: "md" };
  }

  // ================= 3. 备忘文件（只有两态，始终圆点） =================
  if (role === "memo") {
    if (status === "done") {
      return { color: "text-green-500", shape: "circle", size: "xs" };
    }
    // modifying (doing) - 默认紫色
    return { color: "text-purple-500", shape: "circle", size: "md" };
  }

  return null;
}