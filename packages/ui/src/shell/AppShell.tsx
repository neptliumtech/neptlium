import type { ReactElement, ReactNode } from 'react';
import { NeptliumMark, NeptliumWordmark, type NeptliumMarkTone } from './NeptliumMark';

export interface AppShellProps {
  readonly children: ReactNode;
  readonly sidebar?: ReactNode;
  readonly sidebarFooter?: ReactNode;
  readonly mobileNav?: ReactNode;
  readonly utility?: ReactNode;
  readonly header?: ReactNode;
  readonly brandDescriptor?: string;
  readonly brandTone?: NeptliumMarkTone;
  readonly className?: string;
}

export function AppShell({
  children,
  sidebar,
  sidebarFooter,
  mobileNav,
  utility,
  header,
  brandDescriptor,
  brandTone = 'paper',
  className,
}: AppShellProps): ReactElement {
  return (
    <div className={`neptlium-environment min-h-screen overflow-x-hidden text-text-primary${className ? ` ${className}` : ''}`}>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[64px] flex-col border-r border-sidebar-border-hairline bg-sidebar lg:flex xl:w-[220px]">
        <div className="flex h-[56px] shrink-0 items-center justify-center gap-2.5 px-3 xl:justify-start xl:px-4">
          <NeptliumMark size={22} tone={brandTone} />
          <div className="hidden min-w-0 xl:block">
            <NeptliumWordmark width={88} className="text-sidebar-text-primary" decorative />
            {brandDescriptor ? <p className="mt-0.5 truncate text-[11px] font-medium text-sidebar-text-muted">{brandDescriptor}</p> : null}
          </div>
        </div>

        {sidebar ? (
          <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-2 py-3">
            {sidebar}
          </nav>
        ) : null}

        {sidebarFooter ? (
          <nav aria-label="Workspace navigation" className="max-h-[38vh] shrink-0 overflow-y-auto border-t border-sidebar-border-hairline px-2 py-3">
            {sidebarFooter}
          </nav>
        ) : null}
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[64px] xl:pl-[220px]">
        <header className="sticky top-0 z-30 h-[56px] shrink-0 border-b border-border-hairline bg-surface-1 text-text-primary lg:hidden">
          {mobileNav ?? (
            <div className="flex h-full items-center px-4">
              <NeptliumMark size={21} tone={brandTone} />
            </div>
          )}
        </header>

        <header className="sticky top-0 z-20 hidden h-[56px] shrink-0 items-center justify-between gap-4 border-b border-border-hairline bg-surface-1 text-text-primary px-6 lg:flex xl:px-8">
          <div className="min-w-0 flex-1">{header}</div>
          <div className="flex shrink-0 items-center gap-1">{utility}</div>
        </header>

        <main className="min-w-0 flex-1 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 lg:px-8 lg:py-7 xl:px-10">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
