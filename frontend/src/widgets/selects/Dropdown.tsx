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
    <div ref={containerRef} className={`relative ${className}`}>
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`field field-box field-click ${disabled ? "disabled" : ""} ${isOpen ? "selected" : ""}`}
      >
        <span className={`truncate ${!selectedOption ? "text-muted-foreground" : ""}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={`icon transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </div>

      {isOpen && (
        <div className="panel absolute z-50 top-[calc(100%+4px)] left-0 w-full shadow-xl p-1">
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
                className={`item item-block ${opt.value === value ? "selected" : "hover"}`}
              >
                <span className="truncate">{opt.label}</span>
                {opt.value === value && <Check className="icon shrink-0" />}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
