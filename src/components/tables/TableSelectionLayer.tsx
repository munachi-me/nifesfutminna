"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SelectionActionPane } from "@/components/crud/SelectionActionPane";

const CELL_ATTR = "data-table-selection-cell";
const ROW_ATTR = "data-table-selection-row";
const CHECK_ATTR = "data-table-selection-check";

type TableController = {
  table: HTMLTableElement;
  header: HTMLInputElement;
  boxes: HTMLInputElement[];
  sync: () => void;
  clear: () => void;
  cleanup: () => void;
};

function makeCell(tag: "th" | "td", checkbox: HTMLInputElement): HTMLTableCellElement {
  const cell = document.createElement(tag);
  cell.className = "table-selection-cell";
  cell.setAttribute(CELL_ATTR, "true");
  if (tag === "th") cell.scope = "col";
  cell.appendChild(checkbox);
  return cell;
}

function makeCheckbox(label: string): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute(CHECK_ATTR, "true");
  input.setAttribute("aria-label", label);
  return input;
}

/**
 * Progressive enhancement for data tables that do not already own a bulk
 * action form. Existing permission-aware bulk tables keep their own controls.
 */
export function TableSelectionLayer() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const controllers = useRef<TableController[]>([]);
  const active = useRef<TableController | null>(null);

  useEffect(() => {
    const root = document.getElementById("app-main");
    if (!root) return;
    const container = root;
    let timer: number | undefined;
    let scanning = false;

    function setupTable(table: HTMLTableElement): TableController | null {
      if (table.getAttribute("data-table-selection") === "off") return null;
      if (table.querySelector('input[type="checkbox"][name]')) return null;
      if (table.querySelector(`[${CELL_ATTR}]`)) return null;
      const headerRow = table.tHead?.rows[0];
      if (!headerRow || headerRow.cells.length === 0) return null;
      if (headerRow.cells.length === 1 && (headerRow.cells[0]?.colSpan ?? 0) > 1) return null;

      const header = makeCheckbox("Select all rows in this table");
      const headerCell = makeCell("th", header);
      headerRow.insertBefore(headerCell, headerRow.firstChild);

      const boxes: HTMLInputElement[] = [];
      const rows: HTMLTableRowElement[] = [];
      for (const body of Array.from(table.tBodies)) {
        for (const row of Array.from(body.rows)) {
          if (row.cells.length === 1 && (row.cells[0]?.colSpan ?? 0) > 1) continue;
          const box = makeCheckbox("Select row");
          row.insertBefore(makeCell("td", box), row.firstChild);
          row.setAttribute(ROW_ATTR, "true");
          boxes.push(box);
          rows.push(row);
        }
      }

      function sync() {
        const checked = boxes.filter((box) => box.checked).length;
        header.checked = boxes.length > 0 && checked === boxes.length;
        header.indeterminate = checked > 0 && checked < boxes.length;
        rows.forEach((row, index) => {
          row.classList.toggle("is-selected", Boolean(boxes[index]?.checked));
        });
        if (active.current?.table === table) setCount(checked);
      }

      function clear() {
        boxes.forEach((box) => { box.checked = false; });
        sync();
      }

      function selectTable() {
        if (active.current && active.current.table !== table) active.current.clear();
        active.current = { table, header, boxes, sync, clear, cleanup };
        setCount(boxes.filter((box) => box.checked).length);
      }

      function stop(event: Event) {
        event.stopPropagation();
      }

      function onHeaderChange() {
        selectTable();
        boxes.forEach((box) => { box.checked = header.checked; });
        sync();
      }

      function onBodyChange() {
        selectTable();
        sync();
      }

      header.addEventListener("click", stop);
      header.addEventListener("change", onHeaderChange);
      boxes.forEach((box) => {
        box.addEventListener("click", stop);
        box.addEventListener("change", onBodyChange);
      });

      const cleanup = () => {
        header.removeEventListener("click", stop);
        header.removeEventListener("change", onHeaderChange);
        headerCell.remove();
        boxes.forEach((box, index) => {
          box.removeEventListener("click", stop);
          box.removeEventListener("change", onBodyChange);
          box.closest(`[${CELL_ATTR}]`)?.remove();
          rows[index]?.removeAttribute(ROW_ATTR);
          rows[index]?.classList.remove("is-selected");
        });
      };

      return { table, header, boxes, sync, clear, cleanup };
    }

    function scan() {
      if (scanning) return;
      scanning = true;
      observer.disconnect();
      controllers.current.forEach((controller) => controller.cleanup());
      controllers.current = [];
      active.current = null;
      setCount(0);

      const found = Array.from(container.querySelectorAll<HTMLTableElement>("table"))
        .map(setupTable)
        .filter((controller): controller is TableController => Boolean(controller));
      controllers.current = found;
      observer.observe(container, { childList: true, subtree: true });
      scanning = false;
    }

    function schedule() {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(scan, 60);
    }

    const observer = new MutationObserver(schedule);
    scan();

    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
      controllers.current.forEach((controller) => controller.cleanup());
      controllers.current = [];
      active.current = null;
    };
  }, [pathname]);

  return (
    <SelectionActionPane
      count={count}
      label="rows selected"
      actions={[]}
      onClear={() => {
        active.current?.clear();
        active.current = null;
        setCount(0);
      }}
    />
  );
}
