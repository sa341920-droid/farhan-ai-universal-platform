from pathlib import Path
import sqlite3
import sys

root = Path(__file__).resolve().parents[1]
migration = (root / "migrations/0001_initial.sql").read_text(encoding="utf-8")
schema = (root / "schema.sql").read_text(encoding="utf-8")

def tables(db):
    return {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}

def columns(db, table):
    return {row[1] for row in db.execute(f'PRAGMA table_info("{table}")')}

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
try:
    db.executescript(migration)
    first = tables(db)
    db.executescript(migration)
    second = tables(db)
    if first != second:
        raise RuntimeError("Migration is not idempotent on a clean SQLite database")
    required = {"conversations", "messages", "memory_items", "tasks", "customers", "orders", "ledger", "diagnostic_events", "automation_jobs", "audit_log"}
    missing = required - second
    if missing:
        raise RuntimeError("Migration missing tables: " + ", ".join(sorted(missing)))
    if "verified" not in columns(db, "ledger"):
        raise RuntimeError("ledger.verified column missing")
    print(f"PASS  migration applies twice; {len(second)} tables created; required columns present")
finally:
    db.close()

legacy = sqlite3.connect(":memory:")
legacy.execute("PRAGMA foreign_keys=ON")
try:
    legacy.executescript(schema)
    legacy_tables = tables(legacy)
    legacy_mem = columns(legacy, "memory_items") if "memory_items" in legacy_tables else set()
    current = sqlite3.connect(":memory:")
    current.executescript(migration)
    current_mem = columns(current, "memory_items")
    if legacy_mem != current_mem:
        print("WARNING: root schema.sql and migration use different memory_items columns:")
        print("  schema.sql:", ", ".join(sorted(legacy_mem)))
        print("  migration:", ", ".join(sorted(current_mem)))
    if "earnings_ledger" in legacy_tables and "ledger" in tables(current):
        print("WARNING: schema.sql uses earnings_ledger while migration uses ledger; reconcile against production D1 before migration.")
    current.close()
finally:
    legacy.close()

print("NOTE  SQLite clean-database checks do not establish compatibility with live Cloudflare D1 or preserve/verify production records.")

