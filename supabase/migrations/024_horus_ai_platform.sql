-- ============================================================
-- Migration 024: Horus AI — Chat Automations, Brands, Content,
-- CRM Leads, Call Tracking, Brand Questionnaire
-- ============================================================

-- ============================================================
-- BRANDS (multi-tenant brand management)
-- ============================================================
CREATE TABLE IF NOT EXISTS brands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  name TEXT NOT NULL,
  tagline TEXT,
  industry TEXT,
  logo_url TEXT,
  color_primary TEXT DEFAULT '#B22222',
  color_secondary TEXT DEFAULT '#FFF2DF',
  brand_voice TEXT, -- formal, casual, playful, authoritative, etc.
  target_audience JSONB,
  brand_guidelines JSONB, -- structured brand identity data
  questionnaire_status TEXT DEFAULT 'not_started' CHECK (questionnaire_status IN ('not_started', 'in_progress', 'completed')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_brands_account ON brands(account_id);
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Account members can manage brands" ON brands;
CREATE POLICY "Account members can manage brands" ON brands FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.account_id = brands.account_id
  ));

-- ============================================================
-- BRAND TAGS (tag any entity with a brand)
-- ============================================================
CREATE TABLE IF NOT EXISTS brand_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('contact', 'lead', 'content', 'deal', 'conversation')),
  entity_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(brand_id, entity_type, entity_id)
);

CREATE INDEX IF NOT EXISTS idx_brand_tags_brand ON brand_tags(brand_id);
CREATE INDEX IF NOT EXISTS idx_brand_tags_entity ON brand_tags(entity_type, entity_id);
ALTER TABLE brand_tags ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Brand tag access via brand" ON brand_tags;
CREATE POLICY "Brand tag access via brand" ON brand_tags FOR ALL
  USING (EXISTS (
    SELECT 1 FROM brands
    JOIN profiles ON profiles.account_id = brands.account_id
    WHERE brands.id = brand_tags.brand_id
    AND profiles.user_id = auth.uid()
  ));

-- ============================================================
-- BRAND QUESTIONNAIRE RESPONSES
-- ============================================================
CREATE TABLE IF NOT EXISTS brand_questionnaire_responses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  brand_id UUID REFERENCES brands(id) ON DELETE SET NULL,
  respondent_phone TEXT,
  respondent_name TEXT,
  section_number INTEGER NOT NULL DEFAULT 1,
  section_title TEXT,
  responses JSONB NOT NULL DEFAULT '{}',
  is_complete BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bqr_account ON brand_questionnaire_responses(account_id);
CREATE INDEX IF NOT EXISTS idx_bqr_brand ON brand_questionnaire_responses(brand_id);
ALTER TABLE brand_questionnaire_responses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Account members can manage questionnaire responses" ON brand_questionnaire_responses;
CREATE POLICY "Account members can manage questionnaire responses" ON brand_questionnaire_responses FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.account_id = brand_questionnaire_responses.account_id
  ));

-- ============================================================
-- BRAND GUIDELINES (generated documents)
-- ============================================================
CREATE TABLE IF NOT EXISTS brand_guidelines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  version INTEGER DEFAULT 1,
  content JSONB NOT NULL DEFAULT '{}',
  document_url TEXT,
  document_format TEXT DEFAULT 'pdf' CHECK (document_format IN ('pdf', 'html', 'md')),
  generated_by TEXT DEFAULT 'manual' CHECK (generated_by IN ('manual', 'ai', 'questionnaire')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE brand_guidelines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Brand guidelines access via brand" ON brand_guidelines;
CREATE POLICY "Brand guidelines access via brand" ON brand_guidelines FOR ALL
  USING (EXISTS (
    SELECT 1 FROM brands
    JOIN profiles ON profiles.account_id = brands.account_id
    WHERE brands.id = brand_guidelines.brand_id
    AND profiles.user_id = auth.uid()
  ));

-- ============================================================
-- SOCIAL ACCOUNTS (per-brand social media connections)
-- ============================================================
CREATE TABLE IF NOT EXISTS social_accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  account_id UUID NOT NULL, -- horus account_id for tenancy
  platform TEXT NOT NULL CHECK (platform IN ('instagram', 'facebook', 'linkedin', 'twitter', 'youtube', 'tiktok', 'whatsapp')),
  account_name TEXT,
  account_handle TEXT,
  account_id_external TEXT, -- platform-specific ID
  access_token_encrypted TEXT,
  status TEXT DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'expired')),
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_accounts_brand ON social_accounts(brand_id);
ALTER TABLE social_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Social accounts access via brand" ON social_accounts;
CREATE POLICY "Social accounts access via brand" ON social_accounts FOR ALL
  USING (EXISTS (
    SELECT 1 FROM brands
    JOIN profiles ON profiles.account_id = brands.account_id
    WHERE brands.id = social_accounts.brand_id
    AND profiles.user_id = auth.uid()
  ));

-- ============================================================
-- CONTENT ITEMS (content planner/scheduler)
-- ============================================================
CREATE TABLE IF NOT EXISTS content_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  brand_id UUID REFERENCES brands(id) ON DELETE SET NULL,
  title TEXT,
  body TEXT,
  media_urls JSONB DEFAULT '[]',
  platforms JSONB DEFAULT '[]', -- target platforms
  hashtags TEXT[],
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'approved', 'scheduled', 'published', 'failed')),
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  publish_results JSONB, -- per-platform publish results
  ai_generated BOOLEAN DEFAULT FALSE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_items_account ON content_items(account_id);
