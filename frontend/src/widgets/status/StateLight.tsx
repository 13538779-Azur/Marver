import { Circle, Triangle, Pause, Square } from "lucide-react";

export type StateLightShape = "circle" | "triangle" | "pause" | "square";
export type StateLightSize = "xs" | "sm" | "md" | "lg";

export interface StateLightProps {
  color: string;      // 传 CSS 颜色表达式（令牌引用），如 "hsl(var(--danger))"
  shape: StateLightShape;
  size?: StateLightSize;
}

const SHAPE_MAP: Record<StateLightShape, React.ElementType> = {
  circle: Circle,
  triangle: Triangle,
  pause: Pause,
  square: Square,
};

const SIZE_MAP: Record<StateLightSize, number> = {
  xs: 9,
  sm: 12,
  md: 15,
  lg: 18,
};

export function StateLight({ color, shape, size = "md" }: StateLightProps) {
  const Icon = SHAPE_MAP[shape];
  const px = SIZE_MAP[size];

  return (
    <Icon 
      className={`shrink-0 ${shape === "triangle" ? "rotate-90" : ""}`}
      style={{ color }} 
      size={px} 
      strokeWidth={0} 
      fill="currentColor" 
    />
  );
}