"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../components/utils/cn";

export interface AccountMenuLink {
  readonly label: string;
  readonly href: string;
  readonly icon?: ReactNode;
}

export interface AccountMenuProps {
  readonly name: string;
  readonly email?: string;
  /** Short context line under the identity, for example the product name. */
  readonly context?: string;
  readonly links: readonly AccountMenuLink[];
  /** Rendered after the links, for example a sign-out control. */
  readonly footer?: ReactNode;
  readonly triggerLabel?: string;
}

export function accountInitials(name: string, email = ""): string {
  return (
    (name || email)
      .split(/\s+|@/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "N"
  );
}

/** Authenticated account menu: identity summary, account destinations and a footer action. */
export function AccountMenu({ name, email, context, links, footer, triggerLabel = "Account menu" }: AccountMenuProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const initials = accountInitials(name, email);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLElement>("[data-account-menu-panel] a, [data-account-menu-panel] button")?.focus();
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={triggerLabel}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center gap-1.5 rounded-md px-1.5 text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <span className="flex size-8 items-center justify-center rounded-full border border-border-default bg-surface-2 text-xs font-semibold text-text-primary" aria-hidden="true">
          {initials}
        </span>
        <ChevronDown className={cn("hidden size-4 transition-transform sm:block", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={menuId}
          data-account-menu-panel
          className="absolute right-0 top-[calc(100%+0.375rem)] z-50 w-[min(18rem,calc(100vw-1.5rem))] rounded-lg border border-border-default bg-surface-1 py-1.5 text-text-primary"
        >
          <div className="flex items-center gap-3 border-b border-border-hairline px-3.5 pb-3 pt-2">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border-default bg-surface-2 text-sm font-semibold" aria-hidden="true">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold">{name}</p>
              {email && email !== name ? <p className="truncate text-[12px] text-text-muted">{email}</p> : null}
              {context ? <p className="truncate text-[12px] text-text-secondary">{context}</p> : null}
            </div>
          </div>
          <ul className="py-1.5">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center gap-3 px-3.5 text-[14px] text-text-secondary hover:bg-surface-2 hover:text-text-primary focus-visible:bg-surface-2 focus-visible:text-text-primary focus-visible:outline-none"
                >
                  {link.icon ? <span className="shrink-0 text-text-muted" aria-hidden="true">{link.icon}</span> : null}
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          {footer ? <div className="border-t border-border-hairline px-1.5 pt-1.5">{footer}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
