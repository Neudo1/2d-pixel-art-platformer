import { useEffect, useRef, type KeyboardEvent } from "react";
import { cn } from "../utils/cn";
import { PixelIcon } from "./PixelIcon";

export interface MenuOption {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  detail?: string;
}

/** Lista de opções navegável por setas, W/S, Enter, mouse e toque. */
export function MenuList({ options, className }: { options: MenuOption[]; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
  }, []);

  const move = (e: KeyboardEvent) => {
    const dir = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code];
    if (!dir) return;
    e.preventDefault();
    const items = [...ref.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(i + dir + items.length) % items.length]?.focus();
  };

  return (
    <ul ref={ref} onKeyDown={move} className={cn("flex flex-col", className)}>
      {options.map((o) => (
        <li key={o.label}>
          <button
            type="button"
            disabled={o.disabled}
            onClick={o.onSelect}
            onPointerEnter={(e) => e.pointerType === "mouse" && e.currentTarget.focus()}
            className="group flex min-h-11 w-full items-center gap-3 px-2 text-left text-xl leading-tight text-cream outline-none focus:bg-clay disabled:text-straw/45 sm:text-2xl"
          >
            <span className="invisible w-5 group-focus:visible">
              <PixelIcon name="moeda0" />
            </span>
            <span className="grow whitespace-nowrap">{o.label}</span>
            {o.detail && <span className="pl-4 text-base whitespace-nowrap text-straw group-focus:text-cream">{o.detail}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
