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
  const lineHeight = 28; // 统一行高
  
  return (
    <div className="border border-border rounded-lg bg-card overflow-hidden">
      {/* 外层 div 负责内边距，让文字不贴边框 */}
      <div className="p-3">
        <textarea
          className="w-full bg-transparent text-sm text-[#e2e8f0] outline-none resize-none overflow-y-auto font-mono"
          style={{
            lineHeight: `${lineHeight}px`,
            minHeight: `${rows * lineHeight}px`,
            // 上下内边距设为 0，保证文字和背景线 1:1 贴合
            padding: "0 8px",
            backgroundImage: `repeating-linear-gradient(transparent, transparent ${lineHeight - 1}px, rgba(255,255,255,0.06) ${lineHeight - 1}px, rgba(255,255,255,0.06) ${lineHeight}px)`,
            backgroundAttachment: "local",
            // 让文本从第一行开始就清晰可见
            paddingTop: "0px",
            paddingBottom: "0px"
          }}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          spellCheck={false}
        />
      </div>
    </div>
  );
}