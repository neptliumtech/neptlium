'use client';

import Link from 'next/link';
import { MarketingIcon } from '@/components/marketing-icon';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Brand } from './brand';
import { NAVIGATION } from '@/lib/content/public-architecture';
import { SITE } from '@/lib/content/site';
import nav from './navigation.module.css';

export function MobileNavigation({ path, onClose, triggerRef }: { path: string; onClose: () => void; triggerRef: RefObject<HTMLButtonElement | null>; }) {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const sectionTrigger = useRef<string | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const activeNavigation = activeSection
    ? NAVIGATION.find((section) => section.label === activeSection)
    : undefined;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    // The portaled dialog is outside these application siblings. Inert prevents
    // pointer and assistive-technology access to the background while open.
    const siblings = Array.from(document.querySelectorAll<HTMLElement>('body > *'))
      .filter((node) => !node.contains(panelRef.current) && !['SCRIPT', 'STYLE', 'LINK'].includes(node.tagName));
    const inertStates = siblings.map((node) => [node, node.inert] as const);
    siblings.forEach((node) => { node.inert = true; });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return; }
      if (event.key !== 'Tab') return;
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled])');
      if (!nodes?.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      inertStates.forEach(([node, wasInert]) => { node.inert = wasInert; });
      document.removeEventListener('keydown', onKeyDown);
      triggerRef.current?.focus();
    };
  }, [onClose, triggerRef]);

  useEffect(() => {
    if (activeSection) backRef.current?.focus();
    else if (sectionTrigger.current) {
      const buttons = panelRef.current?.querySelectorAll<HTMLButtonElement>('.mobile-section-label');
      Array.from(buttons ?? []).find((button) => button.getAttribute('aria-label') === sectionTrigger.current)?.focus();
    }
  }, [activeSection]);

  return <div
    className={`mobile-command-wrap ${nav.sheetWrap}`}
    role="dialog"
    aria-modal="true"
    aria-label="Navigation"
    onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}
  >
    <div id="mobile-command-sheet" className={`mobile-command-sheet ${nav.sheet}`} data-sovereign-plane="obsidian" ref={panelRef}>
      <div className={`mobile-command-head ${nav.sheetHead}`}>
        <Brand onClick={onClose} />
        <button ref={closeRef} type="button" aria-label="Close navigation" onClick={onClose}><MarketingIcon name="close" /></button>
      </div>
      <nav className={`mobile-command-nav ${nav.sheetNav}`} aria-label="Mobile navigation">
        {activeSection ? (
          <div className={`mobile-nav-detail ${nav.view} ${nav.detail}`} key={activeSection}>
            <button ref={backRef} className="mobile-nav-back" type="button" aria-label="Back to main navigation" onClick={() => setActiveSection(null)}><MarketingIcon name="back" /> Back</button>
            <h2>{activeSection}</h2>
            <div className="mobile-nav-detail-links">
              {activeNavigation ? (
                <Link className="mobile-nav-overview" href={activeNavigation.href} onClick={onClose} aria-current={path === activeNavigation.href ? 'page' : undefined}>
                  <span>{activeNavigation.label} overview</span>
                  <MarketingIcon name="forward" />
                </Link>
              ) : null}
            </div>
            {activeNavigation?.groups.map((group) => (
              <div className="mobile-nav-detail-group" key={group.label}>
                <h3>{group.label}</h3>
                {group.links.map((link) => (
                  <Link href={link.href} key={link.href} onClick={onClose} aria-current={path === link.href ? 'page' : undefined}>
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className={`mobile-nav-grid ${nav.view} ${nav.rootList}`} key="root">
            {NAVIGATION.map((section) => (
              <button key={section.label} className="mobile-section-label" type="button" onClick={(event) => { sectionTrigger.current = event.currentTarget.getAttribute('aria-label'); setActiveSection(section.label); }} aria-label={`Explore ${section.label}`}>
                <span>{section.label}</span><MarketingIcon name="next" />
              </button>
            ))}
          </div>
        )}
        <div className={`mobile-account-actions ${nav.account}`} aria-label="Account access">
          <a className={nav.accountPrimary} href={SITE.personalSignUpUrl}>Get started</a>
          <a className={`mobile-signin-action ${nav.accountSecondary}`} href={SITE.personalSignInUrl}>Sign in</a>
          <div className={nav.accountLinks}>
            <a href={SITE.businessAppUrl}>Treasury access</a>
            <Link href="/contact" onClick={onClose}>Contact us</Link>
          </div>
        </div>
      </nav>
    </div>
  </div>;
}
