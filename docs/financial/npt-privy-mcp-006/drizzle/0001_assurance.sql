CREATE TABLE checks (actor TEXT PRIMARY KEY, receipt TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE journal (
 request TEXT PRIMARY KEY, app TEXT NOT NULL, actor TEXT NOT NULL, reviewer TEXT NOT NULL,
 digest TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL,
 outcome TEXT NOT NULL CHECK(outcome IN ('claimed','uncertain','verified')),
 policy TEXT, finished INTEGER
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_policy_probe_per_app ON journal(app);
