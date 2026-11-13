interface StandardInputModuleProps {
  rows?: number;
  value: string;
  onChange: (val: string) => void;
  onBlur?: () => void;
  placeholder?: string;
}

export function StandardInputModule({
  rows = 9,
  value,
  onChange,
  onBlur,
  placeholder
}: StandardInputModuleProps) {
  // 精确匹配 text-sm(14px) 的视觉，设定 26px 行高
  const lineHeight = 26;
  const paddingY = 8;
  const minHeight = rows * lineHeight + paddingY * 2;

  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      <textarea
        className="w-full bg-transparent text-sm text-[#e2e8f0] outline-none resize-none overflow-y-auto font-mono"
        style={{
          lineHeight: `${lineHeight}px`,
          minHeight: `${minHeight}px`,
          padding: `${paddingY}px 16px`,
          // 用 repeating-linear-gradient 确保线条严格对齐
          backgroundImage: `repeating-linear-gradient(transparent, transparent ${lineHeight - 1}px, rgba(255,255,255,0.06) ${lineHeight - 1}px, rgba(255,255,255,0.06) ${lineHeight}px)`,
          backgroundAttachment: "local",
        }}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
      />
    </div>
  );
}