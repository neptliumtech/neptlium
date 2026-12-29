import { ExperienceHeading } from '@neptlium/ui';
import { Breadcrumb, type Crumb } from '@/components/breadcrumb';

export function PageHeader({
  eyebrow,
  title,
  intro,
  crumbs,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  crumbs?: Crumb[];
}) {
  return (
    <section className="route-page-header">
      <div className="container-page route-page-header-inner">
        <div className="route-page-header-content">
          {crumbs && <Breadcrumb items={crumbs} />}
          <ExperienceHeading
            title={title}
            eyebrow={eyebrow}
            description={intro}
            density="editorial"
            eyebrowClassName="eyebrow"
            descriptionClassName="route-page-intro"
          />
        </div>
      </div>
    </section>
  );
}
