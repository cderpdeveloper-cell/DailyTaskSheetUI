"use client";

import React, { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search, Check } from "lucide-react";
import { cn } from "@/utils/cn";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  required?: boolean;
  icon?: React.ReactNode;
  options?: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  containerClassName?: string;
  onValueChange?: (value: string) => void;
}

function extractOptionsFromChildren(children: React.ReactNode): SelectOption[] {
  const result: SelectOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      result.push(...extractOptionsFromChildren((child.props as any).children));
      return;
    }
    if (child.type === "option") {
      const props = child.props as React.OptionHTMLAttributes<HTMLOptionElement>;
      const rawValue = props.value !== undefined ? String(props.value) : String(props.children ?? "");
      const label =
        typeof props.children === "string" || typeof props.children === "number"
          ? String(props.children)
          : React.Children.toArray(props.children)
              .map((c) => (typeof c === "string" || typeof c === "number" ? String(c) : ""))
              .join("") || rawValue;
      result.push({
        value: rawValue,
        label,
        disabled: Boolean(props.disabled),
      });
    }
  });
  return result;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      containerClassName,
      label,
      error,
      required,
      icon,
      options: explicitOptions,
      placeholder = "Select...",
      searchPlaceholder = "Search...",
      children,
      value,
      defaultValue,
      onChange,
      onValueChange,
      onBlur,
      disabled,
      name,
      id,
      ...props
    },
    forwardedRef
  ) => {
    const parsedOptions = useMemo(
      () => explicitOptions ?? extractOptionsFromChildren(children),
      [explicitOptions, children]
    );

    const isControlled = value !== undefined;
    const [uncontrolledValue, setUncontrolledValue] = useState<string>(() => {
      if (defaultValue !== undefined) return String(defaultValue);
      return parsedOptions[0]?.value ?? "";
    });

    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [activeIndex, setActiveIndex] = useState(-1);
    const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const hiddenSelectRef = useRef<HTMLSelectElement | null>(null);

    const assignRef = (node: HTMLSelectElement | null) => {
      hiddenSelectRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef) {
        forwardedRef.current = node;
      }
      if (!isControlled && node) {
        setUncontrolledValue((prev) => (prev !== node.value ? node.value : prev));
      }
    };

    // Sync uncontrolled value if react-hook-form reset() updates the hidden <select> DOM value
    useEffect(() => {
      if (!isControlled && hiddenSelectRef.current) {
        const domVal = hiddenSelectRef.current.value;
        if (domVal !== uncontrolledValue) {
          setUncontrolledValue(domVal);
        }
      }
    });

    const currentValue = isControlled ? String(value) : uncontrolledValue;
    const selectedOption = parsedOptions.find((o) => o.value === currentValue);

    const filteredOptions = useMemo(() => {
      const q = search.trim().toLowerCase();
      if (!q) return parsedOptions;
      return parsedOptions.filter((o) => o.label.toLowerCase().includes(q));
    }, [parsedOptions, search]);

    useEffect(() => {
      if (!isOpen) return;

      const updatePosition = () => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const estimatedHeight = 290;
        const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;

        setMenuStyle({
          position: "fixed",
          left: rect.left,
          width: Math.max(rect.width, 180),
          zIndex: 2500,
          ...(openUpward
            ? { bottom: window.innerHeight - rect.top + 4 }
            : { top: rect.bottom + 4 }),
        });
      };

      updatePosition();
      setActiveIndex(-1);
      setSearch("");
      setTimeout(() => searchInputRef.current?.focus(), 0);

      const handleClickOutside = (e: MouseEvent) => {
        const target = e.target as Node;
        if (
          containerRef.current &&
          !containerRef.current.contains(target) &&
          (!menuRef.current || !menuRef.current.contains(target))
        ) {
          setIsOpen(false);
        }
      };

      const handleScrollOrResize = (e: Event) => {
        if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
          return;
        }
        updatePosition();
      };

      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("scroll", handleScrollOrResize, true);
      window.addEventListener("resize", updatePosition);

      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        window.removeEventListener("scroll", handleScrollOrResize, true);
        window.removeEventListener("resize", updatePosition);
      };
    }, [isOpen]);

    const handleSelectValue = (nextValue: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      if (hiddenSelectRef.current) {
        hiddenSelectRef.current.value = nextValue;
        const syntheticEvent = {
          target: hiddenSelectRef.current,
          currentTarget: hiddenSelectRef.current,
        } as React.ChangeEvent<HTMLSelectElement>;
        onChange?.(syntheticEvent);
      }
      onValueChange?.(nextValue);
      setIsOpen(false);
      setSearch("");
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (disabled) return;
      if (!isOpen) {
        if (e.key === "Enter" || e.key === "ArrowDown" || e.key === " ") {
          e.preventDefault();
          setIsOpen(true);
        }
        return;
      }

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setActiveIndex((prev) => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
          break;
        case "ArrowUp":
          e.preventDefault();
          setActiveIndex((prev) => (prev > 0 ? prev - 1 : 0));
          break;
        case "Enter":
          e.preventDefault();
          if (activeIndex >= 0 && activeIndex < filteredOptions.length) {
            const opt = filteredOptions[activeIndex];
            if (!opt.disabled) handleSelectValue(opt.value);
          }
          break;
        case "Escape":
          e.preventDefault();
          setIsOpen(false);
          break;
      }
    };

    return (
      <div className={cn("w-full space-y-1", containerClassName)} ref={containerRef} onKeyDown={handleKeyDown}>
        {label && (
          <label className="text-xs font-bold text-gray-500 uppercase tracking-widest ml-1 block">
            {label}
            {required && <span className="text-rose-500 ml-1 font-bold">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          {/* Hidden native select for react-hook-form register / native form compatibility */}
          <select
            ref={assignRef}
            name={name}
            value={isControlled ? currentValue : undefined}
            defaultValue={!isControlled ? currentValue : undefined}
            onChange={(e) => {
              if (!isControlled) setUncontrolledValue(e.target.value);
              onChange?.(e);
            }}
            onBlur={onBlur}
            disabled={disabled}
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            {...props}
          >
            {parsedOptions.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                {opt.label}
              </option>
            ))}
          </select>

          {icon && (
            <div className="absolute left-3.5 text-gray-400 pointer-events-none z-10 flex items-center">
              {icon}
            </div>
          )}

          <button
            id={id}
            ref={triggerRef}
            type="button"
            disabled={disabled}
            onClick={() => {
              if (!disabled) setIsOpen((prev) => !prev);
            }}
            className={cn(
              "w-full px-4 py-[11px] bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all text-left flex items-center justify-between gap-2 text-sm text-gray-900",
              icon && "pl-10",
              isOpen && "border-blue-500 ring-2 ring-blue-100 bg-white",
              disabled && "opacity-60 cursor-not-allowed bg-gray-100",
              error && "border-red-500 focus:ring-red-200",
              className
            )}
          >
            <span className={cn("truncate", !selectedOption && "text-gray-400")}>
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            <ChevronDown
              className={cn(
                "w-4 h-4 text-gray-400 shrink-0 transition-transform",
                isOpen && "rotate-180 text-blue-500"
              )}
            />
          </button>

          {isOpen &&
            !disabled &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                ref={menuRef}
                style={menuStyle}
                onKeyDown={handleKeyDown}
                className="bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
              >
                <div className="p-2 border-b border-slate-100 bg-slate-50/80">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setActiveIndex(0);
                      }}
                      placeholder={searchPlaceholder}
                      className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-400"
                    />
                  </div>
                </div>
                <div className="max-h-60 overflow-y-auto p-1">
                  {filteredOptions.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-slate-400 text-center">No results found</div>
                  ) : (
                    filteredOptions.map((opt, idx) => {
                      const isSelected = opt.value === currentValue;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={opt.disabled}
                          onClick={() => {
                            if (!opt.disabled) handleSelectValue(opt.value);
                          }}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={cn(
                            "w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors",
                            isSelected
                              ? "bg-blue-50 text-blue-700 font-bold"
                              : opt.disabled
                              ? "opacity-40 cursor-not-allowed text-slate-400"
                              : activeIndex === idx
                              ? "bg-slate-100 text-slate-800"
                              : "text-slate-700 hover:bg-slate-50"
                          )}
                        >
                          <span className="truncate">{opt.label}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>,
              document.body
            )}
        </div>

        {error && <p className="text-xs text-red-500 ml-1 mt-1 animate-pulse">{error}</p>}
      </div>
    );
  }
);

Select.displayName = "Select";
