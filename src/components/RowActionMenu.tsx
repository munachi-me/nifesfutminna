"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "@/components/dashboard/Icon";

const MENU_WIDTH = 232;
const MENU_GAP = 6;
const VIEWPORT_EDGE = 8;
const EXIT_MS = 120;

type Placement = "top" | "bottom";

export function RowActionMenu({
  label = "More actions",
  menuWidth = MENU_WIDTH,
  align = "start",
  children,
}: {
  label?: string;
  menuWidth?: number;
  align?: "start" | "end";
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [themeClass, setThemeClass] = useState("app-theme");
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: menuWidth,
    maxHeight: 320,
    placement: "bottom" as Placement,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const menuId = useId();

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      setVisible(false);
      clearCloseTimer();
      closeTimer.current = window.setTimeout(() => {
        setMounted(false);
        if (restoreFocus) triggerRef.current?.focus();
      }, EXIT_MS);
    },
    [clearCloseTimer],
  );

  const openMenu = useCallback(() => {
    clearCloseTimer();
    const theme = triggerRef.current?.closest(".app-theme");
    const classes = theme
      ? Array.from(theme.classList).filter((name) => name === "app-theme" || name.startsWith("app-theme--"))
      : ["app-theme"];
    setThemeClass(classes.join(" "));
    setMounted(true);
    window.requestAnimationFrame(() => setVisible(true));
  }, [clearCloseTimer]);

  useLayoutEffect(() => {
    if (!mounted) return;

    const place = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger) return;

      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      const width = Math.min(menuWidth, viewportWidth - VIEWPORT_EDGE * 2);
      const height = Math.min(menu?.offsetHeight ?? 240, viewportHeight - VIEWPORT_EDGE * 2);
      const rect = trigger.getBoundingClientRect();
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;
      const placement: Placement =
        spaceBelow < height + MENU_GAP + VIEWPORT_EDGE && spaceAbove > spaceBelow ? "top" : "bottom";

      let left = align === "end" ? rect.right - width : rect.left;
      if (left + width > viewportWidth - VIEWPORT_EDGE) left = rect.right - width;
      left = Math.min(
        Math.max(left, VIEWPORT_EDGE),
        Math.max(VIEWPORT_EDGE, viewportWidth - width - VIEWPORT_EDGE),
      );

      const top =
        placement === "top"
          ? Math.max(VIEWPORT_EDGE, rect.top - height - MENU_GAP)
          : Math.min(viewportHeight - height - VIEWPORT_EDGE, rect.bottom + MENU_GAP);

      setPosition({
        top: window.scrollY + top,
        left: window.scrollX + left,
        width,
        maxHeight: Math.max(160, viewportHeight - VIEWPORT_EDGE * 2),
        placement,
      });
    };

    place();
    const frame = window.requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [mounted, menuWidth, align]);

  useEffect(() => {
    if (!mounted) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      closeMenu(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeMenu(true);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [mounted, closeMenu]);

  useEffect(() => {
    if (!visible) return;
    const frame = window.requestAnimationFrame(() => {
      const first = menuItems(menuRef.current)[0];
      (first ?? menuRef.current)?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [visible]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key === "Tab") {
      closeMenu(false);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const items = menuItems(menuRef.current);
    if (items.length === 0) return;
    event.preventDefault();

    const current = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Home") {
      items[0]?.focus();
      return;
    }
    if (event.key === "End") {
      items[items.length - 1]?.focus();
      return;
    }
    const delta = event.key === "ArrowDown" ? 1 : -1;
    const next = current === -1 ? (delta === 1 ? 0 : items.length - 1) : (current + delta + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <>
      <span className="app-row-action-trigger">
        <button
          ref={triggerRef}
          type="button"
          className="app-icon-button app-icon-button-action"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={visible}
          aria-controls={mounted ? menuId : undefined}
          title={label}
          onClick={() => (visible ? closeMenu(true) : openMenu())}
        >
          <Icon name="ellipsis" className="h-4 w-4" />
        </button>
      </span>
      {mounted
        ? createPortal(
            <div className={themeClass}>
              <div
                ref={menuRef}
                id={menuId}
                role="menu"
                aria-label={label}
                tabIndex={-1}
                data-state={visible ? "open" : "closed"}
                data-placement={position.placement}
                data-align={align}
                className="app-row-action-menu"
                style={{
                  top: position.top,
                  left: position.left,
                  width: position.width,
                  maxHeight: position.maxHeight,
                }}
                onKeyDown={onMenuKeyDown}
                onClick={(event) => {
                  const target = event.target as HTMLElement;
                  if (target.closest("[data-row-menu-keep-open]")) return;
                  if (target.closest("[data-crud-dialog-trigger]")) {
                    closeMenu(false);
                    return;
                  }
                  const submit = target.closest<HTMLButtonElement>('button[type="submit"], button:not([type])');
                  if (submit && !submit.disabled) return;
                  if (target.closest("a,button")) closeMenu(true);
                }}
              >
                {children}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

type ActionTone = "neutral" | "positive" | "warning" | "danger";

const TONE_CLASS: Record<ActionTone, string> = {
  neutral: "",
  positive: "app-menu-positive",
  warning: "app-menu-warning",
  danger: "app-menu-danger",
};

function toneClass(tone: ActionTone | undefined, danger: boolean | undefined): string {
  return TONE_CLASS[tone ?? (danger ? "danger" : "neutral")];
}

export function RowActionLink({
  href,
  icon,
  children,
  danger = false,
  tone,
}: {
  href: string;
  icon: IconName;
  children: ReactNode;
  danger?: boolean;
  tone?: ActionTone;
}) {
  return (
    <Link href={href} role="menuitem" className={`app-menu-item ${toneClass(tone, danger)}`}>
      <Icon name={icon} className="h-4 w-4 shrink-0" />
      <span className="min-w-0 truncate">{children}</span>
    </Link>
  );
}

export function RowActionExternalLink({
  href,
  icon,
  children,
  danger = false,
  tone,
}: {
  href: string;
  icon: IconName;
  children: ReactNode;
  danger?: boolean;
  tone?: ActionTone;
}) {
  return (
    <a
      href={href}
      role="menuitem"
      target="_blank"
      rel="noreferrer"
      className={`app-menu-item ${toneClass(tone, danger)}`}
    >
      <Icon name={icon} className="h-4 w-4 shrink-0" />
      <span className="min-w-0 truncate">{children}</span>
    </a>
  );
}

export function RowActionSeparator() {
  return <div className="app-menu-separator" role="separator" />;
}

export function RowActionGroupLabel({ children }: { children: ReactNode }) {
  return <p className="app-menu-group-label">{children}</p>;
}

export function RowActionNote({ children }: { children: ReactNode }) {
  return <p className="app-menu-note">{children}</p>;
}

function menuItems(menu: HTMLDivElement | null): HTMLElement[] {
  if (!menu) return [];
  return Array.from(
    menu.querySelectorAll<HTMLElement>(
      '[role="menuitem"], a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    ),
  ).filter((element) => element.offsetParent !== null && element.getAttribute("aria-hidden") !== "true");
}
