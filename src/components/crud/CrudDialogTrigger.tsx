"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "@/components/dashboard/Icon";
import { useCrudDialogs, type ConfirmDialogOptions, type DetailsDialogOptions, type FormDialogOptions } from "./CrudDialogProvider";

export type CrudDialogRequest =
  | ({ kind: "form" } & FormDialogOptions)
  | ({ kind: "confirm" } & ConfirmDialogOptions)
  | ({ kind: "details" } & DetailsDialogOptions);

export function CrudDialogTrigger({
  dialog,
  children,
  className = "",
  icon,
  title,
  ...buttonProps
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "type" | "children"> & {
  dialog: CrudDialogRequest;
  children: ReactNode;
  className?: string;
  icon?: IconName;
  title?: string;
}) {
  const dialogs = useCrudDialogs();

  function open() {
    if (dialog.kind === "form") dialogs.openFormDialog(dialog);
    else if (dialog.kind === "confirm") dialogs.openConfirmDialog(dialog);
    else dialogs.openDetailsDrawer(dialog);
  }

  return (
    <button {...buttonProps} type="button" className={className} onClick={open} title={title} data-crud-dialog-trigger>
      {icon ? <Icon name={icon} className="h-4 w-4 shrink-0" /> : null}
      {children}
    </button>
  );
}
