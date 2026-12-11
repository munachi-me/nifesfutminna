"use client";

import type { ReactNode } from "react";
import { Notice, StatusBadge } from "@/components/ui";
import { AppDialog } from "./AppDialog";

export function DetailsDrawer({
  open,
  onClose,
  title,
  description,
  status,
  children,
  footer,
  loading = false,
  error,
  width = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  status?: string;
  children: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  error?: string | null;
  width?: "sm" | "md" | "lg";
}) {
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      variant="drawer"
      size={width}
      headerExtra={status ? <StatusBadge status={status} /> : null}
      footer={footer}
      busy={loading}
    >
      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <div className="loading-skeleton h-4 w-1/3 rounded" />
          <div className="loading-skeleton h-3 w-full rounded" />
          <div className="loading-skeleton h-3 w-5/6 rounded" />
          <div className="loading-skeleton h-3 w-2/3 rounded" />
        </div>
      ) : error ? (
        <Notice tone="error">{error}</Notice>
      ) : (
        children
      )}
    </AppDialog>
  );
}
