import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export default function Dropdown({
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  className = "",
  menuClassName = "",
  align = "left",
  size = "md",
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null);
  const rootRef = useRef(null);
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    if (!open || !rootRef.current) return;
    const updatePos = () => {
      if (!rootRef.current) return;
      const rect = rootRef.current.getBoundingClientRect();
      setMenuPos({
        top: rect.bottom + 8,
        left: align === "right" ? undefined : rect.left,
        right: align === "right" ? window.innerWidth - rect.right : undefined,
        minWidth: rect.width,
      });
    };
    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open, align]);

  useEffect(() => {
    const onDocClick = (e) => {
      const inTrigger = rootRef.current && rootRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inTrigger && !inMenu) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const selected = options.find((opt) => opt.value === value);
  const triggerPadding = size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-2 text-xs";

  return (
    <div className={`relative inline-block flex-shrink-0 ${className}`} ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`w-full inline-flex items-center justify-between gap-2.5 rounded-full border bg-[#13161c] text-zinc-200 transition-all focus:outline-none whitespace-nowrap ${triggerPadding} ${
          open
            ? "border-emerald-500/40 ring-2 ring-emerald-500/10"
            : "border-white/10 hover:border-white/20"
        }`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 flex-shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-emerald-400" : ""
          }`}
        />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              right: menuPos.right,
              minWidth: menuPos.minWidth,
            }}
            className={`w-max max-w-[260px] rounded-2xl border border-white/10 bg-[#13161c] shadow-2xl p-1.5 z-50 max-h-64 overflow-y-auto ${menuClassName}`}
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                    active
                      ? "bg-emerald-500/15 text-emerald-300 font-medium"
                      : "text-zinc-300 hover:bg-white/[0.06] hover:text-zinc-100"
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
