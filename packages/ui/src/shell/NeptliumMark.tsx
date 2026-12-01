import type { CSSProperties, ReactElement } from "react";

export type NeptliumMarkTone = "teal" | "ink" | "paper" | "current";

export interface NeptliumMarkProps {
  readonly size?: number;
  readonly className?: string;
  readonly animated?: boolean;
  readonly tone?: NeptliumMarkTone;
}

const toneColor: Record<NeptliumMarkTone, string> = {
  teal: "var(--color-brand)",
  ink: "var(--color-text-inverse)",
  paper: "var(--color-text-primary)",
  current: "currentColor",
};

/**
 * Canonical Neptlium geometric N mark.
 * Executive-approved filled geometry for the unified platform and brand assets.
 */
export function NeptliumMark({
  size = 22,
  className,
  animated = false,
  tone = "current",
}: NeptliumMarkProps): ReactElement {
  const style: CSSProperties = {
    color: toneColor[tone],
    ...(animated
      ? { animation: "neptlium-breathe 2.4s var(--motion-ease-in-out) infinite" }
      : {}),
  };

  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className={className}
      style={style}
      role="img"
      aria-label="Neptlium"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path fill="currentColor" d="M5 28L16 7L25 12L14 33Z M17 29L28 8L35 12L24 33Z M12 13L29 27L24 34L7 20Z" />
    </svg>
  );
}
