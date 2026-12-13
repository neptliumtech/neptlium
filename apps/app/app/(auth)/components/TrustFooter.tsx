const links = [
  { label: 'Privacy', href: 'https://neptlium.com/privacy' },
  { label: 'Terms', href: 'https://neptlium.com/terms' },
  { label: 'Security', href: 'https://neptlium.com/security' },
  { label: 'System Status', href: 'https://neptlium.com/status' },
] as const;

export function TrustFooter() {
  return (
    <nav aria-label="Legal and security links" className="wx-legal">
      <ul>
        {links.map(({ label, href }) => (
          <li key={label}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
