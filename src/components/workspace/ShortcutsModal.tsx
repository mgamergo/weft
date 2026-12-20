"use client";

import { X } from "lucide-react";
import { useWorkspace } from "./WorkspaceContext";

const SHORTCUTS = [
  { keys: ["1"], desc: "Today (Twos quick capture & carry-over)" },
  { keys: ["2"], desc: "Tasks & Calendar (Amplenote Task Score & timeblocks)" },
  { keys: ["3"], desc: "Horizons (TimeStripe Day → Life goals)" },
  { keys: ["4"], desc: "Whiteboards (Heptabase spatial canvas)" },
  { keys: ["5"], desc: "Objects (Anytype typed views & schema)" },
  { keys: ["⌘", "K"], desc: "Open Command Palette / global search" },
  { keys: ["⌘", "J"], desc: "Open Quick Capture from anywhere" },
  { keys: ["?"], desc: "Toggle keyboard shortcuts guide" },
  { keys: ["Esc"], desc: "Close inspector or dialog" },
];

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen } = useWorkspace();
  if (!shortcutsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]"
      onClick={() => setShortcutsOpen(false)}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl border border-[var(--weft-border-strong)] bg-[var(--weft-surface)] p-5 shadow-2xl weft-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3">
          <h2 className="text-base font-semibold text-[var(--weft-ink)]">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={() => setShortcutsOpen(false)}
            className="rounded-lg p-1 text-[var(--weft-ink-muted)] hover:bg-[var(--weft-surface-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="divide-y divide-[var(--weft-border)]">
          {SHORTCUTS.map((s) => (
            <div
              key={s.desc}
              className="flex items-center justify-between py-2 text-xs"
            >
              <span className="text-[var(--weft-ink-secondary)]">{s.desc}</span>
              <div className="flex items-center gap-1">
                {s.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-md border border-[var(--weft-border-strong)] bg-[var(--weft-surface-muted)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--weft-ink)]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
