'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

const focusEl = (el: HTMLElement | null) => {
  if (!el) return false;
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
  el.focus();
  return true;
};

/** "Skip to main content": the first thing keyboard and screen reader users reach on every page. */
export function SkipLink() {
  return (
    <a
      href="#content"
      className="skip-link"
      onClick={(e) => {
        // Pages without a #content marker: jump to the page heading instead.
        if (!document.getElementById('content')) { e.preventDefault(); focusEl(document.querySelector<HTMLElement>('main h1')); }
      }}
    >
      Skip to main content
    </a>
  );
}

/**
 * After each page change (submitting a form, picking a student), move keyboard focus to what changed, so screen
 * readers announce it and keyboard users don't start again at the top of the page:
 * 1. a confirmation or error message (.flash), unless it's a standing notice (data-persistent);
 * 2. otherwise, when a different student was picked, that student's panel heading (data-panel-focus).
 * A plain first visit with no settings in the address leaves focus at the top, as browsers normally do.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const prev = useRef<{ key: string; student: string | null } | null>(null);
  useEffect(() => {
    const key = `${pathname}?${search}`;
    const student = new URLSearchParams(search).get('student');
    const before = prev.current;
    prev.current = { key, student };
    if (before?.key === key) return;
    if (!before && !search) return;
    // Wait a moment so this runs after the router's own scrolling.
    const t = setTimeout(() => {
      const flash = document.querySelector<HTMLElement>('main div.flash:not([data-persistent])');
      if (focusEl(flash)) return;
      if (student && student !== before?.student) focusEl(document.querySelector<HTMLElement>('[data-panel-focus]'));
    }, 60);
    return () => clearTimeout(t);
  }, [pathname, search]);
  return null;
}

/** Inside a pop-up: pressing Escape goes to `href` (the same place as its Cancel link). */
export function EscapeTo({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') router.push(href); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [href, router]);
  return null;
}
