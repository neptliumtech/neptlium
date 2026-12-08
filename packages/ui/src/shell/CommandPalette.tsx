"use client";

import { useRouter } from "next/navigation";
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { cn } from "../components/utils/cn";

export interface CommandPaletteItem {
  readonly label: string;
  readonly href: string;
  readonly group?: string;
  readonly icon?: ReactNode;
  readonly keywords?: readonly string[];
}

export interface CommandPaletteProps {
  readonly items: readonly CommandPaletteItem[];
  readonly placeholder?: string;
}

function matches(item: CommandPaletteItem, query: string) {
  if (!query) return true;
  const haystack = [item.label, item.group, ...(item.keywords ?? [])].join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((term) => haystack.includes(term));
}

/** Route jump palette. Opens with the trigger, Ctrl+K or Cmd+K, and only navigates. */
export function CommandPalette({ items, placeholder = "Search pages and settings" }: CommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const results = useMemo(() => items.filter((item) => matches(item, query)), [items, query]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // Shells can mount one palette per breakpoint; only the visible trigger owns the shortcut.
      if (!triggerRef.current?.offsetParent) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setCursor(0);
    inputRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const trigger = triggerRef.current;
    return () => {
      document.body.style.overflow = previous;
      trigger?.focus();
    };
  }, [open]);

  useEffect(() => setCursor(0), [query]);

  function go(item: CommandPaletteItem | undefined) {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  }

  function onInputKey(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCursor((value) => Math.min(value + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCursor((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(results[cursor]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search and jump to a page"
        aria-keyshortcuts="Control+K Meta+K"
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring md:min-w-[15rem] md:justify-start md:border md:border-border-hairline md:bg-canvas md:px-3"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden flex-1 text-left text-[13px] text-text-muted md:inline">Search</span>
        <kbd className="hidden rounded border border-border-hairline px-1.5 font-sans text-[11px] text-text-muted md:inline">Ctrl K</kbd>
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh]">
          <button type="button" tabIndex={-1} aria-label="Close search" className="absolute inset-0 bg-surface-overlay" onClick={() => setOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label="Search and jump to a page" className="relative w-full max-w-[34rem] overflow-hidden rounded-lg border border-border-default bg-surface-3 text-text-primary">
            <div className="flex items-center gap-3 border-b border-border-hairline px-4">
              <Search className="size-4 shrink-0 text-text-muted" aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onInputKey}
                placeholder={placeholder}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={results[cursor] ? `${listId}-${cursor}` : undefined}
                aria-autocomplete="list"
                className="h-14 min-w-0 flex-1 border-0 bg-transparent text-[15px] text-text-primary shadow-none outline-none placeholder:text-text-muted focus:outline-none focus-visible:shadow-none focus-visible:outline-none"
              />
              <kbd className="rounded border border-border-hairline px-1.5 text-[11px] text-text-muted">Esc</kbd>
            </div>
            <ul id={listId} role="listbox" aria-label="Pages" className="max-h-[min(24rem,60vh)] overflow-y-auto py-1.5">
              {results.length === 0 ? (
                <li className="px-4 py-6 text-center text-[14px] text-text-muted">No matching pages</li>
              ) : (
                results.map((item, index) => (
                  <li
                    key={item.href}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === cursor}
                    onMouseMove={() => setCursor(index)}
                    onClick={() => go(item)}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center gap-3 px-4 text-[14px]",
                      index === cursor ? "bg-surface-2 text-text-primary" : "text-text-secondary",
                    )}
                  >
                    {item.icon ? <span className="shrink-0 text-text-muted" aria-hidden="true">{item.icon}</span> : null}
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {item.group ? <span className="shrink-0 text-[12px] text-text-muted">{item.group}</span> : null}
                    {index === cursor ? <CornerDownLeft className="size-3.5 shrink-0 text-text-muted" aria-hidden="true" /> : null}
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
