import { Button } from "./Button";
import { Play, Square, PlayCircle } from "lucide-react";
import { ReactNode } from "react";
import type { DoState } from "@/types/typesStateLight";

// 归一自 typesStateLight（原 running→doing、success→done、error→failed）
export type RunStatus = DoState;

// 继承基座按钮全部原生属性（title/aria-*/type 等），抽出本组件接管的字段
interface RunButtonProps
  extends Omit<React.ComponentPropsWithoutRef<"button">, "onClick"> {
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
  disabled,
  ...props
}: RunButtonProps) {
  // 运行中：直接变成中止按钮（中止不受 disabled 限制——能停必须可点）
  if (status === "doing") {
    return (
      <Button
        variant="danger"
        onClick={onClick}
        icon={<Square className="fill-current" />}
        {...props}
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
        disabled={disabled}
        {...props}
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
      disabled={disabled}
      {...props}
    >
      {label}
    </Button>
  );
}
