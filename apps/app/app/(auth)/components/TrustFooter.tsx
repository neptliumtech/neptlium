const links = [
  { label: "Privacy", href: "https://neptlium.com/privacy" },
  { label: "Terms", href: "https://neptlium.com/terms" },
  { label: "Security", href: "https://neptlium.com/security" },
  { label: "System Status", href: "https://neptlium.com/status" },
] as const;

export function TrustFooter() {
  return (
    <nav aria-label="Legal and security links">
      <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[length:var(--text-caption)] tracking-wide text-text-muted">
        {links.map(({ label, href }) => (
          <li key={label}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-6 items-center rounded-sm hover:text-text-primary hover:underline"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
