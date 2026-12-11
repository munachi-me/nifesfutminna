"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ConfirmDialog, type ConfirmTone } from "./ConfirmDialog";
import { DetailsDrawer } from "./DetailsDrawer";
import { EntityFormDialog } from "./EntityFormDialog";
import type { DialogSize } from "./AppDialog";

export type FormDialogOptions = {
  title: string;
  description?: string;
  action: (formData: FormData) => void | Promise<void>;
  content: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  size?: DialogSize;
  encType?: "application/x-www-form-urlencoded" | "multipart/form-data" | "text/plain";
};

export type ConfirmDialogOptions = {
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  tone?: ConfirmTone;
  onConfirm: () => void | Promise<void>;
};

export type DetailsDialogOptions = {
  title: string;
  description?: string;
  status?: string;
  content: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
};

type CrudDialogContextValue = {
  openFormDialog: (options: FormDialogOptions) => void;
  openConfirmDialog: (options: ConfirmDialogOptions) => void;
  openDetailsDrawer: (options: DetailsDialogOptions) => void;
  closeAll: () => void;
};

const CrudDialogContext = createContext<CrudDialogContextValue | null>(null);

export function useCrudDialogs(): CrudDialogContextValue {
  const context = useContext(CrudDialogContext);
  if (!context) throw new Error("useCrudDialogs must be used inside CrudDialogProvider.");
  return context;
}

export function CrudDialogProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [formDialog, setFormDialog] = useState<FormDialogOptions | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogOptions | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [detailsDialog, setDetailsDialog] = useState<DetailsDialogOptions | null>(null);
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const previousRoute = useRef(routeKey);

  const closeAll = useCallback(() => {
    setFormDialog(null);
    setConfirmDialog(null);
    setConfirmLoading(false);
    setConfirmError(null);
    setDetailsDialog(null);
  }, []);

  useEffect(() => {
    if (previousRoute.current === routeKey) return;
    previousRoute.current = routeKey;
    closeAll();
  }, [routeKey, closeAll]);

  const value = useMemo<CrudDialogContextValue>(
    () => ({
      openFormDialog: (options) => {
        setFormKey((key) => key + 1);
        setFormDialog(options);
      },
      openConfirmDialog: (options) => {
        setConfirmError(null);
        setConfirmLoading(false);
        setConfirmDialog(options);
      },
      openDetailsDrawer: setDetailsDialog,
      closeAll,
    }),
    [closeAll],
  );

  async function confirm() {
    if (!confirmDialog || confirmLoading) return;
    setConfirmLoading(true);
    setConfirmError(null);
    try {
      await confirmDialog.onConfirm();
      setConfirmDialog(null);
    } catch (error) {
      setConfirmError(error instanceof Error ? error.message : "That action could not be completed.");
    } finally {
      setConfirmLoading(false);
    }
  }

  return (
    <CrudDialogContext.Provider value={value}>
      {children}
      {formDialog ? (
        <EntityFormDialog
          key={formKey}
          open
          onOpenChange={(open) => {
            if (!open) setFormDialog(null);
          }}
          hideTrigger
          title={formDialog.title}
          description={formDialog.description}
          action={formDialog.action}
          submitLabel={formDialog.submitLabel}
          pendingLabel={formDialog.pendingLabel}
          size={formDialog.size}
          encType={formDialog.encType}
        >
          {formDialog.content}
        </EntityFormDialog>
      ) : null}
      <ConfirmDialog
        open={Boolean(confirmDialog)}
        onClose={() => {
          if (!confirmLoading) setConfirmDialog(null);
        }}
        onConfirm={confirm}
        title={confirmDialog?.title ?? "Confirm this action"}
        description={confirmDialog?.description ?? ""}
        confirmLabel={confirmDialog?.confirmLabel}
        tone={confirmDialog?.tone}
        loading={confirmLoading}
        error={confirmError}
      />
      <DetailsDrawer
        open={Boolean(detailsDialog)}
        onClose={() => setDetailsDialog(null)}
        title={detailsDialog?.title ?? "Details"}
        description={detailsDialog?.description}
        status={detailsDialog?.status}
        footer={detailsDialog?.footer}
        width={detailsDialog?.width}
      >
        {detailsDialog?.content}
      </DetailsDrawer>
    </CrudDialogContext.Provider>
  );
}
