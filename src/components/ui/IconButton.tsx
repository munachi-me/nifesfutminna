import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/dashboard/Icon";

type Tone = "default" | "danger" | "subtle";

const TONE_CLASSES: Record<Tone, string> = {
  default: "",
  danger: "app-icon-button-danger",
  subtle: "app-icon-button-subtle",
};

export function IconButton({
  icon,
  label,
  href,
  type = "button",
  className = "",
  tone = "default",
  disabled = false,
  pressed,
  current,
  target,
  children,
}: {
  icon: IconName;
  label: string;
  href?: string;
  type?: "button" | "submit" | "reset";
  className?: string;
  tone?: Tone;
  disabled?: boolean;
  pressed?: boolean;
  current?: boolean;
  target?: "_blank";
  children?: ReactNode;
}) {
  const classes = `app-icon-button app-icon-button-action ${TONE_CLASSES[tone]} ${className}`.trim();
  const tooltip = <span className="app-tooltip" role="tooltip">{label}</span>;

  if (href) {
    return (
      <a
        href={href}
        className={classes}
        aria-label={label}
        aria-current={current ? "page" : undefined}
        target={target}
        rel={target === "_blank" ? "noreferrer" : undefined}
      >
        <Icon name={icon} className="h-4 w-4" />
        {tooltip}
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} aria-label={label} aria-pressed={pressed} disabled={disabled}>
      <Icon name={icon} className="h-4 w-4" />
      {tooltip}
      {children}
    </button>
  );
}
