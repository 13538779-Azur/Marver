// 纯渲染状态灯：颜色 / 形状 / 尺寸全部由调用处传入，组件内不算规则。
import { Square, Circle, Triangle, Pause } from "lucide-react";

type StateLightShape = "square" | "circle" | "triangle" | "pause";
type StateLightSize = "sm" | "md" | "lg";

const SHAPE_ICON: Record<StateLightShape, React.ElementType> = {
  square: Square,
  circle: Circle,
  triangle: Triangle,
  pause: Pause,
};

const SIZE_PX: Record<StateLightSize, number> = {
  sm: 12,
  md: 14,
  lg: 16,
};

export function StateLight({
  color,
  shape,
  size = "md",
}: {
  color: string;      // tailwind 色类，如 "text-orange-500"
  shape: StateLightShape;
  size?: StateLightSize;
}) {
  const Icon = SHAPE_ICON[shape];
  const px = SIZE_PX[size];
  return <Icon className={`shrink-0 ${color}`} size={px} strokeWidth={0} fill="currentColor" />;
}
