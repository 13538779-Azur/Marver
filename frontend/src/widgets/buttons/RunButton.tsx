import { Button } from "./Button";
import { Play, Square, PlayCircle } from "lucide-react";
import { ReactNode } from "react";
import type { DoState } from "@/types/typesStateLight";

// 归一自 typesStateLight（原 running→doing、success→done、error→failed）
export type RunStatus = DoState;

interface RunButtonProps {
  status: RunStatus;
  label?: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary";
  onClick: () => void;
}

export function RunButton({
  status,
  label = "运行",
  icon = <Play />,
  variant = "primary",
  onClick,
}: RunButtonProps) {
  // 运行中：直接变成中止按钮
  if (status === "doing") {
    return (
      <Button
        variant="danger" // 使用现有的 danger 变体，或者根据你的 UI 规范改
        onClick={onClick}
        icon={<Square className="fill-current" />}
      >
        中止
      </Button>
    );
  }

  // 暂停/断点：点击继续
  if (status === "paused") {
    return (
      <Button
        variant="primary"
        onClick={onClick}
        icon={<PlayCircle />}
      >
        继续
      </Button>
    );
  }

  // 初始态 / 成功态 / 失败态：显示原本的启动按钮
  // （成功和失败通常靠外部 `<Feedback>` 组件展示，按钮本身保持原样供再次点击）
  return (
    <Button
      variant={variant}
      onClick={onClick}
      icon={icon}
    >
      {label}
    </Button>
  );
}