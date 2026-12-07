/**
 * Storybook stand-in for `next/navigation`. Vite aliases the module here (see main.ts) so shell
 * primitives render outside the Next.js App Router. Navigation is recorded as a Storybook action
 * and never leaves the story.
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { action } from 'storybook/actions';

const DEFAULT_PATHNAME = '/dashboard';
const PathnameContext = createContext(DEFAULT_PATHNAME);

export function NavigationMockProvider({
  pathname = DEFAULT_PATHNAME,
  children,
}: {
  readonly pathname?: string;
  readonly children: ReactNode;
}) {
  return <PathnameContext.Provider value={pathname}>{children}</PathnameContext.Provider>;
}

export function usePathname(): string {
  return useContext(PathnameContext);
}

export function useRouter() {
  return useMemo(
    () => ({
      push: action('next/navigation router.push'),
      replace: action('next/navigation router.replace'),
      prefetch: action('next/navigation router.prefetch'),
      refresh: action('next/navigation router.refresh'),
      back: action('next/navigation router.back'),
      forward: action('next/navigation router.forward'),
    }),
    [],
  );
}

export function useSearchParams(): URLSearchParams {
  return useMemo(() => new URLSearchParams(), []);
}

export function useParams(): Record<string, string | string[]> {
  return {};
}

export function useSelectedLayoutSegment(): string | null {
  return null;
}

export function useSelectedLayoutSegments(): string[] {
  return [];
}

export function redirect(url: string): never {
  throw new Error(`next/navigation redirect(${url}) is not available in Storybook`);
}

export function permanentRedirect(url: string): never {
  throw new Error(`next/navigation permanentRedirect(${url}) is not available in Storybook`);
}

export function notFound(): never {
  throw new Error('next/navigation notFound() is not available in Storybook');
}