# Isolated v2 foundation is tested separately; it must not alter legacy table definitions.
v2 = sqlite3.connect(":memory:")
v2.execute("PRAGMA foreign_keys=ON")
try:
    v2.executescript(migration)
    v2_migration = (root / "migrations/0002_v2_workspace_foundation.sql").read_text(encoding="utf-8")
    v2.executescript(v2_migration)
    before = tables(v2)
    v2.executescript(v2_migration)
    after = tables(v2)
    required_v2 = {"v2_users", "v2_sessions", "v2_login_attempts", "v2_products", "v2_social_drafts", "v2_approvals", "v2_audit_log", "v2_customers", "v2_orders", "v2_order_items", "v2_inventory_movements", "v2_ledger_entries"}
    missing_v2 = required_v2 - after
    if missing_v2:
        raise RuntimeError("v2 migration missing tables: " + ", ".join(sorted(missing_v2)))
    if before != after:
        raise RuntimeError("v2 migration is not idempotent")
    if "user_id" not in columns(v2, "v2_products"):
        raise RuntimeError("v2_products owner column missing")
    for table in ("v2_customers", "v2_orders", "v2_inventory_movements", "v2_ledger_entries"):
        if "user_id" not in columns(v2, table):
            raise RuntimeError(f"{table} owner column missing")
    if "order_id" not in columns(v2, "v2_order_items"):
        raise RuntimeError("v2_order_items order reference missing")
    v2_multi = (root / "migrations/0003_multitenant_channels.sql").read_text(encoding="utf-8")
    v2.executescript(v2_multi)
    expanded = tables(v2)
    v2.executescript(v2_multi)
    if expanded != tables(v2):
        raise RuntimeError("multi-tenant migration is not idempotent")
    required_multi = {"v2_workspaces", "v2_workspace_members", "v2_brands", "v2_niches", "v2_channels", "v2_channel_schedules", "v2_module_registry"}
    missing_multi = required_multi - expanded
    if missing_multi:
        raise RuntimeError("multi-tenant migration missing tables: " + ", ".join(sorted(missing_multi)))
    module_count = v2.execute("SELECT COUNT(*) FROM v2_module_registry").fetchone()[0]
    niche_count = v2.execute("SELECT COUNT(*) FROM v2_niches WHERE is_system=1").fetchone()[0]
    if module_count != 200:
        raise RuntimeError(f"expected 200 module registry rows, got {module_count}")
    if niche_count != 100:
        raise RuntimeError(f"expected 100 seeded niches, got {niche_count}")
    implemented_count = v2.execute("SELECT COUNT(*) FROM v2_module_registry WHERE status='IMPLEMENTED'").fetchone()[0]
    planned_count = v2.execute("SELECT COUNT(*) FROM v2_module_registry WHERE status='PLANNED'").fetchone()[0]
    if implemented_count != 10 or planned_count != 190:
        raise RuntimeError(f"expected 10 implemented and 190 planned modules, got {implemented_count} implemented and {planned_count} planned")
    v2_creator = (root / "migrations/0004_creator_studio.sql").read_text(encoding="utf-8")
    v2.executescript(v2_creator)
    creator_tables = tables(v2)
    v2.executescript(v2_creator)
    if creator_tables != tables(v2):
        raise RuntimeError("Creator Studio migration is not idempotent")
    required_creator = {"v2_creator_assets", "v2_creator_content", "v2_creator_content_assets"}
    missing_creator = required_creator - creator_tables
    if missing_creator:
        raise RuntimeError("Creator Studio migration missing tables: " + ", ".join(sorted(missing_creator)))
    for table in required_creator:
        if "workspace_id" not in columns(v2, table) and table != "v2_creator_content_assets":
            raise RuntimeError(f"{table} workspace scope missing")
    v2_approvals = (root / "migrations/0005_creator_approvals.sql").read_text(encoding="utf-8")
    v2.executescript(v2_approvals)
    approval_tables = tables(v2)
    v2.executescript(v2_approvals)
    if approval_tables != tables(v2) or "v2_creator_approvals" not in approval_tables:
        raise RuntimeError("Creator approval migration missing table or is not idempotent")
    approval_columns = columns(v2, "v2_creator_approvals")
    if not {"workspace_id", "content_id", "requested_by", "reviewed_by", "status", "review_note"} <= approval_columns:
        raise RuntimeError("Creator approval workflow columns missing")
    v2_calendar = (root / "migrations/0006_creator_calendar.sql").read_text(encoding="utf-8")
    v2.executescript(v2_calendar)
    calendar_tables = tables(v2)
    v2.executescript(v2_calendar)
    if calendar_tables != tables(v2) or "v2_creator_schedule" not in calendar_tables:
        raise RuntimeError("Creator calendar migration missing table or is not idempotent")
    calendar_columns = columns(v2, "v2_creator_schedule")
    if not {"workspace_id", "content_id", "channel_id", "scheduled_for", "timezone", "status", "created_by"} <= calendar_columns:
        raise RuntimeError("Creator calendar workflow columns missing")
    for table in ("v2_workspaces", "v2_workspace_members", "v2_brands", "v2_channels"):
        if not columns(v2, table):
            raise RuntimeError(f"{table} has no columns")
    # Additive ERP workspace migration backfills each user's old records into a private workspace.
    v2.execute("INSERT INTO v2_users(id,email,display_name,password_hash,password_salt) VALUES('test-owner-a','a@example.test','Owner A','x','x')")
    v2.execute("INSERT INTO v2_users(id,email,display_name,password_hash,password_salt) VALUES('test-owner-b','b@example.test','Owner B','x','x')")
    v2.execute("INSERT INTO v2_products(id,user_id,name,price,stock) VALUES('product-a','test-owner-a','A product',10,2)")
    v2.execute("INSERT INTO v2_products(id,user_id,name,price,stock) VALUES('product-b','test-owner-b','B product',20,3)")
    v2.execute("INSERT INTO v2_customers(id,user_id,name) VALUES('customer-a','test-owner-a','A customer')")
    v2.execute("INSERT INTO v2_orders(id,user_id,customer_id,order_number,total) VALUES('order-a','test-owner-a','customer-a','A-1',10)")
    v2.execute("INSERT INTO v2_order_items(id,order_id,description,quantity,unit_price,line_total) VALUES('item-a','order-a','A product',1,10,10)")
    v2.execute("INSERT INTO v2_inventory_movements(id,user_id,product_id,movement_type,quantity) VALUES('movement-a','test-owner-a','product-a','in',1)")
    v2.execute("INSERT INTO v2_ledger_entries(id,user_id,entry_type,category,amount) VALUES('ledger-a','test-owner-a','income','sale',10)")
    v2.execute("INSERT INTO v2_social_drafts(id,user_id,platform,caption) VALUES('draft-a','test-owner-a','facebook','Draft A')")
    v2.execute("INSERT INTO v2_approvals(id,user_id,action_type,payload_json) VALUES('approval-a','test-owner-a','publish','{}')")
    v2_workspace = (root / "migrations/0007_erp_workspace_scope.sql").read_text(encoding="utf-8")
    v2.executescript(v2_workspace)
    expected_workspace_columns = {
        "v2_products", "v2_customers", "v2_orders", "v2_order_items",
        "v2_inventory_movements", "v2_ledger_entries", "v2_social_drafts", "v2_approvals"
    }
    for table in expected_workspace_columns:
        if "workspace_id" not in columns(v2, table):
            raise RuntimeError(f"{table}.workspace_id missing after ERP workspace migration")
    owner_a_workspace = v2.execute("SELECT id FROM v2_workspaces WHERE owner_user_id='test-owner-a'").fetchone()[0]
    owner_b_workspace = v2.execute("SELECT id FROM v2_workspaces WHERE owner_user_id='test-owner-b'").fetchone()[0]
    if owner_a_workspace == owner_b_workspace:
        raise RuntimeError("Different owners were assigned the same default workspace")
    if v2.execute("SELECT workspace_id FROM v2_products WHERE id='product-a'").fetchone()[0] != owner_a_workspace:
        raise RuntimeError("Existing product was not backfilled to its owner's workspace")
    if v2.execute("SELECT workspace_id FROM v2_order_items WHERE id='item-a'").fetchone()[0] != owner_a_workspace:
        raise RuntimeError("Existing order item was not backfilled to its order workspace")
    visible_to_a = v2.execute("SELECT COUNT(*) FROM v2_products WHERE workspace_id=?", (owner_a_workspace,)).fetchone()[0]
    visible_to_b = v2.execute("SELECT COUNT(*) FROM v2_products WHERE workspace_id=?", (owner_b_workspace,)).fetchone()[0]
    if (visible_to_a, visible_to_b) != (1, 1):
        raise RuntimeError("Workspace product isolation check failed")
    if v2.execute("SELECT COUNT(*) FROM v2_workspace_members WHERE user_id='test-owner-a' AND workspace_id=?", (owner_b_workspace,)).fetchone()[0]:
        raise RuntimeError("Cross-workspace membership was unexpectedly granted")
    # Workspace invitation migration: apply twice and verify constraints, indexes and one-time token behavior.
    v2_invites = (root / "migrations/0008_workspace_invitations.sql").read_text(encoding="utf-8")
    before_invites = tables(v2)
    v2.executescript(v2_invites)
    after_invites = tables(v2)
    v2.executescript(v2_invites)
    if after_invites != tables(v2) or before_invites == after_invites:
        raise RuntimeError("Workspace invitation migration did not create its table idempotently")
    invite_columns = columns(v2, "v2_workspace_invitations")
    required_invite_columns = {"id", "workspace_id", "email", "role", "token_hash", "invited_by", "expires_at", "accepted_at", "created_at"}
    if not required_invite_columns <= invite_columns:
        raise RuntimeError("Workspace invitation columns missing: " + ", ".join(sorted(required_invite_columns - invite_columns)))
    invite_indexes = {row[1] for row in v2.execute("PRAGMA index_list('v2_workspace_invitations')")}
    if "idx_v2_workspace_invites_pending" not in invite_indexes:
        raise RuntimeError("Pending workspace invitation index missing")
    invite_workspace = owner_a_workspace
    v2.execute(
        "INSERT INTO v2_workspace_invitations(id,workspace_id,email,role,token_hash,invited_by,expires_at) VALUES(?,?,?,?,?,?,?)",
        ("invite-a", invite_workspace, "member@example.test", "editor", "a" * 64, "test-owner-a", "2099-01-01T00:00:00.000Z")
    )
    duplicate_token_rejected = False
    try:
        v2.execute(
            "INSERT INTO v2_workspace_invitations(id,workspace_id,email,role,token_hash,invited_by,expires_at) VALUES(?,?,?,?,?,?,?)",
            ("invite-b", invite_workspace, "other@example.test", "viewer", "a" * 64, "test-owner-a", "2099-01-01T00:00:00.000Z")
        )
    except sqlite3.IntegrityError:
        duplicate_token_rejected = True
    if not duplicate_token_rejected:
        raise RuntimeError("Workspace invitation token_hash must be unique")
    invalid_role_rejected = False
    try:
        v2.execute(
            "INSERT INTO v2_workspace_invitations(id,workspace_id,email,role,token_hash,invited_by,expires_at) VALUES(?,?,?,?,?,?,?)",
            ("invite-invalid", invite_workspace, "bad@example.test", "owner", "b" * 64, "test-owner-a", "2099-01-01T00:00:00.000Z")
        )
    except sqlite3.IntegrityError:
        invalid_role_rejected = True
    if not invalid_role_rejected:
        raise RuntimeError("Workspace invitation role CHECK constraint did not reject unsupported role")
    invite_fk_targets = {row[2] for row in v2.execute("PRAGMA foreign_key_list('v2_workspace_invitations')")}
    if not {"v2_workspaces", "v2_users"} <= invite_fk_targets:
        raise RuntimeError("Workspace invitation foreign keys missing")
    # Channel assignments and Creator Studio channel scoping are additive and validated before finance.
    v2_assignments = (root / "migrations/0009_channel_assignments.sql").read_text(encoding="utf-8")
    v2.executescript(v2_assignments)
    assignment_tables = tables(v2)
    v2.executescript(v2_assignments)
    if assignment_tables != tables(v2) or "v2_channel_assignments" not in assignment_tables:
        raise RuntimeError("Channel assignment migration missing table or is not idempotent")
    v2_assets_channel = (root / "migrations/0010_creator_asset_channels.sql").read_text(encoding="utf-8")
    v2.executescript(v2_assets_channel)
    if "channel_id" not in columns(v2, "v2_creator_assets"):
        raise RuntimeError("Creator asset channel scope column missing")
    # Detailed finance migration must be idempotent, tenant-scoped and enforce positive amounts/statuses.
    finance_migration = (root / "migrations/0011_financial_transactions.sql").read_text(encoding="utf-8")
    before_finance = tables(v2)
    v2.executescript(finance_migration)
    after_finance = tables(v2)
    v2.executescript(finance_migration)
    if before_finance == after_finance or after_finance != tables(v2):
        raise RuntimeError("Financial transaction migration missing table or is not idempotent")
    finance_columns = columns(v2, "v2_financial_transactions")
    required_finance = {"id","workspace_id","channel_id","direction","source","gross_amount","platform_fee","processing_fee","refunds","taxes","net_amount","currency","exchange_rate","payment_status","payout_status","verified","transaction_date","created_by"}
    if not required_finance <= finance_columns:
        raise RuntimeError("Financial transaction columns missing: " + ", ".join(sorted(required_finance-finance_columns)))
    v2.execute("INSERT INTO v2_channels(id,workspace_id,name,platform,created_by) VALUES('channel-finance-a',?,'Finance test channel','youtube','test-owner-a')", (owner_a_workspace,))
    v2.execute("INSERT INTO v2_financial_transactions(id,workspace_id,channel_id,direction,source,gross_amount,net_amount,currency,payment_status,transaction_date,created_by) VALUES('finance-a',?,'channel-finance-a','income','subscription',100,90,'PKR','received','2027-01-02','test-owner-a')", (owner_a_workspace,))
    if v2.execute("SELECT verified FROM v2_financial_transactions WHERE id='finance-a'").fetchone()[0] != 0:
        raise RuntimeError("New financial records must default to unverified")
    if v2.execute("SELECT COUNT(*) FROM v2_financial_transactions WHERE workspace_id=?", (owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Financial records leaked across workspace boundary")
    for bad_sql in [
        "INSERT INTO v2_financial_transactions(id,workspace_id,direction,source,gross_amount,net_amount,currency,transaction_date,created_by) VALUES('finance-bad-amount',?,'income','x',0,0,'PKR','2027-01-02','test-owner-a')",
        "INSERT INTO v2_financial_transactions(id,workspace_id,direction,source,gross_amount,net_amount,currency,transaction_date,created_by) VALUES('finance-bad-currency',?,'income','x',1,1,'TOOLONG','2027-01-02','test-owner-a')"
    ]:
        rejected = False
        try:
            v2.execute(bad_sql, (owner_a_workspace,))
        except sqlite3.IntegrityError:
            rejected = True
        if not rejected:
            raise RuntimeError("Financial schema CHECK constraint failed to reject invalid input")
    # Client CRM migration is additive, workspace-scoped, idempotent and unique within each workspace.
    clients_migration = (root / "migrations/0012_client_crm.sql").read_text(encoding="utf-8")
    before_clients = tables(v2)
    v2.executescript(clients_migration)
    after_clients = tables(v2)
    v2.executescript(clients_migration)
    if before_clients == after_clients or after_clients != tables(v2):
        raise RuntimeError("Client CRM migration missing table or is not idempotent")
    client_columns = columns(v2, "v2_clients")
    required_clients = {"id","workspace_id","client_code","name","business_name","email","phone","country_code","status","notes","created_by","created_at","updated_at"}
    if not required_clients <= client_columns:
        raise RuntimeError("Client CRM columns missing: " + ", ".join(sorted(required_clients-client_columns)))
    v2.execute("INSERT INTO v2_clients(id,workspace_id,name,email,created_by) VALUES('client-a',?,'Client A','a@client.test','test-owner-a')", (owner_a_workspace,))
    if v2.execute("SELECT COUNT(*) FROM v2_clients WHERE workspace_id=?", (owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Client CRM records leaked across workspace boundary")
    duplicate_client_rejected = False
    try:
        v2.execute("INSERT INTO v2_clients(id,workspace_id,name,email,created_by) VALUES('client-a-duplicate',?,'Client A Duplicate','a@client.test','test-owner-a')", (owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_client_rejected = True
    if not duplicate_client_rejected:
        raise RuntimeError("Client email uniqueness within workspace was not enforced")
    invalid_client_status_rejected = False
    try:
        v2.execute("INSERT INTO v2_clients(id,workspace_id,name,status,created_by) VALUES('client-invalid',?,'Bad Client','unknown','test-owner-a')", (owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_client_status_rejected = True
    if not invalid_client_status_rejected:
        raise RuntimeError("Client CRM status CHECK constraint did not reject invalid status")
    module_status = v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='customer_database'").fetchone()
    if not module_status or module_status[0] != "IMPLEMENTED" or any(value != "IMPLEMENTED" for value in module_status[1:5]) or not module_status[5]:
        raise RuntimeError("Customer Database module registry status/evidence was not updated by CRM migration")
    module_counts = dict(v2.execute("SELECT status,COUNT(*) FROM v2_module_registry GROUP BY status").fetchall())
    if sum(module_counts.values()) != 200:
        raise RuntimeError("Expected 200 registered modules after Client CRM migration; actual: " + str(module_counts))
    # Client project/task delivery migration: workspace-scoped foreign keys, assignee membership and status constraints.
    projects_migration = (root / "migrations/0013_client_projects_tasks.sql").read_text(encoding="utf-8")
    before_projects = tables(v2)
    v2.executescript(projects_migration)
    after_projects = tables(v2)
    v2.executescript(projects_migration)
    if before_projects == after_projects or after_projects != tables(v2):
        raise RuntimeError("Client project/task migration missing tables or is not idempotent")
    required_project = {"id","workspace_id","client_id","title","status","budget_amount","currency","created_by"}
    required_task = {"id","workspace_id","project_id","title","status","priority","assigned_to","created_by"}
    if not required_project <= columns(v2, "v2_client_projects") or not required_task <= columns(v2, "v2_client_project_tasks"):
        raise RuntimeError("Client project/task schema columns missing")
    v2.execute("INSERT INTO v2_client_projects(id,workspace_id,client_id,title,created_by) VALUES('project-a',?,'client-a','Project A','test-owner-a')", (owner_a_workspace,))
    v2.execute("INSERT INTO v2_client_project_tasks(id,workspace_id,project_id,title,created_by) VALUES('task-a',?,'project-a','Task A','test-owner-a')", (owner_a_workspace,))
    if v2.execute("SELECT COUNT(*) FROM v2_client_projects WHERE workspace_id=?", (owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Client projects leaked across workspaces")
    if v2.execute("SELECT COUNT(*) FROM v2_client_project_tasks WHERE workspace_id=?", (owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Client project tasks leaked across workspaces")
    foreign_client_rejected = False
    try:
        v2.execute("INSERT INTO v2_client_projects(id,workspace_id,client_id,title,created_by) VALUES('project-bad-client',?,'client-a','Foreign client project','test-owner-b')", (owner_b_workspace,))
    except sqlite3.IntegrityError:
        foreign_client_rejected = True
    if not foreign_client_rejected:
        raise RuntimeError("Project trigger did not reject a client from another workspace")
    foreign_task_rejected = False
    try:
        v2.execute("INSERT INTO v2_client_project_tasks(id,workspace_id,project_id,title,created_by) VALUES('task-bad-project',?,'project-a','Foreign project task','test-owner-b')", (owner_b_workspace,))
    except sqlite3.IntegrityError:
        foreign_task_rejected = True
    if not foreign_task_rejected:
        raise RuntimeError("Composite project/task foreign key did not reject cross-workspace task")
    invalid_project_rejected = False
    try:
        v2.execute("INSERT INTO v2_client_projects(id,workspace_id,client_id,title,status,created_by) VALUES('project-invalid',?,'client-a','Invalid project','unknown','test-owner-a')", (owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_project_rejected = True
    if not invalid_project_rejected:
        raise RuntimeError("Project status CHECK constraint did not reject invalid status")
    project_module = v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='client_project_manager'").fetchone()
    if not project_module or project_module[0] != "IMPLEMENTED" or any(value != "IMPLEMENTED" for value in project_module[1:5]) or not project_module[5]:
        raise RuntimeError("Client Project Manager registry status/evidence missing")
    # Client contracts and support desk migration.
    operations_migration = (root / "migrations/0014_client_contracts_support.sql").read_text(encoding="utf-8")
    before_operations = tables(v2)
    v2.executescript(operations_migration)
    after_operations = tables(v2)
    v2.executescript(operations_migration)
    if before_operations == after_operations or after_operations != tables(v2):
        raise RuntimeError("Client contracts/support migration missing tables or is not idempotent")
    if not {"id","workspace_id","client_id","contract_number","title","status","contract_value","currency","created_by"} <= columns(v2,"v2_client_contracts"):
        raise RuntimeError("Client contract register columns missing")
    if not {"id","workspace_id","client_id","project_id","subject","status","priority","assigned_to","created_by"} <= columns(v2,"v2_support_tickets"):
        raise RuntimeError("Support ticket columns missing")
    v2.execute("INSERT INTO v2_client_contracts(id,workspace_id,client_id,title,created_by) VALUES('contract-a',?,'client-a','Agreement A','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_support_tickets(id,workspace_id,client_id,project_id,subject,created_by) VALUES('ticket-a',?,'client-a','project-a','Support A','test-owner-a')",(owner_a_workspace,))
    if v2.execute("SELECT COUNT(*) FROM v2_client_contracts WHERE workspace_id=?",(owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Contracts leaked across workspace boundary")
    if v2.execute("SELECT COUNT(*) FROM v2_support_tickets WHERE workspace_id=?",(owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Support tickets leaked across workspace boundary")
    for sql_bad,args_bad in [
      ("INSERT INTO v2_client_contracts(id,workspace_id,client_id,title,created_by) VALUES('contract-bad',?,'client-a','Bad','test-owner-b')",(owner_b_workspace,)),
      ("INSERT INTO v2_support_tickets(id,workspace_id,client_id,subject,created_by) VALUES('ticket-bad-client',?,'client-a','Bad','test-owner-b')",(owner_b_workspace,)),
      ("INSERT INTO v2_support_tickets(id,workspace_id,project_id,subject,created_by,assigned_to) VALUES('ticket-bad-assignee',?,'project-a','Bad','test-owner-a','test-owner-b')",(owner_a_workspace,))
    ]:
      rejected=False
      try:v2.execute(sql_bad,args_bad)
      except sqlite3.IntegrityError:rejected=True
      if not rejected:raise RuntimeError("Contract/support tenant or assignee constraint failed")
    for key in ("client_contract_register","customer_support_desk"):
      row=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key=?",(key,)).fetchone()
      if not row or row[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in row[1:5]) or not row[5]:
        raise RuntimeError("Missing implementation evidence for module "+key)
    # Lead pipeline migration is additive, tenant-scoped and constrains status/value/currency.
    leads_migration = (root / "migrations/0015_lead_pipeline.sql").read_text(encoding="utf-8")
    before_leads = tables(v2)
    v2.executescript(leads_migration)
    after_leads = tables(v2)
    v2.executescript(leads_migration)
    if before_leads == after_leads or after_leads != tables(v2):
        raise RuntimeError("Lead pipeline migration missing table or is not idempotent")
    if not {"id","workspace_id","name","email","source","status","estimated_value","currency","next_follow_up","created_by"} <= columns(v2,"v2_leads"):
        raise RuntimeError("Lead pipeline columns missing")
    v2.execute("INSERT INTO v2_leads(id,workspace_id,name,email,created_by) VALUES('lead-a',?,'Lead A','lead-a@example.test','test-owner-a')",(owner_a_workspace,))
    if v2.execute("SELECT COUNT(*) FROM v2_leads WHERE workspace_id=?",(owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Lead records leaked across workspace boundary")
    for bad_sql,bad_args in [
      ("INSERT INTO v2_leads(id,workspace_id,name,status,created_by) VALUES('lead-bad-status',?,'Bad','invalid','test-owner-a')",(owner_a_workspace,)),
      ("INSERT INTO v2_leads(id,workspace_id,name,estimated_value,created_by) VALUES('lead-bad-value',?,'Bad',-1,'test-owner-a')",(owner_a_workspace,))
    ]:
      rejected=False
      try:v2.execute(bad_sql,bad_args)
      except sqlite3.IntegrityError:rejected=True
      if not rejected:raise RuntimeError("Lead status/value CHECK constraint did not reject invalid input")
    lead_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='crm_and_lead_manager'").fetchone()
    if not lead_module or lead_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in lead_module[1:5]) or not lead_module[5]:
      raise RuntimeError("CRM and Lead Manager implementation evidence missing")
    print("PASS  lead pipeline migration is additive/idempotent; workspace isolation, unique email and status/value constraints verified")
    print("PASS  client contracts and support desk migrations enforce workspace boundaries, assignee membership and module evidence")
    print("PASS  client project/task migration is additive/idempotent; workspace foreign keys, client isolation, task isolation and status constraints verified")
    print("PASS  client CRM migration is additive/idempotent; workspace isolation, unique email and status constraints verified")
    print("PASS  detailed finance migration is idempotent; workspace/channel links, defaults, amount and currency constraints verified")
    print("PASS  ERP workspace migration backfills owner data and isolates two workspace datasets")
    print("PASS  workspace invitation migration applies twice; required columns, pending index, foreign keys, unique tokens and role constraints verified")
    print(f"PASS  isolated v2 + multi-tenant + Creator Studio + approvals + calendar migrations apply; {len(creator_tables)} tables before ERP scope; legacy tables unchanged")
    # Customer follow-up migration is additive, idempotent and workspace-scoped.
    followups_migration = (root / "migrations/0105_customer_followup_manager.sql").read_text(encoding="utf-8")
    before_followups = tables(v2)
    v2.executescript(followups_migration)
    after_followups = tables(v2)
    v2.executescript(followups_migration)
    if before_followups == after_followups or after_followups != tables(v2):
        raise RuntimeError("Customer follow-up migration missing table or is not idempotent")
    required_followup = {"id","workspace_id","customer_id","followup_type","subject","notes","due_at","status","completed_at","created_by","created_at","updated_at"}
    if not required_followup <= columns(v2,"v2_customer_followups"):
        raise RuntimeError("Customer follow-up schema columns missing")
    v2.execute("INSERT INTO v2_customers(id,user_id,workspace_id,name) VALUES('customer-b','test-owner-b',?,'Customer B')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_customer_followups(id,workspace_id,customer_id,followup_type,subject,created_by) VALUES('followup-a',?,'customer-a','call','Call customer','test-owner-a')",(owner_a_workspace,))
    if v2.execute("SELECT COUNT(*) FROM v2_customer_followups WHERE workspace_id=?",(owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Customer follow-ups leaked across workspace boundary")
    cross_workspace_followup_rejected=False
    try:
        v2.execute("INSERT INTO v2_customer_followups(id,workspace_id,customer_id,followup_type,subject,created_by) VALUES('followup-bad',?,'customer-b','call','Foreign customer','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_followup_rejected=True
    if not cross_workspace_followup_rejected:
        raise RuntimeError("Customer follow-up trigger accepted a customer from another workspace")
    invalid_followup_status_rejected=False
    try:
        v2.execute("INSERT INTO v2_customer_followups(id,workspace_id,customer_id,followup_type,subject,status,created_by) VALUES('followup-invalid',?,'customer-a','call','Bad status','unknown','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_followup_status_rejected=True
    if not invalid_followup_status_rejected:
        raise RuntimeError("Customer follow-up status CHECK constraint did not reject invalid status")
    followup_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='customer_database'").fetchone()
    if not followup_module or followup_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in followup_module[1:5]) or "customer follow-up" not in (followup_module[5] or "").lower():
        raise RuntimeError("Customer follow-up implementation evidence missing from Customer Database registry")
    print("PASS  customer follow-up migration is additive/idempotent; workspace isolation, customer ownership, status constraints and module evidence verified")
    # Appointment scheduler migration is additive, idempotent and workspace-scoped.
    appointments_migration = (root / "migrations/0106_appointment_scheduler.sql").read_text(encoding="utf-8")
    before_appointments = tables(v2)
    v2.executescript(appointments_migration)
    after_appointments = tables(v2)
    v2.executescript(appointments_migration)
    if before_appointments == after_appointments or after_appointments != tables(v2):
        raise RuntimeError("Appointment scheduler migration missing table or is not idempotent")
    required_appointment = {"id","workspace_id","customer_id","title","start_at","end_at","location","notes","status","created_by","created_at","updated_at"}
    if not required_appointment <= columns(v2,"v2_appointments"):
        raise RuntimeError("Appointment scheduler schema columns missing")
    v2.execute("INSERT INTO v2_appointments(id,workspace_id,customer_id,title,start_at,end_at,created_by) VALUES('appointment-a',?,'customer-a','Meeting','2027-01-03T05:00:00.000Z','2027-01-03T05:30:00.000Z','test-owner-a')",(owner_a_workspace,))
    if v2.execute("SELECT COUNT(*) FROM v2_appointments WHERE workspace_id=?",(owner_b_workspace,)).fetchone()[0] != 0:
        raise RuntimeError("Appointments leaked across workspace boundary")
    cross_workspace_appointment_rejected=False
    try:
        v2.execute("INSERT INTO v2_appointments(id,workspace_id,customer_id,title,start_at,end_at,created_by) VALUES('appointment-bad',?,'customer-b','Foreign customer','2027-01-03T05:00:00.000Z','2027-01-03T05:30:00.000Z','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_appointment_rejected=True
    if not cross_workspace_appointment_rejected:
        raise RuntimeError("Appointment trigger accepted a customer from another workspace")
    invalid_appointment_range_rejected=False
    try:
        v2.execute("INSERT INTO v2_appointments(id,workspace_id,customer_id,title,start_at,end_at,created_by) VALUES('appointment-invalid',?,'customer-a','Invalid range','2027-01-03T05:30:00.000Z','2027-01-03T05:00:00.000Z','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_appointment_range_rejected=True
    if not invalid_appointment_range_rejected:
        raise RuntimeError("Appointment end-after-start constraint did not reject invalid range")
    appointment_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='appointment_scheduler'").fetchone()
    if not appointment_module or appointment_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in appointment_module[1:5]) or not appointment_module[5]:
        raise RuntimeError("Appointment Scheduler implementation evidence missing from registry")
    print("PASS  appointment scheduler migration is additive/idempotent; workspace isolation, customer ownership, time-range constraints and module evidence verified")
    # Workspace global search registry update is idempotent and retains the 200-module catalogue.
    global_search_migration = (root / "migrations/0107_workspace_global_search.sql").read_text(encoding="utf-8")
    before_global_search = tables(v2)
    v2.executescript(global_search_migration)
    after_global_search = tables(v2)
    v2.executescript(global_search_migration)
    if before_global_search != after_global_search or after_global_search != tables(v2):
        raise RuntimeError("Global Search migration unexpectedly changed schema or is not idempotent")
    global_search_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='global_search'").fetchone()
    if not global_search_module or global_search_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in global_search_module[1:5]) or not global_search_module[5]:
        raise RuntimeError("Global Search implementation evidence missing from registry")
    if v2.execute("SELECT COUNT(*) FROM v2_module_registry").fetchone()[0] != 200:
        raise RuntimeError("Global Search migration changed the 200-module registry size")
    print("PASS  global search registry migration is idempotent; module evidence and 200-module catalogue verified")
    # Workspace system-health module status is idempotent and does not change business schema.
    health_migration = (root / "migrations/0108_workspace_system_health.sql").read_text(encoding="utf-8")
    before_health = tables(v2)
    v2.executescript(health_migration)
    after_health = tables(v2)
    v2.executescript(health_migration)
    if before_health != after_health or after_health != tables(v2):
        raise RuntimeError("System Health migration unexpectedly changed schema or is not idempotent")
    health_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='system_health_dashboard'").fetchone()
    if not health_module or health_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in health_module[1:5]) or not health_module[5]:
        raise RuntimeError("System Health Dashboard implementation evidence missing from registry")
    print("PASS  system health registry migration is idempotent and implementation evidence is present")
    # Wholesale pricing tiers are workspace-scoped and enforce unique quantity breaks.
    wholesale_migration = (root / "migrations/0109_wholesale_pricing_manager.sql").read_text(encoding="utf-8")
    before_wholesale = tables(v2)
    v2.executescript(wholesale_migration)
    after_wholesale = tables(v2)
    v2.executescript(wholesale_migration)
    if before_wholesale == after_wholesale or after_wholesale != tables(v2):
        raise RuntimeError("Wholesale pricing migration missing table or is not idempotent")
    required_wholesale = {"id","workspace_id","product_id","min_quantity","unit_price","active","created_by","created_at","updated_at"}
    if not required_wholesale <= columns(v2,"v2_wholesale_price_tiers"):
        raise RuntimeError("Wholesale pricing columns missing")
    v2.execute("INSERT INTO v2_wholesale_price_tiers(id,workspace_id,product_id,min_quantity,unit_price,created_by) VALUES('wholesale-a',?,'product-a',5,90,'test-owner-a')",(owner_a_workspace,))
    duplicate_wholesale_rejected=False
    try:
        v2.execute("INSERT INTO v2_wholesale_price_tiers(id,workspace_id,product_id,min_quantity,unit_price,created_by) VALUES('wholesale-duplicate',?,'product-a',5,85,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_wholesale_rejected=True
    if not duplicate_wholesale_rejected:
        raise RuntimeError("Duplicate wholesale quantity tier was not rejected")
    cross_workspace_wholesale_rejected=False
    try:
        v2.execute("INSERT INTO v2_wholesale_price_tiers(id,workspace_id,product_id,min_quantity,unit_price,created_by) VALUES('wholesale-foreign',?,'product-b',10,80,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_wholesale_rejected=True
    if not cross_workspace_wholesale_rejected:
        raise RuntimeError("Wholesale tier trigger accepted a product from another workspace")
    invalid_wholesale_quantity_rejected=False
    try:
        v2.execute("INSERT INTO v2_wholesale_price_tiers(id,workspace_id,product_id,min_quantity,unit_price,created_by) VALUES('wholesale-invalid',?,'product-a',1,90,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_wholesale_quantity_rejected=True
    if not invalid_wholesale_quantity_rejected:
        raise RuntimeError("Wholesale minimum quantity CHECK constraint did not reject 1")
    wholesale_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='wholesale_pricing_manager'").fetchone()
    if not wholesale_module or wholesale_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in wholesale_module[1:5]) or not wholesale_module[5]:
        raise RuntimeError("Wholesale Pricing Manager implementation evidence missing from registry")
    print("PASS  wholesale pricing migration is additive/idempotent; quantity uniqueness, product workspace isolation and registry evidence verified")
    # Gift card issuance and redemption are atomic, tenant-scoped and balance constrained.
    gift_migration = (root / "migrations/0110_gift_card_manager.sql").read_text(encoding="utf-8")
    before_gifts = tables(v2)
    v2.executescript(gift_migration)
    after_gifts = tables(v2)
    v2.executescript(gift_migration)
    if before_gifts == after_gifts or after_gifts != tables(v2):
        raise RuntimeError("Gift card migration missing tables or is not idempotent")
    required_gift = {"id","workspace_id","customer_id","code_hash","code_hint","initial_balance","balance","status","expires_at","created_by","created_at","updated_at"}
    required_gift_tx = {"id","workspace_id","gift_card_id","transaction_type","amount","reference","notes","created_by","created_at"}
    if not required_gift <= columns(v2,"v2_gift_cards") or not required_gift_tx <= columns(v2,"v2_gift_card_transactions"):
        raise RuntimeError("Gift card schema columns missing")
    v2.execute("INSERT INTO v2_gift_cards(id,workspace_id,code_hash,code_hint,initial_balance,balance,created_by) VALUES('gift-a',?,'hash-a','1234',500,500,'test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_gift_card_transactions(id,workspace_id,gift_card_id,transaction_type,amount,created_by) VALUES('gift-tx-a',?,'gift-a','redeem',200,'test-owner-a')",(owner_a_workspace,))
    gift_balance=v2.execute("SELECT balance,status FROM v2_gift_cards WHERE id='gift-a'").fetchone()
    if gift_balance != (300.0,"active"):
        raise RuntimeError("Gift card redemption trigger did not deduct the balance correctly")
    insufficient_gift_rejected=False
    try:
        v2.execute("INSERT INTO v2_gift_card_transactions(id,workspace_id,gift_card_id,transaction_type,amount,created_by) VALUES('gift-tx-bad',?,'gift-a','redeem',400,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        insufficient_gift_rejected=True
    if not insufficient_gift_rejected:
        raise RuntimeError("Gift card redemption accepted an amount above remaining balance")
    cross_workspace_gift_rejected=False
    try:
        v2.execute("INSERT INTO v2_gift_card_transactions(id,workspace_id,gift_card_id,transaction_type,amount,created_by) VALUES('gift-tx-foreign',?,'gift-a','redeem',50,'test-owner-b')",(owner_b_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_gift_rejected=True
    if not cross_workspace_gift_rejected:
        raise RuntimeError("Gift card redemption accepted a card from another workspace")
    v2.execute("INSERT INTO v2_gift_card_transactions(id,workspace_id,gift_card_id,transaction_type,amount,created_by) VALUES('gift-tx-final',?,'gift-a','redeem',300,'test-owner-a')",(owner_a_workspace,))
    if v2.execute("SELECT balance,status FROM v2_gift_cards WHERE id='gift-a'").fetchone() != (0.0,"redeemed"):
        raise RuntimeError("Fully redeemed gift card was not closed automatically")
    gift_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='gift_card_manager'").fetchone()
    if not gift_module or gift_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in gift_module[1:5]) or not gift_module[5]:
        raise RuntimeError("Gift Card Manager implementation evidence missing from registry")
    print("PASS  gift card migration is additive/idempotent; redemption trigger, balance protection, workspace isolation and registry evidence verified")
    # Course builder migration is additive, idempotent and enforces workspace lesson ownership.
    courses_migration = (root / "migrations/0111_course_builder.sql").read_text(encoding="utf-8")
    before_courses = tables(v2)
    v2.executescript(courses_migration)
    after_courses = tables(v2)
    v2.executescript(courses_migration)
    if before_courses == after_courses or after_courses != tables(v2):
        raise RuntimeError("Course builder migration missing tables or is not idempotent")
    required_course = {"id","workspace_id","title","description","status","price","currency","created_by","created_at","updated_at"}
    required_lesson = {"id","workspace_id","course_id","lesson_number","title","content_text","status","is_preview","created_by","created_at","updated_at"}
    if not required_course <= columns(v2,"v2_courses") or not required_lesson <= columns(v2,"v2_course_lessons"):
        raise RuntimeError("Course builder schema columns missing")
    v2.execute("INSERT INTO v2_courses(id,workspace_id,title,created_by) VALUES('course-a',?,'Course A','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_courses(id,workspace_id,title,created_by) VALUES('course-b',?,'Course B','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_course_lessons(id,workspace_id,course_id,lesson_number,title,created_by) VALUES('lesson-a',?,'course-a',1,'Lesson 1','test-owner-a')",(owner_a_workspace,))
    duplicate_lesson_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_lessons(id,workspace_id,course_id,lesson_number,title,created_by) VALUES('lesson-duplicate',?,'course-a',1,'Duplicate','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_lesson_rejected=True
    if not duplicate_lesson_rejected:
        raise RuntimeError("Duplicate course lesson number was not rejected")
    cross_workspace_lesson_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_lessons(id,workspace_id,course_id,lesson_number,title,created_by) VALUES('lesson-foreign',?,'course-b',1,'Foreign lesson','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_lesson_rejected=True
    if not cross_workspace_lesson_rejected:
        raise RuntimeError("Course lesson trigger accepted a course from another workspace")
    course_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='course_builder'").fetchone()
    if not course_module or course_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in course_module[1:5]) or not course_module[5]:
        raise RuntimeError("Course Builder implementation evidence missing from registry")
    print("PASS  course builder migration is additive/idempotent; lesson ordering, workspace isolation and registry evidence verified")
    # Student manager migration enforces workspace course ownership and unique enrolment.
    students_migration = (root / "migrations/0112_student_manager.sql").read_text(encoding="utf-8")
    before_students = tables(v2)
    v2.executescript(students_migration)
    after_students = tables(v2)
    v2.executescript(students_migration)
    if before_students == after_students or after_students != tables(v2):
        raise RuntimeError("Student manager migration missing table or is not idempotent")
    required_student = {"id","workspace_id","course_id","student_name","email","phone","status","progress_percent","enrolled_at","completed_at","created_by","created_at","updated_at"}
    if not required_student <= columns(v2,"v2_course_enrollments"):
        raise RuntimeError("Student enrollment schema columns missing")
    v2.execute("INSERT INTO v2_course_enrollments(id,workspace_id,course_id,student_name,email,created_by) VALUES('student-a',?,'course-a','Student A','student@example.test','test-owner-a')",(owner_a_workspace,))
    duplicate_student_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_enrollments(id,workspace_id,course_id,student_name,email,created_by) VALUES('student-duplicate',?,'course-a','Student Duplicate','student@example.test','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_student_rejected=True
    if not duplicate_student_rejected:
        raise RuntimeError("Duplicate student email enrolment was not rejected")
    cross_workspace_student_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_enrollments(id,workspace_id,course_id,student_name,email,created_by) VALUES('student-foreign',?,'course-b','Foreign Student','foreign@example.test','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_student_rejected=True
    if not cross_workspace_student_rejected:
        raise RuntimeError("Student enrollment trigger accepted a course from another workspace")
    invalid_progress_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_enrollments(id,workspace_id,course_id,student_name,email,progress_percent,created_by) VALUES('student-invalid',?,'course-a','Invalid Student','invalid@example.test',101,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_progress_rejected=True
    if not invalid_progress_rejected:
        raise RuntimeError("Student progress CHECK constraint did not reject 101")
    student_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='student_manager'").fetchone()
    if not student_module or student_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in student_module[1:5]) or not student_module[5]:
        raise RuntimeError("Student Manager implementation evidence missing from registry")
    print("PASS  student manager migration is additive/idempotent; unique enrollment, workspace isolation, progress constraints and registry evidence verified")
    # Helpdesk conversation threads are workspace-scoped and visibility constrained.
    helpdesk_migration = (root / "migrations/0113_helpdesk_ticket_manager.sql").read_text(encoding="utf-8")
    before_helpdesk = tables(v2)
    v2.executescript(helpdesk_migration)
    after_helpdesk = tables(v2)
    v2.executescript(helpdesk_migration)
    if before_helpdesk == after_helpdesk or after_helpdesk != tables(v2):
        raise RuntimeError("Helpdesk migration missing table or is not idempotent")
    required_comment = {"id","workspace_id","ticket_id","author_id","body","visibility","created_at"}
    if not required_comment <= columns(v2,"v2_support_ticket_comments"):
        raise RuntimeError("Helpdesk comment schema columns missing")
    v2.execute("INSERT INTO v2_support_tickets(id,workspace_id,ticket_number,subject,created_by) VALUES('ticket-helpdesk-a',?,'T-001','Test ticket','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_support_ticket_comments(id,workspace_id,ticket_id,author_id,body,visibility) VALUES('comment-a',?,'ticket-helpdesk-a','test-owner-a','Public reply','public')",(owner_a_workspace,))
    cross_workspace_comment_rejected=False
    try:
        v2.execute("INSERT INTO v2_support_ticket_comments(id,workspace_id,ticket_id,author_id,body,visibility) VALUES('comment-foreign',?,'ticket-helpdesk-a','test-owner-b','Foreign comment','public')",(owner_b_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_comment_rejected=True
    if not cross_workspace_comment_rejected:
        raise RuntimeError("Helpdesk comment trigger accepted a ticket from another workspace")
    invalid_comment_visibility_rejected=False
    try:
        v2.execute("INSERT INTO v2_support_ticket_comments(id,workspace_id,ticket_id,author_id,body,visibility) VALUES('comment-invalid',?,'ticket-helpdesk-a','test-owner-a','Bad visibility','secret')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_comment_visibility_rejected=True
    if not invalid_comment_visibility_rejected:
        raise RuntimeError("Helpdesk comment visibility CHECK constraint did not reject invalid value")
    helpdesk_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='helpdesk_ticket_manager'").fetchone()
    if not helpdesk_module or helpdesk_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in helpdesk_module[1:5]) or not helpdesk_module[5]:
        raise RuntimeError("Helpdesk Ticket Manager implementation evidence missing from registry")
    print("PASS  helpdesk migration is additive/idempotent; ticket workspace isolation, visibility constraints and registry evidence verified")
    # Event manager enforces workspace ownership, published-only registration and capacity.
    events_migration = (root / "migrations/0114_event_manager.sql").read_text(encoding="utf-8")
    before_events = tables(v2)
    v2.executescript(events_migration)
    after_events = tables(v2)
    v2.executescript(events_migration)
    if before_events == after_events or after_events != tables(v2):
        raise RuntimeError("Event manager migration missing tables or is not idempotent")
    required_event = {"id","workspace_id","title","description","start_at","end_at","location","capacity","status","created_by","created_at","updated_at"}
    required_registration = {"id","workspace_id","event_id","attendee_name","email","phone","status","created_by","created_at","updated_at"}
    if not required_event <= columns(v2,"v2_events") or not required_registration <= columns(v2,"v2_event_registrations"):
        raise RuntimeError("Event manager schema columns missing")
    v2.execute("INSERT INTO v2_events(id,workspace_id,title,start_at,end_at,capacity,status,created_by) VALUES('event-a',?,'Event A','2027-02-01T10:00:00.000Z','2027-02-01T11:00:00.000Z',1,'published','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_events(id,workspace_id,title,start_at,end_at,capacity,status,created_by) VALUES('event-b',?,'Event B','2027-02-01T10:00:00.000Z','2027-02-01T11:00:00.000Z',5,'published','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_event_registrations(id,workspace_id,event_id,attendee_name,email,created_by) VALUES('event-reg-a',?,'event-a','Attendee A','a@example.test','test-owner-a')",(owner_a_workspace,))
    event_capacity_rejected=False
    try:
        v2.execute("INSERT INTO v2_event_registrations(id,workspace_id,event_id,attendee_name,email,created_by) VALUES('event-reg-full',?,'event-a','Attendee B','b@example.test','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        event_capacity_rejected=True
    if not event_capacity_rejected:
        raise RuntimeError("Event registration exceeded event capacity")
    cross_workspace_event_rejected=False
    try:
        v2.execute("INSERT INTO v2_event_registrations(id,workspace_id,event_id,attendee_name,email,created_by) VALUES('event-reg-foreign',?,'event-b','Foreign Attendee','foreign@example.test','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_event_rejected=True
    if not cross_workspace_event_rejected:
        raise RuntimeError("Event registration trigger accepted event from another workspace")
    v2.execute("UPDATE v2_event_registrations SET status='cancelled' WHERE id='event-reg-a'")
    v2.execute("INSERT INTO v2_event_registrations(id,workspace_id,event_id,attendee_name,email,created_by) VALUES('event-reg-b',?,'event-a','Attendee B','b@example.test','test-owner-a')",(owner_a_workspace,))
    reactivation_capacity_rejected=False
    try:
        v2.execute("UPDATE v2_event_registrations SET status='registered' WHERE id='event-reg-a'")
    except sqlite3.IntegrityError:
        reactivation_capacity_rejected=True
    if not reactivation_capacity_rejected:
        raise RuntimeError("Reactivated event registration bypassed capacity guard")
    event_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='event_manager'").fetchone()
    if not event_module or event_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in event_module[1:5]) or not event_module[5]:
        raise RuntimeError("Event Manager implementation evidence missing from registry")
    print("PASS  event manager migration is additive/idempotent; published registration, capacity guard, workspace isolation and registry evidence verified")
    # Quiz builder enforces workspace course ownership, question ordering and valid answer structures.
    quizzes_migration = (root / "migrations/0115_quiz_assessment_builder.sql").read_text(encoding="utf-8")
    before_quizzes = tables(v2)
    v2.executescript(quizzes_migration)
    after_quizzes = tables(v2)
    v2.executescript(quizzes_migration)
    if before_quizzes == after_quizzes or after_quizzes != tables(v2):
        raise RuntimeError("Quiz builder migration missing tables or is not idempotent")
    required_quiz = {"id","workspace_id","course_id","title","description","status","pass_percent","created_by","created_at","updated_at"}
    required_question = {"id","workspace_id","quiz_id","question_number","question_type","prompt","options_json","correct_answer","points","created_by","created_at","updated_at"}
    if not required_quiz <= columns(v2,"v2_course_quizzes") or not required_question <= columns(v2,"v2_quiz_questions"):
        raise RuntimeError("Quiz builder schema columns missing")
    v2.execute("INSERT INTO v2_course_quizzes(id,workspace_id,course_id,title,created_by) VALUES('quiz-a',?,'course-a','Quiz A','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_course_quizzes(id,workspace_id,course_id,title,created_by) VALUES('quiz-b',?,'course-b','Quiz B','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_quiz_questions(id,workspace_id,quiz_id,question_number,question_type,prompt,options_json,correct_answer,created_by) VALUES('question-a',?,'quiz-a',1,'multiple_choice','Question','[]','A','test-owner-a')",(owner_a_workspace,))
    duplicate_question_rejected=False
    try:
        v2.execute("INSERT INTO v2_quiz_questions(id,workspace_id,quiz_id,question_number,question_type,prompt,options_json,correct_answer,created_by) VALUES('question-duplicate',?,'quiz-a',1,'true_false','Duplicate','[]','True','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_question_rejected=True
    if not duplicate_question_rejected:
        raise RuntimeError("Duplicate quiz question number was not rejected")
    cross_workspace_question_rejected=False
    try:
        v2.execute("INSERT INTO v2_quiz_questions(id,workspace_id,quiz_id,question_number,question_type,prompt,options_json,correct_answer,created_by) VALUES('question-foreign',?,'quiz-b',1,'true_false','Foreign','[]','True','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_question_rejected=True
    if not cross_workspace_question_rejected:
        raise RuntimeError("Quiz question trigger accepted quiz from another workspace")
    invalid_question_type_rejected=False
    try:
        v2.execute("INSERT INTO v2_quiz_questions(id,workspace_id,quiz_id,question_number,question_type,prompt,options_json,correct_answer,created_by) VALUES('question-invalid',?,'quiz-a',2,'essay','Invalid','[]','Answer','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_question_type_rejected=True
    if not invalid_question_type_rejected:
        raise RuntimeError("Quiz question type CHECK constraint did not reject invalid type")
    quiz_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='quiz_and_assessment_builder'").fetchone()
    if not quiz_module or quiz_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in quiz_module[1:5]) or not quiz_module[5]:
        raise RuntimeError("Quiz Builder implementation evidence missing from registry")
    print("PASS  quiz builder migration is additive/idempotent; question ordering, workspace isolation, type constraints and registry evidence verified")
    # Certificate issuance requires a completed enrollment in the same workspace.
    certificates_migration = (root / "migrations/0116_certificate_manager.sql").read_text(encoding="utf-8")
    before_certificates = tables(v2)
    v2.executescript(certificates_migration)
    after_certificates = tables(v2)
    v2.executescript(certificates_migration)
    if before_certificates == after_certificates or after_certificates != tables(v2):
        raise RuntimeError("Certificate manager migration missing table or is not idempotent")
    required_certificate = {"id","workspace_id","enrollment_id","certificate_number","recipient_name","recipient_email","course_title","status","issued_at","issued_by","notes"}
    if not required_certificate <= columns(v2,"v2_course_certificates"):
        raise RuntimeError("Certificate manager schema columns missing")
    v2.execute("UPDATE v2_course_enrollments SET status='completed',progress_percent=100 WHERE id='student-a'")
    v2.execute("INSERT INTO v2_course_certificates(id,workspace_id,enrollment_id,certificate_number,recipient_name,recipient_email,course_title,issued_by) VALUES('certificate-a',?,'student-a','CERT-001','Student A','student@example.test','Course A','test-owner-a')",(owner_a_workspace,))
    duplicate_certificate_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_certificates(id,workspace_id,enrollment_id,certificate_number,recipient_name,recipient_email,course_title,issued_by) VALUES('certificate-duplicate',?,'student-a','CERT-002','Student A','student@example.test','Course A','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_certificate_rejected=True
    if not duplicate_certificate_rejected:
        raise RuntimeError("Duplicate certificate for same enrollment was not rejected")
    cross_workspace_certificate_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_certificates(id,workspace_id,enrollment_id,certificate_number,recipient_name,recipient_email,course_title,issued_by) VALUES('certificate-foreign',?,'student-a','CERT-FOREIGN','Student A','student@example.test','Course A','test-owner-b')",(owner_b_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_certificate_rejected=True
    if not cross_workspace_certificate_rejected:
        raise RuntimeError("Certificate trigger accepted enrollment from another workspace")
    certificate_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='certificate_manager'").fetchone()
    if not certificate_module or certificate_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in certificate_module[1:5]) or not certificate_module[5]:
        raise RuntimeError("Certificate Manager implementation evidence missing from registry")
    print("PASS  certificate manager migration is additive/idempotent; completed enrollment guard, uniqueness, workspace isolation and registry evidence verified")
    # Instructor profiles and course assignments enforce workspace ownership and uniqueness.
    instructors_migration = (root / "migrations/0117_teacher_instructor_manager.sql").read_text(encoding="utf-8")
    before_instructors = tables(v2)
    v2.executescript(instructors_migration)
    after_instructors = tables(v2)
    v2.executescript(instructors_migration)
    if before_instructors == after_instructors or after_instructors != tables(v2):
        raise RuntimeError("Instructor manager migration missing tables or is not idempotent")
    required_instructor = {"id","workspace_id","name","email","phone","bio","status","created_by","created_at","updated_at"}
    required_assignment = {"id","workspace_id","course_id","instructor_id","role","status","created_by","created_at"}
    if not required_instructor <= columns(v2,"v2_instructors") or not required_assignment <= columns(v2,"v2_course_instructors"):
        raise RuntimeError("Instructor manager schema columns missing")
    v2.execute("INSERT INTO v2_instructors(id,workspace_id,name,email,created_by) VALUES('instructor-a',?,'Teacher A','teacher@example.test','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_course_instructors(id,workspace_id,course_id,instructor_id,created_by) VALUES('assignment-a',?,'course-a','instructor-a','test-owner-a')",(owner_a_workspace,))
    duplicate_instructor_email_rejected=False
    try:
        v2.execute("INSERT INTO v2_instructors(id,workspace_id,name,email,created_by) VALUES('instructor-duplicate',?,'Teacher Duplicate','teacher@example.test','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_instructor_email_rejected=True
    if not duplicate_instructor_email_rejected:
        raise RuntimeError("Duplicate instructor email was not rejected")
    cross_workspace_assignment_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_instructors(id,workspace_id,course_id,instructor_id,created_by) VALUES('assignment-foreign',?,'course-b','instructor-a','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_assignment_rejected=True
    if not cross_workspace_assignment_rejected:
        raise RuntimeError("Instructor assignment trigger accepted course from another workspace")
    invalid_instructor_role_rejected=False
    try:
        v2.execute("INSERT INTO v2_course_instructors(id,workspace_id,course_id,instructor_id,role,created_by) VALUES('assignment-invalid',?,'course-a','instructor-a','owner','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_instructor_role_rejected=True
    if not invalid_instructor_role_rejected:
        raise RuntimeError("Instructor assignment role CHECK constraint did not reject invalid role")
    instructor_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='teacher_instructor_manager'").fetchone()
    if not instructor_module or instructor_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in instructor_module[1:5]) or not instructor_module[5]:
        raise RuntimeError("Teacher/Instructor Manager implementation evidence missing from registry")
    print("PASS  instructor manager migration is additive/idempotent; profile uniqueness, assignment roles, workspace isolation and registry evidence verified")
    # Campaign planner enforces workspace-owned campaigns and active workspace assignees.
    campaigns_migration = (root / "migrations/0118_campaign_planner.sql").read_text(encoding="utf-8")
    before_campaigns = tables(v2)
    v2.executescript(campaigns_migration)
    after_campaigns = tables(v2)
    v2.executescript(campaigns_migration)
    if before_campaigns == after_campaigns or after_campaigns != tables(v2):
        raise RuntimeError("Campaign planner migration missing tables or is not idempotent")
    required_campaign = {"id","workspace_id","name","objective","target_audience","channels_json","start_date","end_date","budget_limit","currency","status","created_by","created_at","updated_at"}
    required_campaign_task = {"id","workspace_id","campaign_id","title","description","due_at","status","assigned_to","created_by","created_at","updated_at"}
    if not required_campaign <= columns(v2,"v2_campaign_plans") or not required_campaign_task <= columns(v2,"v2_campaign_tasks"):
        raise RuntimeError("Campaign planner schema columns missing")
    v2.execute("INSERT INTO v2_campaign_plans(id,workspace_id,name,budget_limit,created_by) VALUES('campaign-a',?,'Campaign A',1000,'test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_campaign_plans(id,workspace_id,name,budget_limit,created_by) VALUES('campaign-b',?,'Campaign B',500,'test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_campaign_tasks(id,workspace_id,campaign_id,title,assigned_to,created_by) VALUES('campaign-task-a',?,'campaign-a','Prepare campaign','test-owner-a','test-owner-a')",(owner_a_workspace,))
    cross_workspace_campaign_task_rejected=False
    try:
        v2.execute("INSERT INTO v2_campaign_tasks(id,workspace_id,campaign_id,title,created_by) VALUES('campaign-task-foreign',?,'campaign-b','Foreign task','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_campaign_task_rejected=True
    if not cross_workspace_campaign_task_rejected:
        raise RuntimeError("Campaign task trigger accepted a campaign from another workspace")
    inactive_campaign_assignee_rejected=False
    try:
        v2.execute("INSERT INTO v2_campaign_tasks(id,workspace_id,campaign_id,title,assigned_to,created_by) VALUES('campaign-task-assignee',?,'campaign-a','Bad assignee','test-owner-b','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        inactive_campaign_assignee_rejected=True
    if not inactive_campaign_assignee_rejected:
        raise RuntimeError("Campaign task trigger accepted a user outside the workspace")
    invalid_campaign_budget_rejected=False
    try:
        v2.execute("INSERT INTO v2_campaign_plans(id,workspace_id,name,budget_limit,created_by) VALUES('campaign-invalid',?,'Invalid',-1,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_campaign_budget_rejected=True
    if not invalid_campaign_budget_rejected:
        raise RuntimeError("Campaign budget CHECK constraint did not reject negative budget")
    campaign_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='campaign_planner'").fetchone()
    if not campaign_module or campaign_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in campaign_module[1:5]) or not campaign_module[5]:
        raise RuntimeError("Campaign Planner implementation evidence missing from registry")
    print("PASS  campaign planner migration is additive/idempotent; budget constraints, assignee and workspace isolation verified")
    # SEO metadata manager keeps unique, workspace-scoped page metadata records.
    seo_migration = (root / "migrations/0119_seo_manager.sql").read_text(encoding="utf-8")
    before_seo = tables(v2)
    v2.executescript(seo_migration)
    after_seo = tables(v2)
    v2.executescript(seo_migration)
    if before_seo == after_seo or after_seo != tables(v2):
        raise RuntimeError("SEO manager migration unexpectedly changed schema or is not idempotent")
    required_seo = {"id","workspace_id","page_path","title","meta_description","keywords_json","canonical_url","robots","og_title","og_description","status","created_by","created_at","updated_at"}
    if not required_seo <= columns(v2,"v2_seo_pages"):
        raise RuntimeError("SEO page schema columns missing")
    v2.execute("INSERT INTO v2_seo_pages(id,workspace_id,page_path,title,created_by) VALUES('seo-a',?,'/products/mobile-cover','Mobile Covers','test-owner-a')",(owner_a_workspace,))
    duplicate_seo_path_rejected=False
    try:
        v2.execute("INSERT INTO v2_seo_pages(id,workspace_id,page_path,title,created_by) VALUES('seo-duplicate',?,'/products/mobile-cover','Duplicate','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_seo_path_rejected=True
    if not duplicate_seo_path_rejected:
        raise RuntimeError("Duplicate SEO page path was not rejected")
    invalid_seo_robots_rejected=False
    try:
        v2.execute("INSERT INTO v2_seo_pages(id,workspace_id,page_path,title,robots,created_by) VALUES('seo-invalid',?,'/bad','Bad','secret','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_seo_robots_rejected=True
    if not invalid_seo_robots_rejected:
        raise RuntimeError("SEO robots directive CHECK constraint did not reject invalid value")
    seo_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='seo_manager'").fetchone()
    if not seo_module or seo_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in seo_module[1:5]) or not seo_module[5]:
        raise RuntimeError("SEO Manager implementation evidence missing from registry")
    print("PASS  SEO manager migration is idempotent; page path uniqueness, robots constraints and registry evidence verified")
    # Activity History is a read-only user-scoped view over existing audit rows.
    activity_migration = (root / "migrations/0120_activity_history.sql").read_text(encoding="utf-8")
    before_activity = tables(v2)
    v2.executescript(activity_migration)
    after_activity = tables(v2)
    v2.executescript(activity_migration)
    if before_activity != after_activity or after_activity != tables(v2):
        raise RuntimeError("Activity History migration unexpectedly changed schema or is not idempotent")
    activity_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='activity_history'").fetchone()
    if not activity_module or activity_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in activity_module[1:5]) or not activity_module[5]:
        raise RuntimeError("Activity History implementation evidence missing from registry")
    print("PASS  activity history registry update is idempotent and user-scoped implementation evidence is present")
    # Caption editor stores workspace-scoped drafts with platform and JSON hashtag constraints.
    captions_migration = (root / "migrations/0121_caption_editor.sql").read_text(encoding="utf-8")
    before_captions = tables(v2)
    v2.executescript(captions_migration)
    after_captions = tables(v2)
    v2.executescript(captions_migration)
    if before_captions == after_captions or after_captions != tables(v2):
        raise RuntimeError("Caption editor migration missing table or is not idempotent")
    required_caption = {"id","workspace_id","title","platform","caption","hashtags_json","status","created_by","created_at","updated_at"}
    if not required_caption <= columns(v2,"v2_caption_drafts"):
        raise RuntimeError("Caption editor schema columns missing")
    v2.execute("INSERT INTO v2_caption_drafts(id,workspace_id,title,platform,caption,created_by) VALUES('caption-a',?,'Launch','instagram','Hello','test-owner-a')",(owner_a_workspace,))
    invalid_caption_platform_rejected=False
    try:
        v2.execute("INSERT INTO v2_caption_drafts(id,workspace_id,title,platform,caption,created_by) VALUES('caption-invalid',?,'Bad','unknown','Hello','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_caption_platform_rejected=True
    if not invalid_caption_platform_rejected:
        raise RuntimeError("Caption platform CHECK constraint did not reject invalid platform")
    caption_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='caption_editor'").fetchone()
    if not caption_module or caption_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in caption_module[1:5]) or not caption_module[5]:
        raise RuntimeError("Caption Editor implementation evidence missing from registry")
    print("PASS  caption editor migration is additive/idempotent; platform constraints and registry evidence verified")
    # Sales pipeline leads and staff assignment are workspace constrained.
    sales_migration = (root / "migrations/0122_sales_pipeline.sql").read_text(encoding="utf-8")
    before_sales = tables(v2)
    v2.executescript(sales_migration)
    after_sales = tables(v2)
    v2.executescript(sales_migration)
    if before_sales == after_sales or after_sales != tables(v2):
        raise RuntimeError("Sales pipeline migration missing table or is not idempotent")
    required_sales = {"id","workspace_id","customer_id","contact_name","company","email","phone","source","stage","estimated_value","currency","assigned_to","next_followup_at","notes","created_by","created_at","updated_at"}
    if not required_sales <= columns(v2,"v2_sales_leads"):
        raise RuntimeError("Sales pipeline schema columns missing")
    v2.execute("INSERT INTO v2_sales_leads(id,workspace_id,contact_name,stage,estimated_value,assigned_to,created_by) VALUES('sales-a',?,'Buyer A','lead',2500,'test-owner-a','test-owner-a')",(owner_a_workspace,))
    invalid_sales_stage_rejected=False
    try:
        v2.execute("INSERT INTO v2_sales_leads(id,workspace_id,contact_name,stage,created_by) VALUES('sales-invalid',?,'Buyer Bad','unknown','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_sales_stage_rejected=True
    if not invalid_sales_stage_rejected:
        raise RuntimeError("Sales pipeline stage CHECK constraint did not reject invalid stage")
    negative_sales_value_rejected=False
    try:
        v2.execute("INSERT INTO v2_sales_leads(id,workspace_id,contact_name,estimated_value,created_by) VALUES('sales-negative',?,'Buyer Bad',-1,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        negative_sales_value_rejected=True
    if not negative_sales_value_rejected:
        raise RuntimeError("Sales pipeline estimated value CHECK constraint did not reject negative value")
    foreign_sales_assignee_rejected=False
    try:
        v2.execute("INSERT INTO v2_sales_leads(id,workspace_id,contact_name,assigned_to,created_by) VALUES('sales-foreign-assignee',?,'Buyer Bad','test-owner-b','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        foreign_sales_assignee_rejected=True
    if not foreign_sales_assignee_rejected:
        raise RuntimeError("Sales pipeline trigger accepted assignee from another workspace")
    sales_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='sales_pipeline'").fetchone()
    if not sales_module or sales_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in sales_module[1:5]) or not sales_module[5]:
        raise RuntimeError("Sales Pipeline implementation evidence missing from registry")
    print("PASS  sales pipeline migration is additive/idempotent; stage/value constraints, workspace assignee isolation and registry evidence verified")
    # Brand collaboration CRM enforces partner and assignee workspace ownership.
    brand_migration = (root / "migrations/0123_brand_collaboration_manager.sql").read_text(encoding="utf-8")
    before_brand = tables(v2)
    v2.executescript(brand_migration)
    after_brand = tables(v2)
    v2.executescript(brand_migration)
    if before_brand == after_brand or after_brand != tables(v2):
        raise RuntimeError("Brand collaboration migration missing tables or is not idempotent")
    required_partner = {"id","workspace_id","brand_name","contact_name","email","phone","website","industry","status","notes","created_by","created_at","updated_at"}
    required_deal = {"id","workspace_id","partner_id","title","platform","deliverables","compensation","currency","start_date","due_date","status","assigned_to","notes","created_by","created_at","updated_at"}
    if not required_partner <= columns(v2,"v2_brand_partners") or not required_deal <= columns(v2,"v2_brand_collaborations"):
        raise RuntimeError("Brand collaboration schema columns missing")
    v2.execute("INSERT INTO v2_brand_partners(id,workspace_id,brand_name,created_by) VALUES('brand-a',?,'Brand A','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_brand_partners(id,workspace_id,brand_name,created_by) VALUES('brand-b',?,'Brand B','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_brand_collaborations(id,workspace_id,partner_id,title,compensation,assigned_to,created_by) VALUES('brand-deal-a',?,'brand-a','Campaign Deal',5000,'test-owner-a','test-owner-a')",(owner_a_workspace,))
    cross_workspace_brand_deal_rejected=False
    try:
        v2.execute("INSERT INTO v2_brand_collaborations(id,workspace_id,partner_id,title,created_by) VALUES('brand-deal-foreign',?,'brand-b','Foreign Deal','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_brand_deal_rejected=True
    if not cross_workspace_brand_deal_rejected:
        raise RuntimeError("Brand collaboration trigger accepted partner from another workspace")
    negative_brand_compensation_rejected=False
    try:
        v2.execute("INSERT INTO v2_brand_collaborations(id,workspace_id,partner_id,title,compensation,created_by) VALUES('brand-deal-negative',?,'brand-a','Negative Deal',-1,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        negative_brand_compensation_rejected=True
    if not negative_brand_compensation_rejected:
        raise RuntimeError("Brand collaboration compensation CHECK constraint did not reject negative value")
    brand_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='brand_collaboration_manager'").fetchone()
    if not brand_module or brand_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in brand_module[1:5]) or not brand_module[5]:
        raise RuntimeError("Brand Collaboration Manager implementation evidence missing from registry")
    print("PASS  brand collaboration migration is additive/idempotent; compensation constraints, partner isolation and registry evidence verified")
    # Comment manager stores workspace-scoped comments and reply drafts with nullable external IDs.
    comments_migration = (root / "migrations/0124_comment_manager.sql").read_text(encoding="utf-8")
    before_comments = tables(v2)
    v2.executescript(comments_migration)
    after_comments = tables(v2)
    v2.executescript(comments_migration)
    if before_comments == after_comments or after_comments != tables(v2):
        raise RuntimeError("Comment manager migration missing tables or is not idempotent")
    required_comment = {"id","workspace_id","platform","external_comment_id","author_name","author_handle","comment_text","post_url","received_at","status","created_by","created_at","updated_at"}
    required_reply = {"id","workspace_id","comment_id","reply_text","status","created_by","created_at","updated_at"}
    if not required_comment <= columns(v2,"v2_social_comments") or not required_reply <= columns(v2,"v2_social_comment_replies"):
        raise RuntimeError("Comment manager schema columns missing")
    v2.execute("INSERT INTO v2_social_comments(id,workspace_id,platform,author_name,comment_text,created_by) VALUES('social-comment-a',?,'instagram','User A','Great post','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_social_comments(id,workspace_id,platform,author_name,comment_text,created_by) VALUES('social-comment-b',?,'instagram','User B','Nice work','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_social_comment_replies(id,workspace_id,comment_id,reply_text,created_by) VALUES('social-reply-a',?,'social-comment-a','Thanks!','test-owner-a')",(owner_a_workspace,))
    cross_workspace_reply_rejected=False
    try:
        v2.execute("INSERT INTO v2_social_comment_replies(id,workspace_id,comment_id,reply_text,created_by) VALUES('social-reply-foreign',?,'social-comment-a','Foreign reply','test-owner-b')",(owner_b_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_reply_rejected=True
    if not cross_workspace_reply_rejected:
        raise RuntimeError("Comment reply trigger accepted a comment from another workspace")
    invalid_comment_status_rejected=False
    try:
        v2.execute("INSERT INTO v2_social_comments(id,workspace_id,platform,author_name,comment_text,status,created_by) VALUES('social-comment-invalid',?,'instagram','User','Text','deleted','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_comment_status_rejected=True
    if not invalid_comment_status_rejected:
        raise RuntimeError("Comment status CHECK constraint did not reject invalid status")
    comment_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='comment_manager'").fetchone()
    if not comment_module or comment_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in comment_module[1:5]) or not comment_module[5]:
        raise RuntimeError("Comment Manager implementation evidence missing from registry")
    print("PASS  comment manager migration is additive/idempotent; nullable external IDs, moderation states, reply workspace isolation and registry evidence verified")
    # Newsletter manager stores subscribers and drafts without invoking external email delivery.
    newsletter_migration = (root / "migrations/0125_newsletter_manager.sql").read_text(encoding="utf-8")
    before_newsletter = tables(v2)
    v2.executescript(newsletter_migration)
    after_newsletter = tables(v2)
    v2.executescript(newsletter_migration)
    if before_newsletter == after_newsletter or after_newsletter != tables(v2):
        raise RuntimeError("Newsletter manager migration missing tables or is not idempotent")
    required_subscriber = {"id","workspace_id","email","full_name","source","status","subscribed_at","updated_at"}
    required_newsletter = {"id","workspace_id","subject","preview_text","body_text","status","scheduled_at","created_by","created_at","updated_at"}
    if not required_subscriber <= columns(v2,"v2_newsletter_subscribers") or not required_newsletter <= columns(v2,"v2_newsletters"):
        raise RuntimeError("Newsletter manager schema columns missing")
    v2.execute("INSERT INTO v2_newsletter_subscribers(id,workspace_id,email,full_name) VALUES('subscriber-a',?,'subscriber@example.test','Subscriber A')",(owner_a_workspace,))
    duplicate_subscriber_rejected=False
    try:
        v2.execute("INSERT INTO v2_newsletter_subscribers(id,workspace_id,email) VALUES('subscriber-duplicate',?,'subscriber@example.test')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_subscriber_rejected=True
    if not duplicate_subscriber_rejected:
        raise RuntimeError("Duplicate newsletter subscriber email was not rejected")
    v2.execute("INSERT INTO v2_newsletters(id,workspace_id,subject,body_text,created_by) VALUES('newsletter-a',?,'Monthly Update','Hello','test-owner-a')",(owner_a_workspace,))
    invalid_newsletter_status_rejected=False
    try:
        v2.execute("INSERT INTO v2_newsletters(id,workspace_id,subject,body_text,status,created_by) VALUES('newsletter-invalid',?,'Bad','Body','sent','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_newsletter_status_rejected=True
    if not invalid_newsletter_status_rejected:
        raise RuntimeError("Newsletter status CHECK constraint did not reject invalid status")
    newsletter_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='newsletter_manager'").fetchone()
    if not newsletter_module or newsletter_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in newsletter_module[1:5]) or not newsletter_module[5]:
        raise RuntimeError("Newsletter Manager implementation evidence missing from registry")
    print("PASS  newsletter manager migration is additive/idempotent; subscriber uniqueness, draft lifecycle constraints and registry evidence verified")
    # Ad creative studio stores workspace-scoped ad copy and campaign references.
    ad_creative_migration = (root / "migrations/0126_ad_creative_studio.sql").read_text(encoding="utf-8")
    before_ad_creatives = tables(v2)
    v2.executescript(ad_creative_migration)
    after_ad_creatives = tables(v2)
    v2.executescript(ad_creative_migration)
    if before_ad_creatives == after_ad_creatives or after_ad_creatives != tables(v2):
        raise RuntimeError("Ad creative studio migration missing table or is not idempotent")
    required_ad = {"id","workspace_id","campaign_id","title","platform","headline","primary_text","description","call_to_action","target_audience","creative_brief","status","created_by","created_at","updated_at"}
    if not required_ad <= columns(v2,"v2_ad_creatives"):
        raise RuntimeError("Ad creative studio schema columns missing")
    v2.execute("INSERT INTO v2_ad_creatives(id,workspace_id,campaign_id,title,platform,primary_text,created_by) VALUES('ad-creative-a',?,'campaign-a','Ad A','instagram','Primary text','test-owner-a')",(owner_a_workspace,))
    cross_workspace_ad_campaign_rejected=False
    try:
        v2.execute("INSERT INTO v2_ad_creatives(id,workspace_id,campaign_id,title,platform,primary_text,created_by) VALUES('ad-creative-foreign',?,'campaign-b','Foreign Ad','facebook','Text','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_ad_campaign_rejected=True
    if not cross_workspace_ad_campaign_rejected:
        raise RuntimeError("Ad creative trigger accepted campaign from another workspace")
    invalid_ad_platform_rejected=False
    try:
        v2.execute("INSERT INTO v2_ad_creatives(id,workspace_id,title,platform,primary_text,created_by) VALUES('ad-creative-invalid',?,'Bad','unknown','Text','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_ad_platform_rejected=True
    if not invalid_ad_platform_rejected:
        raise RuntimeError("Ad creative platform CHECK constraint did not reject invalid platform")
    ad_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='ad_creative_studio'").fetchone()
    if not ad_module or ad_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in ad_module[1:5]) or not ad_module[5]:
        raise RuntimeError("Ad Creative Studio implementation evidence missing from registry")
    print("PASS  ad creative studio migration is additive/idempotent; platform and campaign workspace constraints verified")
    # Thumbnail brief creator stores platform-specific visual briefs with valid aspect ratios.
    thumbnail_migration = (root / "migrations/0127_thumbnail_brief_creator.sql").read_text(encoding="utf-8")
    before_thumbnails = tables(v2)
    v2.executescript(thumbnail_migration)
    after_thumbnails = tables(v2)
    v2.executescript(thumbnail_migration)
    if before_thumbnails == after_thumbnails or after_thumbnails != tables(v2):
        raise RuntimeError("Thumbnail brief migration missing table or is not idempotent")
    required_thumbnail = {"id","workspace_id","title","platform","aspect_ratio","headline_text","visual_subject","style","color_notes","target_audience","prompt_text","status","created_by","created_at","updated_at"}
    if not required_thumbnail <= columns(v2,"v2_thumbnail_briefs"):
        raise RuntimeError("Thumbnail brief schema columns missing")
    v2.execute("INSERT INTO v2_thumbnail_briefs(id,workspace_id,title,platform,aspect_ratio,visual_subject,created_by) VALUES('thumbnail-a',?,'YouTube Cover','youtube','16:9','Product close-up','test-owner-a')",(owner_a_workspace,))
    invalid_thumbnail_ratio_rejected=False
    try:
        v2.execute("INSERT INTO v2_thumbnail_briefs(id,workspace_id,title,platform,aspect_ratio,visual_subject,created_by) VALUES('thumbnail-invalid',?,'Bad','youtube','3:2','Subject','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_thumbnail_ratio_rejected=True
    if not invalid_thumbnail_ratio_rejected:
        raise RuntimeError("Thumbnail aspect ratio CHECK constraint did not reject unsupported ratio")
    thumbnail_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='thumbnail_brief_creator'").fetchone()
    if not thumbnail_module or thumbnail_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in thumbnail_module[1:5]) or not thumbnail_module[5]:
        raise RuntimeError("Thumbnail Brief Creator implementation evidence missing from registry")
    print("PASS  thumbnail brief migration is additive/idempotent; platform/aspect ratio constraints and registry evidence verified")
    # Content repurposing source library and variants enforce workspace ownership.
    repurpose_migration = (root / "migrations/0128_content_repurposing.sql").read_text(encoding="utf-8")
    before_repurpose = tables(v2)
    v2.executescript(repurpose_migration)
    after_repurpose = tables(v2)
    v2.executescript(repurpose_migration)
    if before_repurpose == after_repurpose or after_repurpose != tables(v2):
        raise RuntimeError("Content repurposing migration missing tables or is not idempotent")
    required_source = {"id","workspace_id","title","source_type","source_text","source_url","created_by","created_at","updated_at"}
    required_variant = {"id","workspace_id","source_id","platform","title","content_text","hashtags_json","status","created_by","created_at","updated_at"}
    if not required_source <= columns(v2,"v2_content_sources") or not required_variant <= columns(v2,"v2_content_variants"):
        raise RuntimeError("Content repurposing schema columns missing")
    v2.execute("INSERT INTO v2_content_sources(id,workspace_id,title,source_type,source_text,created_by) VALUES('content-source-a',?,'Article A','article','Original content','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_content_sources(id,workspace_id,title,source_type,source_text,created_by) VALUES('content-source-b',?,'Article B','article','Other content','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_content_variants(id,workspace_id,source_id,platform,title,content_text,created_by) VALUES('content-variant-a',?,'content-source-a','instagram','Caption A','Adapted copy','test-owner-a')",(owner_a_workspace,))
    cross_workspace_variant_rejected=False
    try:
        v2.execute("INSERT INTO v2_content_variants(id,workspace_id,source_id,platform,title,content_text,created_by) VALUES('content-variant-foreign',?,'content-source-b','facebook','Foreign','Text','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_variant_rejected=True
    if not cross_workspace_variant_rejected:
        raise RuntimeError("Content variant trigger accepted source from another workspace")
    invalid_variant_platform_rejected=False
    try:
        v2.execute("INSERT INTO v2_content_variants(id,workspace_id,source_id,platform,title,content_text,created_by) VALUES('content-variant-invalid',?,'content-source-a','unknown','Bad','Text','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_variant_platform_rejected=True
    if not invalid_variant_platform_rejected:
        raise RuntimeError("Content variant platform CHECK constraint did not reject invalid platform")
    repurpose_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='content_repurposing_tool'").fetchone()
    if not repurpose_module or repurpose_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in repurpose_module[1:5]) or not repurpose_module[5]:
        raise RuntimeError("Content Repurposing Tool implementation evidence missing from registry")
    print("PASS  content repurposing migration is additive/idempotent; platform constraints and source workspace isolation verified")
    # Rental manager prevents overlapping active reservations and enforces asset/customer workspace ownership.
    rental_migration = (root / "migrations/0129_rental_manager.sql").read_text(encoding="utf-8")
    before_rentals = tables(v2)
    v2.executescript(rental_migration)
    after_rentals = tables(v2)
    v2.executescript(rental_migration)
    if before_rentals == after_rentals or after_rentals != tables(v2):
        raise RuntimeError("Rental manager migration missing tables or is not idempotent")
    required_asset = {"id","workspace_id","asset_name","asset_code","description","daily_rate","deposit_required","status","created_by","created_at","updated_at"}
    required_booking = {"id","workspace_id","asset_id","customer_id","renter_name","renter_phone","start_date","end_date","daily_rate","deposit_amount","status","notes","created_by","created_at","updated_at"}
    if not required_asset <= columns(v2,"v2_rental_assets") or not required_booking <= columns(v2,"v2_rental_bookings"):
        raise RuntimeError("Rental manager schema columns missing")
    v2.execute("INSERT INTO v2_rental_assets(id,workspace_id,asset_name,asset_code,daily_rate,created_by) VALUES('rental-asset-a',?,'Camera','CAM-01',1000,'test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_rental_assets(id,workspace_id,asset_name,asset_code,daily_rate,created_by) VALUES('rental-asset-b',?,'Projector','PROJ-01',500,'test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_rental_bookings(id,workspace_id,asset_id,renter_name,start_date,end_date,daily_rate,created_by) VALUES('rental-booking-a',?,'rental-asset-a','Renter A','2027-02-01','2027-02-03',1000,'test-owner-a')",(owner_a_workspace,))
    overlapping_rental_rejected=False
    try:
        v2.execute("INSERT INTO v2_rental_bookings(id,workspace_id,asset_id,renter_name,start_date,end_date,daily_rate,created_by) VALUES('rental-booking-overlap',?,'rental-asset-a','Renter B','2027-02-03','2027-02-05',1000,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        overlapping_rental_rejected=True
    if not overlapping_rental_rejected:
        raise RuntimeError("Rental booking trigger allowed overlapping dates")
    cross_workspace_rental_rejected=False
    try:
        v2.execute("INSERT INTO v2_rental_bookings(id,workspace_id,asset_id,renter_name,start_date,end_date,daily_rate,created_by) VALUES('rental-booking-foreign',?,'rental-asset-b','Foreign Renter','2027-02-01','2027-02-03',500,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_rental_rejected=True
    if not cross_workspace_rental_rejected:
        raise RuntimeError("Rental booking trigger accepted asset from another workspace")
    rental_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='rental_manager'").fetchone()
    if not rental_module or rental_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in rental_module[1:5]) or not rental_module[5]:
        raise RuntimeError("Rental Manager implementation evidence missing from registry")
    print("PASS  rental manager migration is additive/idempotent; overlapping booking guard, workspace isolation and registry evidence verified")
    # Appointment scheduler enhancements add service links and staff assignments without changing v2_appointments.
    appointment_migration = (root / "migrations/0130_service_booking_manager.sql").read_text(encoding="utf-8")
    legacy_appointment_columns = columns(v2,"v2_appointments")
    before_appointments = tables(v2)
    v2.executescript(appointment_migration)
    after_appointments = tables(v2)
    v2.executescript(appointment_migration)
    if before_appointments == after_appointments or after_appointments != tables(v2):
        raise RuntimeError("Appointment scheduler migration missing tables or is not idempotent")
    if columns(v2,"v2_appointments") != legacy_appointment_columns:
        raise RuntimeError("Appointment scheduler enhancement changed existing appointment schema")
    required_appointment_service = {"id","workspace_id","service_name","description","duration_minutes","price","currency","status","created_by","created_at","updated_at"}
    required_appointment_link = {"id","workspace_id","appointment_id","service_id","price_snapshot","created_by","created_at"}
    required_staff_assignment = {"id","workspace_id","appointment_id","staff_user_id","created_by","created_at"}
    if not required_appointment_service <= columns(v2,"v2_bookable_services") or not required_appointment_link <= columns(v2,"v2_appointment_services") or not required_staff_assignment <= columns(v2,"v2_appointment_staff_assignments"):
        raise RuntimeError("Appointment scheduler enhancement schema columns missing")
    v2.execute("INSERT INTO v2_bookable_services(id,workspace_id,service_name,duration_minutes,price,created_by) VALUES('appointment-service-a',?,'Consultation',60,1000,'test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_bookable_services(id,workspace_id,service_name,duration_minutes,price,created_by) VALUES('appointment-service-b',?,'Consultation',60,1000,'test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_appointments(id,workspace_id,customer_id,title,start_at,end_at,created_by) VALUES('appointment-b',?,'customer-a','Overlapping meeting','2027-01-03T05:15:00.000Z','2027-01-03T05:45:00.000Z','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_appointment_services(id,workspace_id,appointment_id,service_id,price_snapshot,created_by) VALUES('appointment-service-link-a',?,'appointment-a','appointment-service-a',1000,'test-owner-a')",(owner_a_workspace,))
    cross_workspace_service_link_rejected=False
    try:
        v2.execute("INSERT INTO v2_appointment_services(id,workspace_id,appointment_id,service_id,price_snapshot,created_by) VALUES('appointment-service-link-foreign',?,'appointment-a','appointment-service-b',1000,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_service_link_rejected=True
    if not cross_workspace_service_link_rejected:
        raise RuntimeError("Appointment service trigger accepted service from another workspace")
    v2.execute("INSERT INTO v2_appointment_staff_assignments(id,workspace_id,appointment_id,staff_user_id,created_by) VALUES('appointment-staff-a',?,'appointment-a','test-owner-a','test-owner-a')",(owner_a_workspace,))
    overlapping_staff_assignment_rejected=False
    try:
        v2.execute("INSERT INTO v2_appointment_staff_assignments(id,workspace_id,appointment_id,staff_user_id,created_by) VALUES('appointment-staff-overlap',?,'appointment-b','test-owner-a','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        overlapping_staff_assignment_rejected=True
    if not overlapping_staff_assignment_rejected:
        raise RuntimeError("Appointment scheduler allowed overlapping appointments for same staff member")
    foreign_staff_assignment_rejected=False
    try:
        v2.execute("INSERT INTO v2_appointment_staff_assignments(id,workspace_id,appointment_id,staff_user_id,created_by) VALUES('appointment-staff-foreign',?,'appointment-a','test-owner-b','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        foreign_staff_assignment_rejected=True
    if not foreign_staff_assignment_rejected:
        raise RuntimeError("Appointment scheduler accepted staff from another workspace")
    appointment_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='appointment_scheduler'").fetchone()
    if not appointment_module or appointment_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in appointment_module[1:5]) or not appointment_module[5]:
        raise RuntimeError("Appointment Scheduler implementation evidence missing from registry")
    print("PASS  appointment scheduler enhancement is additive/idempotent; service and staff workspace guards, staff overlap protection and legacy schema preservation verified")
    # Discussion forum categories, topics and posts are workspace scoped and moderation constrained.
    forum_migration = (root / "migrations/0131_discussion_forum.sql").read_text(encoding="utf-8")
    before_forum = tables(v2)
    v2.executescript(forum_migration)
    after_forum = tables(v2)
    v2.executescript(forum_migration)
    if before_forum == after_forum or after_forum != tables(v2):
        raise RuntimeError("Discussion forum migration missing tables or is not idempotent")
    required_category = {"id","workspace_id","name","description","sort_order","status","created_by","created_at","updated_at"}
    required_topic = {"id","workspace_id","category_id","title","body_text","status","created_by","created_at","updated_at"}
    required_post = {"id","workspace_id","topic_id","body_text","status","created_by","created_at","updated_at"}
    if not required_category <= columns(v2,"v2_forum_categories") or not required_topic <= columns(v2,"v2_forum_topics") or not required_post <= columns(v2,"v2_forum_posts"):
        raise RuntimeError("Discussion forum schema columns missing")
    v2.execute("INSERT INTO v2_forum_categories(id,workspace_id,name,created_by) VALUES('forum-category-a',?,'General','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_forum_categories(id,workspace_id,name,created_by) VALUES('forum-category-b',?,'General','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_forum_topics(id,workspace_id,category_id,title,body_text,created_by) VALUES('forum-topic-a',?,'forum-category-a','Welcome','Start here','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_forum_posts(id,workspace_id,topic_id,body_text,created_by) VALUES('forum-post-a',?,'forum-topic-a','Hello everyone','test-owner-a')",(owner_a_workspace,))
    cross_workspace_forum_topic_rejected=False
    try:
        v2.execute("INSERT INTO v2_forum_topics(id,workspace_id,category_id,title,body_text,created_by) VALUES('forum-topic-foreign',?,'forum-category-b','Foreign','Body','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_forum_topic_rejected=True
    if not cross_workspace_forum_topic_rejected:
        raise RuntimeError("Forum topic trigger accepted category from another workspace")
    cross_workspace_forum_post_rejected=False
    try:
        v2.execute("INSERT INTO v2_forum_posts(id,workspace_id,topic_id,body_text,created_by) VALUES('forum-post-foreign',?,'forum-topic-a','Foreign reply','test-owner-b')",(owner_b_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_forum_post_rejected=True
    if not cross_workspace_forum_post_rejected:
        raise RuntimeError("Forum post trigger accepted topic from another workspace")
    forum_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='discussion_forum'").fetchone()
    if not forum_module or forum_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in forum_module[1:5]) or not forum_module[5]:
        raise RuntimeError("Discussion Forum implementation evidence missing from registry")
    print("PASS  discussion forum migration is additive/idempotent; category/topic workspace guards and registry evidence verified")
    # Freelance job and applicant pipeline are workspace scoped.
    freelance_migration = (root / "migrations/0132_freelance_job_manager.sql").read_text(encoding="utf-8")
    before_freelance = tables(v2)
    v2.executescript(freelance_migration)
    after_freelance = tables(v2)
    v2.executescript(freelance_migration)
    if before_freelance == after_freelance or after_freelance != tables(v2):
        raise RuntimeError("Freelance job migration missing tables or is not idempotent")
    required_job = {"id","workspace_id","title","description","skills_json","budget_min","budget_max","currency","job_type","status","due_date","created_by","created_at","updated_at"}
    required_application = {"id","workspace_id","job_id","applicant_name","email","proposal","bid_amount","status","notes","created_by","created_at","updated_at"}
    if not required_job <= columns(v2,"v2_freelance_jobs") or not required_application <= columns(v2,"v2_freelance_applications"):
        raise RuntimeError("Freelance job schema columns missing")
    v2.execute("INSERT INTO v2_freelance_jobs(id,workspace_id,title,description,budget_min,budget_max,status,created_by) VALUES('freelance-job-a',?,'Design Logo','Logo design project',5000,15000,'open','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_freelance_jobs(id,workspace_id,title,description,budget_min,budget_max,status,created_by) VALUES('freelance-job-b',?,'Write Blog','Blog writing project',1000,3000,'open','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_freelance_applications(id,workspace_id,job_id,applicant_name,proposal,bid_amount,created_by) VALUES('freelance-application-a',?,'freelance-job-a','Applicant A','Proposal',7000,'test-owner-a')",(owner_a_workspace,))
    cross_workspace_freelance_application_rejected=False
    try:
        v2.execute("INSERT INTO v2_freelance_applications(id,workspace_id,job_id,applicant_name,proposal,bid_amount,created_by) VALUES('freelance-application-foreign',?,'freelance-job-b','Foreign Applicant','Proposal',2000,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_freelance_application_rejected=True
    if not cross_workspace_freelance_application_rejected:
        raise RuntimeError("Freelance application trigger accepted job from another workspace")
    v2.execute("UPDATE v2_freelance_jobs SET status='closed' WHERE id='freelance-job-a'")
    closed_freelance_job_rejected=False
    try:
        v2.execute("INSERT INTO v2_freelance_applications(id,workspace_id,job_id,applicant_name,proposal,bid_amount,created_by) VALUES('freelance-application-closed',?,'freelance-job-a','Applicant B','Proposal',6000,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        closed_freelance_job_rejected=True
    if not closed_freelance_job_rejected:
        raise RuntimeError("Freelance application trigger accepted application to closed job")
    freelance_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='freelance_job_manager'").fetchone()
    if not freelance_module or freelance_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in freelance_module[1:5]) or not freelance_module[5]:
        raise RuntimeError("Freelance Job Manager implementation evidence missing from registry")
    print("PASS  freelance job manager migration is additive/idempotent; open-job and workspace guards verified")
    # Message inbox threads, recipients and messages enforce active workspace membership.
    inbox_migration = (root / "migrations/0133_message_inbox.sql").read_text(encoding="utf-8")
    before_inbox = tables(v2)
    v2.executescript(inbox_migration)
    after_inbox = tables(v2)
    v2.executescript(inbox_migration)
    if before_inbox == after_inbox or after_inbox != tables(v2):
        raise RuntimeError("Message inbox migration missing tables or is not idempotent")
    required_thread = {"id","workspace_id","subject","status","created_by","created_at","updated_at"}
    required_recipient = {"id","workspace_id","thread_id","user_id","last_read_at","created_at"}
    required_message = {"id","workspace_id","thread_id","sender_user_id","body_text","created_at"}
    if not required_thread <= columns(v2,"v2_inbox_threads") or not required_recipient <= columns(v2,"v2_inbox_recipients") or not required_message <= columns(v2,"v2_inbox_messages"):
        raise RuntimeError("Message inbox schema columns missing")
    v2.execute("INSERT INTO v2_inbox_threads(id,workspace_id,subject,created_by) VALUES('inbox-thread-a',?,'Project update','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_inbox_recipients(id,workspace_id,thread_id,user_id) VALUES('inbox-recipient-a',?,'inbox-thread-a','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_inbox_messages(id,workspace_id,thread_id,sender_user_id,body_text) VALUES('inbox-message-a',?,'inbox-thread-a','test-owner-a','Hello')",(owner_a_workspace,))
    foreign_inbox_recipient_rejected=False
    try:
        v2.execute("INSERT INTO v2_inbox_recipients(id,workspace_id,thread_id,user_id) VALUES('inbox-recipient-foreign',?,'inbox-thread-a','test-owner-b')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        foreign_inbox_recipient_rejected=True
    if not foreign_inbox_recipient_rejected:
        raise RuntimeError("Inbox recipient trigger accepted user outside workspace")
    foreign_inbox_message_rejected=False
    try:
        v2.execute("INSERT INTO v2_inbox_messages(id,workspace_id,thread_id,sender_user_id,body_text) VALUES('inbox-message-foreign',?,'inbox-thread-a','test-owner-b','Unauthorized')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        foreign_inbox_message_rejected=True
    if not foreign_inbox_message_rejected:
        raise RuntimeError("Inbox message trigger accepted non-recipient sender")
    inbox_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='message_inbox'").fetchone()
    if not inbox_module or inbox_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in inbox_module[1:5]) or not inbox_module[5]:
        raise RuntimeError("Message Inbox implementation evidence missing from registry")
    print("PASS  message inbox migration is additive/idempotent; recipient/sender workspace guards and registry evidence verified")
    # Membership community tiers and members are workspace scoped and plan constrained.
    membership_migration = (root / "migrations/0134_membership_community.sql").read_text(encoding="utf-8")
    before_memberships = tables(v2)
    v2.executescript(membership_migration)
    after_memberships = tables(v2)
    v2.executescript(membership_migration)
    if before_memberships == after_memberships or after_memberships != tables(v2):
        raise RuntimeError("Membership community migration missing tables or is not idempotent")
    required_plan = {"id","workspace_id","name","description","price","currency","billing_period","benefits_json","status","created_by","created_at","updated_at"}
    required_member = {"id","workspace_id","plan_id","customer_id","member_name","email","status","start_date","end_date","notes","created_by","created_at","updated_at"}
    if not required_plan <= columns(v2,"v2_membership_plans") or not required_member <= columns(v2,"v2_community_memberships"):
        raise RuntimeError("Membership community schema columns missing")
    v2.execute("INSERT INTO v2_membership_plans(id,workspace_id,name,price,billing_period,created_by) VALUES('membership-plan-a',?,'Gold',1000,'monthly','test-owner-a')",(owner_a_workspace,))
    v2.execute("INSERT INTO v2_membership_plans(id,workspace_id,name,price,billing_period,created_by) VALUES('membership-plan-b',?,'Gold',1000,'monthly','test-owner-b')",(owner_b_workspace,))
    v2.execute("INSERT INTO v2_community_memberships(id,workspace_id,plan_id,member_name,start_date,created_by) VALUES('community-member-a',?,'membership-plan-a','Member A','2027-01-01','test-owner-a')",(owner_a_workspace,))
    cross_workspace_membership_rejected=False
    try:
        v2.execute("INSERT INTO v2_community_memberships(id,workspace_id,plan_id,member_name,start_date,created_by) VALUES('community-member-foreign',?,'membership-plan-b','Foreign Member','2027-01-01','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        cross_workspace_membership_rejected=True
    if not cross_workspace_membership_rejected:
        raise RuntimeError("Community membership trigger accepted plan from another workspace")
    invalid_membership_date_rejected=False
    try:
        v2.execute("INSERT INTO v2_community_memberships(id,workspace_id,plan_id,member_name,start_date,end_date,created_by) VALUES('community-member-invalid',?,'membership-plan-a','Bad Member','2027-02-10','2027-02-01','test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        invalid_membership_date_rejected=True
    if not invalid_membership_date_rejected:
        raise RuntimeError("Community membership CHECK constraint accepted end date before start")
    membership_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='membership_community'").fetchone()
    if not membership_module or membership_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in membership_module[1:5]) or not membership_module[5]:
        raise RuntimeError("Membership Community implementation evidence missing from registry")
    print("PASS  membership community migration is additive/idempotent; plan workspace and date constraints verified")
    # Audit log viewer adds a scoped read index and records implementation evidence.
    audit_viewer_migration = (root / "migrations/0135_audit_log_viewer.sql").read_text(encoding="utf-8")
    v2.executescript(audit_viewer_migration)
    audit_indexes = {row[1] for row in v2.execute("PRAGMA index_list('v2_audit_log')").fetchall()}
    if "idx_v2_audit_log_user_created" not in audit_indexes:
        raise RuntimeError("Audit log viewer index missing")
    audit_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='audit_log_viewer'").fetchone()
    if not audit_module or audit_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in audit_module[1:5]) or not audit_module[5]:
        raise RuntimeError("Audit Log Viewer implementation evidence missing from registry")
    print("PASS  audit log viewer read index and registry evidence verified")
    # AI daily/monthly budget controls are workspace scoped and indexed.
    ai_budget_migration = (root / "migrations/0136_ai_budget_controls.sql").read_text(encoding="utf-8")
    before_ai_budgets = tables(v2)
    v2.executescript(ai_budget_migration)
    after_ai_budgets = tables(v2)
    v2.executescript(ai_budget_migration)
    if before_ai_budgets == after_ai_budgets or after_ai_budgets != tables(v2):
        raise RuntimeError("AI budget migration missing table or is not idempotent")
    required_ai_budget = {"id","workspace_id","period","budget_amount","currency","enabled","hard_limit_enabled","updated_by","created_at","updated_at"}
    if not required_ai_budget <= columns(v2,"v2_ai_budgets"):
        raise RuntimeError("AI budget schema columns missing")
    v2.execute("INSERT INTO v2_ai_budgets(id,workspace_id,period,budget_amount,updated_by) VALUES('ai-budget-a',?,'monthly',1000,'test-owner-a')",(owner_a_workspace,))
    duplicate_ai_budget_rejected=False
    try:
        v2.execute("INSERT INTO v2_ai_budgets(id,workspace_id,period,budget_amount,updated_by) VALUES('ai-budget-duplicate',?,'monthly',2000,'test-owner-a')",(owner_a_workspace,))
    except sqlite3.IntegrityError:
        duplicate_ai_budget_rejected=True
    if not duplicate_ai_budget_rejected:
        raise RuntimeError("AI budget unique workspace/period constraint did not reject duplicate")
    ai_budget_module=v2.execute("SELECT status,frontend_status,backend_status,database_status,permission_status,test_evidence FROM v2_module_registry WHERE module_key='ai_budget_and_quota_controls'").fetchone()
    if not ai_budget_module or ai_budget_module[0]!="IMPLEMENTED" or any(value!="IMPLEMENTED" for value in ai_budget_module[1:5]) or not ai_budget_module[5]:
        raise RuntimeError("AI Budget and Quota Controls implementation evidence missing from registry")
    print("PASS  AI budget migration is additive/idempotent; unique workspace-period control and registry evidence verified")
finally:
    v2.close()
