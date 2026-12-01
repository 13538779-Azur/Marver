import { Textarea } from "@/widgets";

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
    <Textarea
      rows={rows}
      value={value}
      onChange={onChange}
      onBlur={onBlur}
      placeholder={placeholder}
      spellCheck={false}
      // 覆盖内边距与默认字号，保证线条与文字严丝合缝
      className="p-0 text-(--text-sm) font-(--font-mono) min-h-0" 
      style={{
        lineHeight: `${lineHeight}px`,
        minHeight: `${rows * lineHeight + 16}px`,
        padding: "8px 16px",
        backgroundImage: `repeating-linear-gradient(transparent, transparent ${lineHeight - 1}px, rgba(255,255,255,0.06) ${lineHeight - 1}px, rgba(255,255,255,0.06) ${lineHeight}px)`,
        backgroundAttachment: "local",
      }}
    />
  );
}