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
 id TEXT PRIMARY KEY, name TEXT NOT NULL, category_group TEXT NOT NULL DEFAULT 'general',
 is_system INTEGER NOT NULL DEFAULT 0 CHECK(is_system IN (0,1)),
 workspace_id TEXT REFERENCES v2_workspaces(id) ON DELETE CASCADE,
 created_by TEXT REFERENCES v2_users(id), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_niches_system_name ON v2_niches(name) WHERE is_system=1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_v2_niches_workspace_name ON v2_niches(workspace_id,name) WHERE workspace_id IS NOT NULL;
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
 module_key TEXT PRIMARY KEY, module_name TEXT NOT NULL, module_group TEXT NOT NULL, purpose TEXT NOT NULL DEFAULT '',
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

-- Traceability catalog: all 200 requested modules start PLANNED; only implemented foundations are promoted.
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('super_admin_dashboard','Super Admin Dashboard','Central Platform and Administration','Manage super admin dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('owner_dashboard','Owner Dashboard','Central Platform and Administration','Manage owner dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('user_dashboard','User Dashboard','Central Platform and Administration','Manage user dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('multi_workspace_manager','Multi-Workspace Manager','Central Platform and Administration','Manage multi-workspace manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('organization_manager','Organization Manager','Central Platform and Administration','Manage organization manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('team_manager','Team Manager','Central Platform and Administration','Manage team manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('role_and_permission_manager','Role and Permission Manager','Central Platform and Administration','Manage role and permission manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('subscription_plan_manager','Subscription Plan Manager','Central Platform and Administration','Manage subscription plan manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('system_settings','System Settings','Central Platform and Administration','Manage system settings workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('global_search','Global Search','Central Platform and Administration','Manage global search workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('notification_center','Notification Center','Central Platform and Administration','Manage notification center workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('activity_history','Activity History','Central Platform and Administration','Manage activity history workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('audit_log_viewer','Audit Log Viewer','Central Platform and Administration','Manage audit log viewer workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('feature_enable_disable_manager','Feature Enable/Disable Manager','Central Platform and Administration','Manage feature enable/disable manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('system_health_dashboard','System Health Dashboard','Central Platform and Administration','Manage system health dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('farhan_ai_central_assistant','FARHAN AI Central Assistant','AI and Agent Tools','Manage farhan ai central assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_agent_marketplace','AI Agent Marketplace','AI and Agent Tools','Manage ai agent marketplace workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('specialist_agent_manager','Specialist Agent Manager','AI and Agent Tools','Manage specialist agent manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('multi_agent_task_coordinator','Multi-Agent Task Coordinator','AI and Agent Tools','Manage multi-agent task coordinator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_provider_catalog','AI Provider Catalog','AI and Agent Tools','Manage ai provider catalog workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_model_selector','AI Model Selector','AI and Agent Tools','Manage ai model selector workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_provider_fallback_router','AI Provider Fallback Router','AI and Agent Tools','Manage ai provider fallback router workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_usage_tracker','AI Usage Tracker','AI and Agent Tools','Manage ai usage tracker workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_cost_calculator','AI Cost Calculator','AI and Agent Tools','Manage ai cost calculator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('prompt_library','Prompt Library','AI and Agent Tools','Manage prompt library workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('prompt_version_manager','Prompt Version Manager','AI and Agent Tools','Manage prompt version manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('document_assistant','Document Assistant','AI and Agent Tools','Manage document assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('file_analysis_tool','File Analysis Tool','AI and Agent Tools','Manage file analysis tool workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('research_assistant','Research Assistant','AI and Agent Tools','Manage research assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('translation_tool','Translation Tool','AI and Agent Tools','Manage translation tool workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('summarization_tool','Summarization Tool','AI and Agent Tools','Manage summarization tool workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('data_analysis_assistant','Data Analysis Assistant','AI and Agent Tools','Manage data analysis assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('code_review_assistant','Code Review Assistant','AI and Agent Tools','Manage code review assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('debugging_assistant','Debugging Assistant','AI and Agent Tools','Manage debugging assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('automation_assistant','Automation Assistant','AI and Agent Tools','Manage automation assistant workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_quality_review','AI Quality Review','AI and Agent Tools','Manage ai quality review workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('knowledge_base_manager','Knowledge Base Manager','AI and Agent Tools','Manage knowledge base manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('agent_permission_manager','Agent Permission Manager','AI and Agent Tools','Manage agent permission manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('agent_execution_history','Agent Execution History','AI and Agent Tools','Manage agent execution history workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ai_budget_and_quota_controls','AI Budget and Quota Controls','AI and Agent Tools','Manage ai budget and quota controls workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('multi_platform_account_manager','Multi-Platform Account Manager','Social Media and Creator Tools','Manage multi-platform account manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('youtube_channel_manager','YouTube Channel Manager','Social Media and Creator Tools','Manage youtube channel manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('facebook_page_manager','Facebook Page Manager','Social Media and Creator Tools','Manage facebook page manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('instagram_account_manager','Instagram Account Manager','Social Media and Creator Tools','Manage instagram account manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('tiktok_account_manager','TikTok Account Manager','Social Media and Creator Tools','Manage tiktok account manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('whatsapp_business_manager','WhatsApp Business Manager','Social Media and Creator Tools','Manage whatsapp business manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('snapchat_account_manager','Snapchat Account Manager','Social Media and Creator Tools','Manage snapchat account manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('linkedin_page_manager','LinkedIn Page Manager','Social Media and Creator Tools','Manage linkedin page manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('pinterest_account_manager','Pinterest Account Manager','Social Media and Creator Tools','Manage pinterest account manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('x_account_manager','X Account Manager','Social Media and Creator Tools','Manage x account manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('telegram_channel_manager','Telegram Channel Manager','Social Media and Creator Tools','Manage telegram channel manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('google_business_profile_manager','Google Business Profile Manager','Social Media and Creator Tools','Manage google business profile manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('channel_portfolio_dashboard','Channel Portfolio Dashboard','Social Media and Creator Tools','Manage channel portfolio dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('content_calendar','Content Calendar','Social Media and Creator Tools','Manage content calendar workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('post_draft_manager','Post Draft Manager','Social Media and Creator Tools','Manage post draft manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('bulk_content_planner','Bulk Content Planner','Social Media and Creator Tools','Manage bulk content planner workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('post_scheduler','Post Scheduler','Social Media and Creator Tools','Manage post scheduler workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('publishing_queue','Publishing Queue','Social Media and Creator Tools','Manage publishing queue workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('publishing_approval_center','Publishing Approval Center','Social Media and Creator Tools','Manage publishing approval center workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('publishing_error_manager','Publishing Error Manager','Social Media and Creator Tools','Manage publishing error manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('social_media_analytics','Social Media Analytics','Social Media and Creator Tools','Manage social media analytics workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('audience_analytics','Audience Analytics','Social Media and Creator Tools','Manage audience analytics workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('engagement_analytics','Engagement Analytics','Social Media and Creator Tools','Manage engagement analytics workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('comment_manager','Comment Manager','Social Media and Creator Tools','Manage comment manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('message_inbox','Message Inbox','Social Media and Creator Tools','Manage message inbox workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('social_listening_and_mention_monitor','Social Listening and Mention Monitor','Social Media and Creator Tools','Manage social listening and mention monitor workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('competitor_research','Competitor Research','Social Media and Creator Tools','Manage competitor research workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('hashtag_research','Hashtag Research','Social Media and Creator Tools','Manage hashtag research workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('keyword_research','Keyword Research','Social Media and Creator Tools','Manage keyword research workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('trend_radar','Trend Radar','Social Media and Creator Tools','Manage trend radar workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('youtube_long_form_studio','YouTube Long-Form Studio','Video, Audio and Content Production','Manage youtube long-form studio workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('shorts_studio','Shorts Studio','Video, Audio and Content Production','Manage shorts studio workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('reels_studio','Reels Studio','Video, Audio and Content Production','Manage reels studio workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('tiktok_video_studio','TikTok Video Studio','Video, Audio and Content Production','Manage tiktok video studio workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('video_script_writer','Video Script Writer','Video, Audio and Content Production','Manage video script writer workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('storyboard_creator','Storyboard Creator','Video, Audio and Content Production','Manage storyboard creator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('hook_and_intro_generator','Hook and Intro Generator','Video, Audio and Content Production','Manage hook and intro generator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('video_title_optimizer','Video Title Optimizer','Video, Audio and Content Production','Manage video title optimizer workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('description_generator','Description Generator','Video, Audio and Content Production','Manage description generator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('thumbnail_brief_creator','Thumbnail Brief Creator','Video, Audio and Content Production','Manage thumbnail brief creator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('thumbnail_design_workflow','Thumbnail Design Workflow','Video, Audio and Content Production','Manage thumbnail design workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('image_generation_workflow','Image Generation Workflow','Video, Audio and Content Production','Manage image generation workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('video_generation_workflow','Video Generation Workflow','Video, Audio and Content Production','Manage video generation workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('video_editing_workflow','Video Editing Workflow','Video, Audio and Content Production','Manage video editing workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('video_clip_extractor','Video Clip Extractor','Video, Audio and Content Production','Manage video clip extractor workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('subtitle_generator','Subtitle Generator','Video, Audio and Content Production','Manage subtitle generator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('caption_editor','Caption Editor','Video, Audio and Content Production','Manage caption editor workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('translation_and_dubbing_workflow','Translation and Dubbing Workflow','Video, Audio and Content Production','Manage translation and dubbing workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('voice_over_workflow','Voice-Over Workflow','Video, Audio and Content Production','Manage voice-over workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('audio_cleanup_workflow','Audio Cleanup Workflow','Video, Audio and Content Production','Manage audio cleanup workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('podcast_studio','Podcast Studio','Video, Audio and Content Production','Manage podcast studio workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('livestream_planner','Livestream Planner','Video, Audio and Content Production','Manage livestream planner workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('content_repurposing_tool','Content Repurposing Tool','Video, Audio and Content Production','Manage content repurposing tool workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('content_quality_checker','Content Quality Checker','Video, Audio and Content Production','Manage content quality checker workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('copyright_and_media_rights_register','Copyright and Media Rights Register','Video, Audio and Content Production','Manage copyright and media rights register workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('business_management_dashboard','Business Management Dashboard','Business and Revenue Tools','Manage business management dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('crm_and_lead_manager','CRM and Lead Manager','Business and Revenue Tools','Manage crm and lead manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('customer_database','Customer Database','Business and Revenue Tools','Manage customer database workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('customer_support_desk','Customer Support Desk','Business and Revenue Tools','Manage customer support desk workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('helpdesk_ticket_manager','Helpdesk Ticket Manager','Business and Revenue Tools','Manage helpdesk ticket manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('sales_pipeline','Sales Pipeline','Business and Revenue Tools','Manage sales pipeline workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('quotation_manager','Quotation Manager','Business and Revenue Tools','Manage quotation manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('proposal_generator','Proposal Generator','Business and Revenue Tools','Manage proposal generator workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('invoice_manager','Invoice Manager','Business and Revenue Tools','Manage invoice manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('payment_tracking','Payment Tracking','Business and Revenue Tools','Manage payment tracking workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('expense_manager','Expense Manager','Business and Revenue Tools','Manage expense manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('revenue_dashboard','Revenue Dashboard','Business and Revenue Tools','Manage revenue dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('profit_and_loss','Profit and Loss','Business and Revenue Tools','Manage profit and loss workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('commission_manager','Commission Manager','Business and Revenue Tools','Manage commission manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('affiliate_link_manager','Affiliate Link Manager','Business and Revenue Tools','Manage affiliate link manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('affiliate_conversion_tracker','Affiliate Conversion Tracker','Business and Revenue Tools','Manage affiliate conversion tracker workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('sponsor_and_advertiser_crm','Sponsor and Advertiser CRM','Business and Revenue Tools','Manage sponsor and advertiser crm workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('advertising_campaign_manager','Advertising Campaign Manager','Business and Revenue Tools','Manage advertising campaign manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('client_project_manager','Client Project Manager','Business and Revenue Tools','Manage client project manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('client_contract_register','Client Contract Register','Business and Revenue Tools','Manage client contract register workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('service_booking_manager','Service Booking Manager','Business and Revenue Tools','Manage service booking manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('appointment_scheduler','Appointment Scheduler','Business and Revenue Tools','Manage appointment scheduler workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('freelance_job_manager','Freelance Job Manager','Business and Revenue Tools','Manage freelance job manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('digital_product_store','Digital Product Store','Business and Revenue Tools','Manage digital product store workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('online_course_manager','Online Course Manager','Business and Revenue Tools','Manage online course manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('online_store_builder','Online Store Builder','Marketplace and E-Commerce Tools','Manage online store builder workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('product_catalog','Product Catalog','Marketplace and E-Commerce Tools','Manage product catalog workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('product_image_manager','Product Image Manager','Marketplace and E-Commerce Tools','Manage product image manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('shopping_cart','Shopping Cart','Marketplace and E-Commerce Tools','Manage shopping cart workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('checkout_manager','Checkout Manager','Marketplace and E-Commerce Tools','Manage checkout manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('order_manager','Order Manager','Marketplace and E-Commerce Tools','Manage order manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('delivery_tracking','Delivery Tracking','Marketplace and E-Commerce Tools','Manage delivery tracking workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('coupon_and_discount_manager','Coupon and Discount Manager','Marketplace and E-Commerce Tools','Manage coupon and discount manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('wholesale_pricing_manager','Wholesale Pricing Manager','Marketplace and E-Commerce Tools','Manage wholesale pricing manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('vendor_seller_manager','Vendor/Seller Manager','Marketplace and E-Commerce Tools','Manage vendor/seller manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('marketplace_listing_manager','Marketplace Listing Manager','Marketplace and E-Commerce Tools','Manage marketplace listing manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('product_review_manager','Product Review Manager','Marketplace and E-Commerce Tools','Manage product review manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('customer_loyalty_program','Customer Loyalty Program','Marketplace and E-Commerce Tools','Manage customer loyalty program workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('gift_card_manager','Gift Card Manager','Marketplace and E-Commerce Tools','Manage gift card manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('subscription_product_manager','Subscription Product Manager','Marketplace and E-Commerce Tools','Manage subscription product manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('royal_mobile_printing_store_erp','Royal Mobile & Printing Store ERP','ERP and Shop Operations','Manage royal mobile & printing store erp workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('pos','POS','ERP and Shop Operations','Manage pos workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('inventory_manager','Inventory Manager','ERP and Shop Operations','Manage inventory manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('barcode_and_sku_manager','Barcode and SKU Manager','ERP and Shop Operations','Manage barcode and sku manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('purchase_manager','Purchase Manager','ERP and Shop Operations','Manage purchase manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('supplier_manager','Supplier Manager','ERP and Shop Operations','Manage supplier manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('customer_ledger','Customer Ledger','ERP and Shop Operations','Manage customer ledger workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('supplier_ledger','Supplier Ledger','ERP and Shop Operations','Manage supplier ledger workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('cash_book','Cash Book','ERP and Shop Operations','Manage cash book workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('bank_and_wallet_accounts','Bank and Wallet Accounts','ERP and Shop Operations','Manage bank and wallet accounts workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('tax_settings','Tax Settings','ERP and Shop Operations','Manage tax settings workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('production_job_manager','Production Job Manager','ERP and Shop Operations','Manage production job manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('printing_order_manager','Printing Order Manager','ERP and Shop Operations','Manage printing order manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('rental_manager','Rental Manager','ERP and Shop Operations','Manage rental manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('staff_and_attendance_manager','Staff and Attendance Manager','ERP and Shop Operations','Manage staff and attendance manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('staff_task_manager','Staff Task Manager','ERP and Shop Operations','Manage staff task manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('stock_alerts','Stock Alerts','ERP and Shop Operations','Manage stock alerts workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('daily_cash_closing','Daily Cash Closing','ERP and Shop Operations','Manage daily cash closing workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('business_reports','Business Reports','ERP and Shop Operations','Manage business reports workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('pdf_and_excel_export','PDF and Excel Export','ERP and Shop Operations','Manage pdf and excel export workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('workflow_builder','Workflow Builder','Automation, Security and Reliability','Manage workflow builder workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('scheduled_task_manager','Scheduled Task Manager','Automation, Security and Reliability','Manage scheduled task manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('trigger_and_event_manager','Trigger and Event Manager','Automation, Security and Reliability','Manage trigger and event manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('approval_workflow','Approval Workflow','Automation, Security and Reliability','Manage approval workflow workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('automation_execution_history','Automation Execution History','Automation, Security and Reliability','Manage automation execution history workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('retry_and_failure_manager','Retry and Failure Manager','Automation, Security and Reliability','Manage retry and failure manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('emergency_stop','Emergency Stop','Automation, Security and Reliability','Manage emergency stop workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('webhook_manager','Webhook Manager','Automation, Security and Reliability','Manage webhook manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('integration_health_monitor','Integration Health Monitor','Automation, Security and Reliability','Manage integration health monitor workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('backup_manager','Backup Manager','Automation, Security and Reliability','Manage backup manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('restore_manager','Restore Manager','Automation, Security and Reliability','Manage restore manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('security_dashboard','Security Dashboard','Automation, Security and Reliability','Manage security dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('login_and_session_manager','Login and Session Manager','Automation, Security and Reliability','Manage login and session manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('fraud_and_abuse_alerts','Fraud and Abuse Alerts','Automation, Security and Reliability','Manage fraud and abuse alerts workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('data_export_and_privacy_controls','Data Export and Privacy Controls','Automation, Security and Reliability','Manage data export and privacy controls workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('learning_management_system','Learning Management System','Education and Community','Manage learning management system workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('course_builder','Course Builder','Education and Community','Manage course builder workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('student_manager','Student Manager','Education and Community','Manage student manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('teacher_instructor_manager','Teacher/Instructor Manager','Education and Community','Manage teacher/instructor manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('quiz_and_assessment_builder','Quiz and Assessment Builder','Education and Community','Manage quiz and assessment builder workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('certificate_manager','Certificate Manager','Education and Community','Manage certificate manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('membership_community','Membership Community','Education and Community','Manage membership community workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('discussion_forum','Discussion Forum','Education and Community','Manage discussion forum workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('event_manager','Event Manager','Education and Community','Manage event manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('webinar_manager','Webinar Manager','Education and Community','Manage webinar manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('campaign_planner','Campaign Planner','Growth, Advertising and Analytics','Manage campaign planner workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ad_creative_studio','Ad Creative Studio','Growth, Advertising and Analytics','Manage ad creative studio workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('ad_budget_tracker','Ad Budget Tracker','Growth, Advertising and Analytics','Manage ad budget tracker workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('advertiser_portal','Advertiser Portal','Growth, Advertising and Analytics','Manage advertiser portal workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('sponsor_campaign_manager','Sponsor Campaign Manager','Growth, Advertising and Analytics','Manage sponsor campaign manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('brand_collaboration_manager','Brand Collaboration Manager','Growth, Advertising and Analytics','Manage brand collaboration manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('influencer_discovery','Influencer Discovery','Growth, Advertising and Analytics','Manage influencer discovery workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('referral_program','Referral Program','Growth, Advertising and Analytics','Manage referral program workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('customer_referral_tracker','Customer Referral Tracker','Growth, Advertising and Analytics','Manage customer referral tracker workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('seo_manager','SEO Manager','Growth, Advertising and Analytics','Manage seo manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('website_analytics','Website Analytics','Growth, Advertising and Analytics','Manage website analytics workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('landing_page_builder','Landing Page Builder','Growth, Advertising and Analytics','Manage landing page builder workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('email_marketing','Email Marketing','Growth, Advertising and Analytics','Manage email marketing workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('newsletter_manager','Newsletter Manager','Growth, Advertising and Analytics','Manage newsletter manager workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('conversion_funnel_analytics','Conversion Funnel Analytics','Growth, Advertising and Analytics','Manage conversion funnel analytics workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('customer_retention_analytics','Customer Retention Analytics','Growth, Advertising and Analytics','Manage customer retention analytics workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('revenue_forecasting','Revenue Forecasting','Growth, Advertising and Analytics','Manage revenue forecasting workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('business_kpi_dashboard','Business KPI Dashboard','Growth, Advertising and Analytics','Manage business kpi dashboard workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('channel_comparison','Channel Comparison','Growth, Advertising and Analytics','Manage channel comparison workflows, records and access controls.');
INSERT OR IGNORE INTO v2_module_registry(module_key,module_name,module_group,purpose) VALUES('portfolio_performance_reports','Portfolio Performance Reports','Growth, Advertising and Analytics','Manage portfolio performance reports workflows, records and access controls.');
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='multi_workspace_manager';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='owner_dashboard';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='user_dashboard';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='activity_history';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='audit_log_viewer';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='multi_platform_account_manager';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='post_draft_manager';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='publishing_approval_center';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='customer_database';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='order_manager';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='inventory_manager';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='customer_ledger';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='approval_workflow';
UPDATE v2_module_registry SET status='IMPLEMENTED',frontend_status='IMPLEMENTED',backend_status='IMPLEMENTED',database_status='IMPLEMENTED',permission_status='IMPLEMENTED',integration_status='BLOCKED' WHERE module_key='backup_manager';

-- Do not mark audit viewer, backup restore manager or generic user dashboard implemented before those workflows exist.
UPDATE v2_module_registry SET status='PLANNED',frontend_status='PLANNED',backend_status='PLANNED',database_status='PLANNED',permission_status='PLANNED',integration_status='BLOCKED' WHERE module_key IN ('user_dashboard','activity_history','audit_log_viewer','backup_manager');
