// 纯渲染状态灯：颜色 / 形状 / 尺寸全部由调用处传入，组件内不算规则。
import { Square, Circle, Triangle, Pause } from "lucide-react";

type StateLightShape = "square" | "circle" | "triangle" | "pause";
type StateLightSize = "xs" | "sm" | "md" | "lg"; // 👈 扩充为 4 档

const SHAPE_ICON: Record<StateLightShape, React.ElementType> = {
  square: Square,
  circle: Circle,
  triangle: Triangle,
  pause: Pause,
};

// 👈 尺寸映射（根据你的反馈，整体调大了一圈）
const SIZE_PX: Record<StateLightSize, number> = {
  xs: 9,
  sm: 12,
  md: 15,
  lg: 18,
};

export function StateLight({
  color,
  shape,
  size = "md", // 默认使用 md (15px)
}: {
  color: string;      // tailwind 色类，如 "text-orange-500"
  shape: StateLightShape;
  size?: StateLightSize;
}) {
  const Icon = SHAPE_ICON[shape];
  const px = SIZE_PX[size];
  return <Icon className={`shrink-0 ${color}`} size={px} strokeWidth={0} fill="currentColor" />;
}