import { ExperienceHeading } from "@neptlium/ui";
import type { ReactNode } from "react";

interface PageHeaderProps {
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
  readonly badge?: ReactNode;
}

export function PageHeader({ title, description, actions, badge }: PageHeaderProps) {
  return (
    <ExperienceHeading
      title={title}
      description={description}
      actions={actions}
      badge={badge}
      density="compact"
      className="mb-6"
      titleClassName="text-text-primary"
      descriptionClassName="text-sm text-text-muted"
    />
  );
}
