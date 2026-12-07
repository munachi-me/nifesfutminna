"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MemberAvatar } from "@/components/MemberAvatar";

export interface PickerMember {
  id: string;
  name: string;
  campusKey?: string | null;
  academicLevel?: string | null;
  department?: string | null;
  positions?: string[];
  photoUrl?: string | null;
}

export function MemberCombobox({
  members,
  name = "userId",
  label = "Member",
  placeholder = "Search member by name",
  required = false,
  defaultValue,
}: {
  members: PickerMember[];
  name?: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string | null;
}) {
  const initial = members.find((member) => member.id === defaultValue) ?? null;
  const [query, setQuery] = useState(initial?.name ?? "");
  const [selectedId, setSelectedId] = useState(initial?.id ?? "");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = needle
      ? members.filter((member) => member.name.toLowerCase().includes(needle))
      : members;
    return matches.slice(0, 8);
  }, [members, query]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  function choose(member: PickerMember) {
    setSelectedId(member.id);
    setQuery(member.name);
    setOpen(false);
    inputRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open && filtered[activeIndex]) {
      event.preventDefault();
      choose(filtered[activeIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={rootRef} className="app-member-picker" onClick={(event) => event.stopPropagation()}>
      <label className="field-label text-xs">
        {label}
        <div className="relative mt-1.5">
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && filtered[activeIndex] ? `${listId}-${filtered[activeIndex].id}` : undefined}
            autoComplete="off"
            required={required}
            value={query}
            placeholder={placeholder}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedId("");
              setOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            className="field mt-0"
          />
          <input type="hidden" name={name} value={selectedId} />
          {query ? (
            <button
              type="button"
              aria-label="Clear member selection"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--app-text-subtle)] hover:text-[var(--app-text)]"
              onClick={() => {
                setQuery("");
                setSelectedId("");
                setOpen(true);
                inputRef.current?.focus();
              }}
            >
              ×
            </button>
          ) : null}
          {open ? (
            <div id={listId} role="listbox" className="app-member-picker-list">
              {filtered.length === 0 ? (
                <p className="px-3 py-2 text-xs text-[var(--app-text-muted)]">No eligible member found.</p>
              ) : (
                filtered.map((member, index) => (
                  <button
                    key={member.id}
                    id={`${listId}-${member.id}`}
                    type="button"
                    role="option"
                    aria-selected={member.id === selectedId}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(member)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`app-member-picker-option ${index === activeIndex ? "app-member-picker-option--active" : ""}`}
                  >
                    <MemberAvatar name={member.name} src={member.photoUrl ?? null} size="xs" />
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-xs font-semibold text-[var(--app-text)]">{member.name}</span>
                      <span className="mt-0.5 block truncate text-[10px] text-[var(--app-text-muted)]">
                        {[member.campusKey ? `${member.campusKey} Campus` : null, member.academicLevel ? `${member.academicLevel}L` : null, member.department]
                          .filter(Boolean)
                          .join(" · ") || "Member"}
                      </span>
                      {member.positions?.length ? (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {member.positions.slice(0, 2).map((position) => (
                            <span key={position} className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--app-text-muted)]">
                              {position}
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
      </label>
    </div>
  );
}
