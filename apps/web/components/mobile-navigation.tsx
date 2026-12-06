'use client';

import Link from 'next/link';
import { MarketingIcon } from '@/components/marketing-icon';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Brand } from './brand';
import { NAVIGATION } from '@/lib/content/public-architecture';
import { SITE } from '@/lib/content/site';

export function MobileNavigation({ path, onClose, triggerRef }: { path: string; onClose: () => void; triggerRef: RefObject<HTMLButtonElement | null>; }) {
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const sectionTrigger = useRef<string | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const activeNavigation = activeSection
    ? NAVIGATION.find((section) => section.label === activeSection)
    : undefined;
  const activeLinks = activeNavigation
    ? activeNavigation.links.filter((link) => link.href !== activeNavigation.href)
    : [];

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
    className="mobile-command-wrap"
    role="dialog"
    aria-modal="true"
    aria-label="Navigation"
    onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}
  >
    <div id="mobile-command-sheet" className="mobile-command-sheet" ref={panelRef}>
      <div className="mobile-command-head"><Brand onClick={onClose} /><button ref={closeRef} type="button" aria-label="Close navigation" onClick={onClose}><MarketingIcon name="close" /></button></div>
      <nav className="mobile-command-nav" aria-label="Mobile navigation">
        {activeSection ? (
          <div className="mobile-nav-detail">
            <button ref={backRef} className="mobile-nav-back" type="button" aria-label="Back to main navigation" onClick={() => setActiveSection(null)}><MarketingIcon name="back" /> Back</button>
            <h2>{activeSection}</h2>
            <div className="mobile-nav-detail-links">
              {activeNavigation ? (
                <Link className="mobile-nav-overview" href={activeNavigation.href} onClick={onClose}>
                  <span>Overview<small>{activeNavigation.description}</small></span>
                  <MarketingIcon name="diagonal" />
                </Link>
              ) : null}
              {activeLinks.map((link) => (
                <Link href={link.href} key={link.href} onClick={onClose} aria-current={path === link.href || path.startsWith(`${link.href}/`) ? 'page' : undefined}>
                  <span>{link.label}<small>{link.description}</small></span><MarketingIcon name="diagonal" />
                </Link>
              ))}
            </div>
          </div>
        ) : (
          <div className="mobile-nav-grid">{NAVIGATION.map((section) => <section key={section.label}>
            <button className="mobile-section-label" type="button" onClick={(event) => { sectionTrigger.current = event.currentTarget.getAttribute('aria-label'); setActiveSection(section.label); }} aria-label={`Explore ${section.label}`}>
              <span>{section.label}</span><MarketingIcon name="forward" />
            </button>
          </section>)}</div>
        )}
        <div className="mobile-account-actions" aria-label="Account access">
          <a href={SITE.personalSignInUrl}>Sign in</a>
          <a href={SITE.businessAppUrl}>Treasury access</a>
          <Link className="mobile-enter-action mobile-contact-action" href="/contact" onClick={onClose}>Contact us <MarketingIcon name="diagonal" /></Link>
        </div>

      </nav>
    </div>
  </div>;
}
