ALTER TABLE journal ADD COLUMN operation TEXT;
--> statement-breakpoint
ALTER TABLE journal ADD COLUMN tenant TEXT;
--> statement-breakpoint
ALTER TABLE journal ADD COLUMN release TEXT;
--> statement-breakpoint
ALTER TABLE journal ADD COLUMN reservation TEXT;
--> statement-breakpoint
CREATE TABLE tenant_checks (
  tenant TEXT NOT NULL, actor TEXT NOT NULL, receipt TEXT NOT NULL, created INTEGER NOT NULL,
  PRIMARY KEY(tenant,actor)
);
