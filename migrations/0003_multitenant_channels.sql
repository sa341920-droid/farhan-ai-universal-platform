PRAGMA foreign_keys = ON;
-- Additive multi-tenant creator foundation. Does not modify legacy or v2 business tables.
CREATE TABLE IF NOT EXISTS v2_workspaces (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
 owner_user_id TEXT NOT NULL REFERENCES v2_users(id), status TEXT NOT NULL DEFAULT 'active'
 CHECK(status IN ('active','suspended','archived')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_workspace_members (
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES v2_users(id) ON DELETE CASCADE,
 role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('owner','admin','manager','editor','viewer')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('invited','active','suspended')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(workspace_id,user_id)
);
CREATE TABLE IF NOT EXISTS v2_brands (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL, description TEXT DEFAULT '', logo_url TEXT, cover_url TEXT,
 default_language TEXT NOT NULL DEFAULT 'en', country_code TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_niches (
 id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, category_group TEXT NOT NULL DEFAULT 'general',
 is_system INTEGER NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
 created_by TEXT REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_channels (
 id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 brand_id TEXT REFERENCES v2_brands(id) ON DELETE SET NULL,
 name TEXT NOT NULL, platform TEXT NOT NULL, account_type TEXT NOT NULL DEFAULT 'creator'
 CHECK(account_type IN ('personal','creator','business','client')),
 username TEXT, external_account_id TEXT, niche_id TEXT REFERENCES v2_niches(id),
 language TEXT NOT NULL DEFAULT 'en', country_code TEXT, target_market TEXT,
 audience_notes TEXT, content_strategy TEXT, posting_timezone TEXT DEFAULT 'Asia/Karachi',
 monetization_status TEXT NOT NULL DEFAULT 'unknown',
 connection_status TEXT NOT NULL DEFAULT 'not_connected'
 CHECK(connection_status IN ('not_connected','pending','connected','expired','error','disconnected')),
 approval_required INTEGER NOT NULL DEFAULT 1 CHECK(approval_required IN (0,1)),
 created_by TEXT NOT NULL REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_channels_external_unique
 ON v2_channels(workspace_id,platform,external_account_id) WHERE external_account_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_v2_channels_workspace ON v2_channels(workspace_id,created_at);
CREATE INDEX IF NOT EXISTS idx_v2_workspace_members_user ON v2_workspace_members(user_id,status);
CREATE TABLE IF NOT EXISTS v2_channel_schedules (
 id TEXT PRIMARY KEY, channel_id TEXT NOT NULL REFERENCES v2_channels(id) ON DELETE CASCADE,
 workspace_id TEXT NOT NULL REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 timezone TEXT NOT NULL DEFAULT 'Asia/Karachi', schedule_json TEXT NOT NULL DEFAULT '{}',
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS v2_module_registry (
 module_key TEXT PRIMARY KEY, module_name TEXT NOT NULL, module_group TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'PLANNED' CHECK(status IN ('PLANNED','IN PROGRESS','IMPLEMENTED','TESTED','BLOCKED','FAILED')),
 frontend_status TEXT NOT NULL DEFAULT 'PLANNED', backend_status TEXT NOT NULL DEFAULT 'PLANNED',
 database_status TEXT NOT NULL DEFAULT 'PLANNED', integration_status TEXT NOT NULL DEFAULT 'BLOCKED',
 permission_status TEXT NOT NULL DEFAULT 'PLANNED', test_evidence TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Owner-editable starter niche catalog requested for multi-channel creator workspaces.
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-001','Islamic education','islamic',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-002','Quran learning','islamic',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-003','Hadith education','islamic',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-004','Islamic history','islamic',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-005','General education','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-006','School learning','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-007','University education','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-008','Science','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-009','Technology','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-010','Artificial intelligence','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-011','Software tutorials','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-012','Mobile technology','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-013','Computer tutorials','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-014','Business education','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-015','Entrepreneurship','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-016','Online earning education','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-017','Finance education','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-018','Personal productivity','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-019','Motivation','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-020','Self-improvement','education_business',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-021','News and current affairs','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-022','World history','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-023','Geography','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-024','Politics and public affairs','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-025','Sports','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-026','Cricket','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-027','Football','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-028','Gaming','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-029','Game tutorials','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-030','Entertainment','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-031','Film and television commentary','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-032','Music commentary and licensed music content','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-033','Comedy','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-034','Sketches','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-035','Animation','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-036','Cartoon and family content','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-037','Storytelling','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-038','Documentaries','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-039','Podcasts','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-040','Interviews','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-041','Business interviews','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-042','Product reviews','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-043','Unboxing','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-044','Comparisons','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-045','Shopping guides','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-046','E-commerce','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-047','Fashion','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-048','Beauty','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-049','Lifestyle','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-050','Health and wellness education','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-051','Fitness','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-052','Cooking','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-053','Recipes','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-054','Food reviews','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-055','Travel','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-056','Tourism','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-057','Photography','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-058','Videography','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-059','Design','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-060','Graphic design','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-061','Printing tutorials','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-062','DIY projects','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-063','Crafting','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-064','Home improvement','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-065','Gardening','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-066','Agriculture','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-067','Animals and pets','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-068','Nature and environment','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-069','Automotive','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-070','Vehicle reviews','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-071','Real estate education','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-072','Career guidance','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-073','Job information','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-074','Freelancing','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-075','Language learning','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-076','English learning','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-077','Urdu learning','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-078','Kids'' education','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-079','Parenting education','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-080','Personal organization','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-081','Daily life tips','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-082','Local business promotion','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-083','Product demonstrations','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-084','Customer testimonials with permission','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-085','Public-interest education','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-086','General knowledge','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-087','Facts and explainers','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-088','Book summaries and reviews','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-089','Literature','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-090','Art and culture','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-091','Fashion design','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-092','Textile and apparel','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-093','Printing and sublimation','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-094','Mobile accessories','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-095','Earning and business case studies','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-096','Educational Shorts','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-097','Entertainment Shorts','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-098','News explainers','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-099','Long-form educational videos','general',1);
INSERT OR IGNORE INTO v2_niches(id,name,category_group,is_system) VALUES('seed-niche-100','Live-stream content where authorized','general',1);
