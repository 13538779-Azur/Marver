import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Panel } from "@/containers/Panel";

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
    // 👈 加 z-[60]，只要它比画布的层级高，下拉菜单就不会被盖住
    <div ref={containerRef} className={`relative z-[60] ${className}`}>
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`area area-box area-click ${disabled ? "disabled" : ""}`}
      >
        <span className={`truncate ${!selectedOption ? "text-muted-foreground" : ""}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={`w-(--icon) h-(--icon) shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </div>

      {isOpen && (
        <Panel placement="anchor" width="trigger" size="sm" pad="tight">
          {options.length === 0 ? (
            <div className="item text-muted-foreground">无选项</div>
          ) : (
            options.map((opt) => (
              <div
                key={opt.value}
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`item item-block ${opt.value === value ? "picked" : "hover"}`}
              >
                <span className="truncate">{opt.label}</span>
                {opt.value === value && <Check className="w-(--icon) h-(--icon) shrink-0" />}
              </div>
            ))
          )}
        </Panel>
      )}
    </div>
  );
}
