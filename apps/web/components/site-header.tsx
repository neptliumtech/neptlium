'use client';

import Link from 'next/link';
import { MarketingIcon } from '@/components/marketing-icon';
import { usePathname } from 'next/navigation';
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Brand } from './brand';
import { MobileNavigation } from './mobile-navigation';
import { NAVIGATION } from '@/lib/content/public-architecture';
import { SITE } from '@/lib/content/site';
import nav from './navigation.module.css';

export function SiteHeader() {
  const path = usePathname();
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const hoverOpened = useRef<string | null>(null);
  const lastPointerType = useRef<string | null>(null);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 18;
      setScrolled((previous) => (previous === next ? previous : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [path]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !navRef.current?.contains(event.target)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      hoverOpened.current = null;
      navRef.current
        ?.querySelector<HTMLButtonElement>(`[data-menu-trigger="${openMenu}"]`)
        ?.focus();
      setOpenMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  return (
    <>
      <header
        className={`site-header capital-command-bar ${nav.header}`}
        data-home={path === '/' ? 'true' : 'false'}
        data-scrolled={scrolled ? 'true' : 'false'}
        data-surface="carbon"
        data-sovereign-plane="obsidian"
      >
        <div className="nav-shell">
          <Brand />
          <nav
            ref={navRef}
            className="desktop-command-nav"
            aria-label="Primary navigation"
            onPointerDownCapture={(event) => { lastPointerType.current = event.pointerType; }}
            onKeyDownCapture={() => { lastPointerType.current = null; }}
          >
            {NAVIGATION.map((item) => {
              const hasMenu = item.groups.length > 0;
              const sectionLinks = item.groups.flatMap((group) => group.links);
              const menuId = `command-nav-menu-${item.label.toLowerCase()}`;
              return (
                <div
                  className="command-nav-group"
                  key={item.label}
                  onPointerEnter={(event) => {
                    if (hasMenu && event.pointerType === 'mouse') {
                      hoverOpened.current = item.label;
                      setOpenMenu(item.label);
                    }
                  }}
                  onPointerLeave={(event) => {
                    hoverOpened.current = null;
                    if (event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) {
                      setOpenMenu(null);
                    }
                  }}
                  onFocusCapture={() => {
                    if (hasMenu && lastPointerType.current === null) setOpenMenu(item.label);
                  }}
                  onBlurCapture={(event) => {
                    const nextTarget = event.relatedTarget as Node | null;
                    if (!nextTarget || !event.currentTarget.contains(nextTarget)) {
                      hoverOpened.current = null;
                      setOpenMenu(null);
                    }
                  }}
                >
                  <Link
                    href={item.href}
                    aria-current={
                      path === item.href ? 'page' : sectionLinks.some((link) => link.href.startsWith('/') && (path === link.href || path.startsWith(`${link.href}/`))) ? 'true' : undefined
                    }
                  >
                    {item.label}
                  </Link>
                  {hasMenu ? (
                    <button
                      className="command-nav-trigger"
                      type="button"
                      aria-label={`Open ${item.label} menu`}
                      aria-expanded={openMenu === item.label}
                      aria-controls={menuId}
                      data-menu-trigger={item.label}
                      onClick={(event) => {
                        if (event.detail > 0 && lastPointerType.current === 'mouse' && hoverOpened.current === item.label) {
                          hoverOpened.current = null;
                          return;
                        }
                        hoverOpened.current = null;
                        setOpenMenu((current) => current === item.label ? null : item.label);
                      }}
                    >
                      <MarketingIcon name="expand" />
                    </button>
                  ) : null}
                  {hasMenu ? (
                    <div id={menuId} className={`command-nav-menu nx-mega ${nav.mega}`} data-density={item.density} data-open={openMenu === item.label ? 'true' : 'false'} hidden={openMenu !== item.label}>
                      <div className={`nx-mega__inner ${nav.megaInner}`}>
                        <div className={`nx-mega__intro ${nav.megaIntro}`}>
                          <p>{item.label}</p>
                          <span>{item.description}</span>
                          <Link href={item.href} aria-current={path === item.href ? 'page' : undefined}>
                            {item.label} overview <MarketingIcon name="forward" />
                          </Link>
                        </div>
                        {item.groups.map((group) => (
                          <div className={`command-nav-column ${nav.megaColumn}`} key={group.label}>
                            <p>{group.label}</p>
                            {group.links.map((link) => (
                              <Link href={link.href} key={link.href} aria-current={path === link.href ? 'page' : undefined}>
                                <span>{link.label}</span>
                                {item.density === 'described' ? <small>{link.description}</small> : null}
                              </Link>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>
          <div className="command-actions">
            <a href={SITE.personalSignInUrl}>Sign in</a>
            <Link className={`command-contact-action ${nav.contactAction}`} href="/contact">Contact us</Link>
            <a className={`command-primary-action ${nav.primaryAction}`} href={SITE.personalSignUpUrl}>Get started</a>
          </div>
          <div className="elite-header-actions">
            <a className={`elite-header-entry ${nav.headerEntry}`} href={SITE.personalSignUpUrl}>Get started</a>
            <button
              ref={trigger}
              className={`elite-menu-trigger ${nav.menuTrigger}`}
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-command-sheet"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <MarketingIcon name="menu" />
            </button>
          </div>
        </div>
      </header>
      {mounted && mobileOpen
        ? createPortal(
            <MobileNavigation
              path={path}
              onClose={closeMobile}
              triggerRef={trigger}
            />,
            document.body,
          )
        : null}
    </>
  );
}