CREATE INDEX IF NOT EXISTS idx_content_items_brand ON content_items(brand_id);
CREATE INDEX IF NOT EXISTS idx_content_items_scheduled ON content_items(scheduled_at);
ALTER TABLE content_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Account members can manage content" ON content_items;
CREATE POLICY "Account members can manage content" ON content_items FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.account_id = content_items.account_id
  ));

-- ============================================================
-- LEADS (CRM leads management)
-- ============================================================
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  brand_id UUID REFERENCES brands(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  company TEXT,
  designation TEXT,
  city TEXT,
  source TEXT DEFAULT 'manual' CHECK (source IN ('manual', 'web', 'whatsapp', 'social', 'referral', 'cold_call', 'google_ads', 'import')),
  score INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  status TEXT DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost', 'junk')),
  assigned_to UUID REFERENCES auth.users(id),
  zoho_lead_id TEXT,
  notes TEXT,
  custom_fields JSONB DEFAULT '{}',
  last_contacted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_account ON leads(account_id);
CREATE INDEX IF NOT EXISTS idx_leads_brand ON leads(brand_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_assigned ON leads(assigned_to);
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Account members can manage leads" ON leads;
CREATE POLICY "Account members can manage leads" ON leads FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.account_id = leads.account_id
  ));

-- ============================================================
-- CALL LOGS (cold calling tracking)
-- ============================================================
CREATE TABLE IF NOT EXISTS call_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL,
  contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
  caller_id UUID NOT NULL REFERENCES auth.users(id),
  brand_id UUID REFERENCES brands(id) ON DELETE SET NULL,
  call_type TEXT DEFAULT 'outbound' CHECK (call_type IN ('inbound', 'outbound')),
  duration_seconds INTEGER,
  outcome TEXT CHECK (outcome IN ('connected', 'no_answer', 'busy', 'voicemail', 'callback', 'not_interested', 'converted', 'wrong_number')),
  kanban_stage TEXT DEFAULT 'to_call' CHECK (kanban_stage IN ('to_call', 'in_progress', 'connected', 'follow_up', 'converted', 'dead')),
  remarks TEXT,
  follow_up_at TIMESTAMPTZ,
  customer_pii JSONB DEFAULT '{}', -- structured PII data
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_call_logs_account ON call_logs(account_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_lead ON call_logs(lead_id);
CREATE INDEX IF NOT EXISTS idx_call_logs_caller ON call_logs(caller_id);
ALTER TABLE call_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Account members can manage call logs" ON call_logs;
CREATE POLICY "Account members can manage call logs" ON call_logs FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.account_id = call_logs.account_id
  ));

-- ============================================================
-- CHAT SESSIONS (AI assistant conversations)
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT DEFAULT 'New Chat',
  model TEXT DEFAULT 'gemini-pro',
  context JSONB, -- optional context (brand_id, contact_id, etc.)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own chat sessions" ON chat_sessions;
CREATE POLICY "Users can manage own chat sessions" ON chat_sessions FOR ALL
  USING (auth.uid() = user_id);

-- ============================================================
-- CHAT MESSAGES (AI assistant message history)
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  metadata JSONB, -- tool calls, function results, etc.
  tokens_used INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id);
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Chat messages access via session" ON chat_messages;
CREATE POLICY "Chat messages access via session" ON chat_messages FOR ALL
  USING (EXISTS (
    SELECT 1 FROM chat_sessions
    WHERE chat_sessions.id = chat_messages.session_id
    AND chat_sessions.user_id = auth.uid()
  ));

-- ============================================================
-- SHEETS SYNC LOG (Google Sheets bidirectional sync)
-- ============================================================
CREATE TABLE IF NOT EXISTS sheets_sync_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID NOT NULL,
  sheet_id TEXT NOT NULL,
  sheet_name TEXT,
  table_name TEXT NOT NULL,
  sync_direction TEXT DEFAULT 'to_sheets' CHECK (sync_direction IN ('to_sheets', 'from_sheets', 'bidirectional')),
  last_synced_at TIMESTAMPTZ,
  sync_status TEXT DEFAULT 'pending' CHECK (sync_status IN ('pending', 'syncing', 'success', 'failed')),
  error_message TEXT,
  row_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE sheets_sync_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Account members can view sync logs" ON sheets_sync_log;
CREATE POLICY "Account members can view sync logs" ON sheets_sync_log FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.user_id = auth.uid()
    AND profiles.account_id = sheets_sync_log.account_id
  ));

-- ============================================================
-- UPDATED_AT TRIGGERS for new tables
-- ============================================================
DROP TRIGGER IF EXISTS set_updated_at ON brands;
DROP TRIGGER IF EXISTS set_updated_at ON brand_questionnaire_responses;
DROP TRIGGER IF EXISTS set_updated_at ON social_accounts;
DROP TRIGGER IF EXISTS set_updated_at ON content_items;
DROP TRIGGER IF EXISTS set_updated_at ON leads;
DROP TRIGGER IF EXISTS set_updated_at ON chat_sessions;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON brands FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON brand_questionnaire_responses FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON social_accounts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON content_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON chat_sessions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ENABLE REALTIME for key new tables
-- ============================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE chat_messages;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'content_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE content_items;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'leads'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE leads;
  END IF;
END $$;
