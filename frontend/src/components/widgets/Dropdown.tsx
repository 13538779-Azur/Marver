import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface DropdownOption {
  value: string | number;
  label: string;
}

interface DropdownProps {
  value: string | number;
  onChange: (value: any) => void;
  options: DropdownOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function Dropdown({ value, onChange, options, placeholder = "请选择...", className = "", disabled }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(o => o.value === value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className={`relative text-sm ${className}`}>
      {/* 触发器 */}
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`flex items-center justify-between h-8 px-3 bg-transparent border rounded-md transition-colors
          ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-white/5"}
          ${isOpen ? "border-primary-base" : "border-border"}
        `}
        style={isOpen ? { borderColor: "#255485" } : {}}
      >
        <span className={`truncate ${!selectedOption ? "text-muted-foreground" : "text-foreground"}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </div>

      {/* 下拉面板 */}
      {isOpen && (
        <div className="absolute z-50 top-[calc(100%+4px)] left-0 w-full bg-[#111827] border border-border rounded-md shadow-xl p-1 animate-in fade-in zoom-in-95 duration-150">
          {options.length === 0 ? (
            <div className="px-2 py-1.5 text-muted-foreground text-center text-xs">无选项</div>
          ) : (
            options.map((opt) => (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`flex items-center justify-between px-2 py-1.5 rounded-sm cursor-pointer transition-colors
                  ${opt.value === value ? "text-[#79a1d4] font-medium" : "text-foreground hover:bg-white/5"}
                `}
              >
                <span className="truncate">{opt.label}</span>
                {opt.value === value && <Check className="w-4 h-4 shrink-0" />}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
