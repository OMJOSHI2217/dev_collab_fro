-- ==============================================================================
-- DevCollab Supabase / PostgreSQL Complete Database Schema & Seed Data
-- ==============================================================================
-- How to use:
-- 1. Open your Supabase Project dashboard (https://supabase.com).
-- 2. Go to the "SQL Editor" in the left sidebar.
-- 3. Click "New query", paste the entire contents of this file, and click "Run".
-- ==============================================================================

-- Enable UUID extension if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. Users Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(180) NOT NULL UNIQUE,
  password VARCHAR(255),
  phone VARCHAR(40),
  avatar TEXT,
  role VARCHAR(80) NOT NULL,
  specialization TEXT,
  experience_level VARCHAR(60),
  years_of_experience INT DEFAULT 0,
  bio TEXT,
  city VARCHAR(100),
  country VARCHAR(100),
  availability VARCHAR(60) DEFAULT 'Full-Time Available',
  social_links JSONB DEFAULT '{}'::jsonb,
  privacy JSONB DEFAULT '{
    "profileVisibility": "public",
    "showExactLocation": true,
    "showSocialLinksPublicly": true,
    "showPhoneToConnections": true,
    "allowProjectInvites": true,
    "showOnlineStatus": true
  }'::jsonb,
  projects_count INT DEFAULT 0,
  connections_count INT DEFAULT 0,
  compatibility_score INT DEFAULT 85,
  is_online BOOLEAN DEFAULT false,
  last_active VARCHAR(60),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 2. User Skills Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS user_skills (
  id BIGSERIAL PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_name VARCHAR(80) NOT NULL,
  category VARCHAR(60) DEFAULT 'general',
  level VARCHAR(40) DEFAULT 'Intermediate'
);

CREATE INDEX IF NOT EXISTS idx_user_skills_user ON user_skills(user_id);
CREATE INDEX IF NOT EXISTS idx_user_skills_name ON user_skills(skill_name);

-- ==============================================================================
-- 3. Connection Requests Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS connection_requests (
  id VARCHAR(64) PRIMARY KEY,
  from_user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(30) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  message TEXT,
  project_interest VARCHAR(180),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conn_requests_from ON connection_requests(from_user_id);
CREATE INDEX IF NOT EXISTS idx_conn_requests_to ON connection_requests(to_user_id);
CREATE INDEX IF NOT EXISTS idx_conn_requests_status ON connection_requests(status);

-- ==============================================================================
-- 4. Projects Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS projects (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  tagline TEXT,
  description TEXT,
  goals JSONB DEFAULT '[]'::jsonb,
  technologies JSONB DEFAULT '[]'::jsonb,
  owner_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(60) DEFAULT 'Recruiting Collaborators',
  visibility VARCHAR(40) DEFAULT 'public',
  github_repo JSONB,
  open_roles_needed JSONB DEFAULT '[]'::jsonb,
  estimated_duration VARCHAR(60),
  live_url TEXT,
  applications_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

-- ==============================================================================
-- 5. Project Contributors Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS project_contributors (
  id BIGSERIAL PRIMARY KEY,
  project_id VARCHAR(64) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(100) NOT NULL,
  joined_at VARCHAR(60),
  CONSTRAINT unique_proj_user UNIQUE (project_id, user_id)
);

-- ==============================================================================
-- 6. Conversations Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS conversations (
  id VARCHAR(64) PRIMARY KEY,
  type VARCHAR(30) DEFAULT 'direct' CHECK (type IN ('direct', 'project')),
  project_id VARCHAR(64),
  project_name VARCHAR(180),
  project_context VARCHAR(180),
  project_roles JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 7. Conversation Participants Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS conversation_participants (
  id BIGSERIAL PRIMARY KEY,
  conversation_id VARCHAR(64) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT unique_conv_user UNIQUE (conversation_id, user_id)
);

-- ==============================================================================
-- 8. Messages Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS messages (
  id VARCHAR(64) PRIMARY KEY,
  conversation_id VARCHAR(64) NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender_id VARCHAR(64) NOT NULL,
  sender_name VARCHAR(120),
  sender_avatar TEXT,
  project_role VARCHAR(100),
  text TEXT NOT NULL,
  timestamp VARCHAR(60),
  attachments JSONB DEFAULT '[]'::jsonb,
  is_read BOOLEAN DEFAULT false,
  is_system BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);

-- ==============================================================================
-- 9. Project History (Completed Portfolio) Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS project_history (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  tagline TEXT,
  description TEXT,
  completed_date VARCHAR(60),
  live_url TEXT,
  github_url TEXT,
  technologies JSONB DEFAULT '[]'::jsonb,
  collaborators JSONB DEFAULT '[]'::jsonb,
  testimonial JSONB DEFAULT '{}'::jsonb,
  metrics JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 10. Repositories Table (Git Engine Metadata)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS repositories (
  id VARCHAR(64) PRIMARY KEY,
  project_id VARCHAR(64) REFERENCES projects(id) ON DELETE SET NULL,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  description TEXT,
  owner_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  visibility VARCHAR(30) DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  default_branch VARCHAR(80) DEFAULT 'main',
  disk_path VARCHAR(255) NOT NULL,
  stars_count INT DEFAULT 0,
  forks_count INT DEFAULT 0,
  open_issues_count INT DEFAULT 0,
  open_prs_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_repos_owner ON repositories(owner_id);
CREATE INDEX IF NOT EXISTS idx_repos_slug ON repositories(slug);

-- ==============================================================================
-- 11. Repository Members Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS repository_members (
  id BIGSERIAL PRIMARY KEY,
  repository_id VARCHAR(64) NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(30) DEFAULT 'collaborator' CHECK (role IN ('owner', 'collaborator', 'reviewer')),
  can_push BOOLEAN DEFAULT true,
  can_merge BOOLEAN DEFAULT true,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_repo_user UNIQUE (repository_id, user_id)
);

-- ==============================================================================
-- 12. Repository Branches Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS repository_branches (
  id BIGSERIAL PRIMARY KEY,
  repository_id VARCHAR(64) NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  is_protected BOOLEAN DEFAULT false,
  is_default BOOLEAN DEFAULT false,
  created_by VARCHAR(64),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_repo_branch UNIQUE (repository_id, name)
);

-- ==============================================================================
-- 13. Pull Requests Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS pull_requests (
  id VARCHAR(64) PRIMARY KEY,
  repository_id VARCHAR(64) NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  number INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  author_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_branch VARCHAR(100) NOT NULL,
  target_branch VARCHAR(100) NOT NULL,
  status VARCHAR(30) DEFAULT 'open' CHECK (status IN ('open', 'merged', 'closed')),
  mergeable_state VARCHAR(30) DEFAULT 'clean' CHECK (mergeable_state IN ('clean', 'conflict', 'unknown')),
  merged_by VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  merged_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_repo_pr_num UNIQUE (repository_id, number)
);

-- ==============================================================================
-- 14. Pull Request Reviews Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS pull_request_reviews (
  id VARCHAR(64) PRIMARY KEY,
  pull_request_id VARCHAR(64) NOT NULL REFERENCES pull_requests(id) ON DELETE CASCADE,
  reviewer_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  decision VARCHAR(30) DEFAULT 'commented' CHECK (decision IN ('approved', 'changes_requested', 'commented')),
  body TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 15. Pull Request Comments Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS pull_request_comments (
  id VARCHAR(64) PRIMARY KEY,
  pull_request_id VARCHAR(64) NOT NULL REFERENCES pull_requests(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  file_path VARCHAR(255),
  line_number INT,
  diff_hunk TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 16. Issues Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS issues (
  id VARCHAR(64) PRIMARY KEY,
  repository_id VARCHAR(64) NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  number INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  author_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignee_id VARCHAR(64) REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  priority VARCHAR(30) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_repo_issue_num UNIQUE (repository_id, number)
);

-- ==============================================================================
-- 17. Issue Labels Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS issue_labels (
  id BIGSERIAL PRIMARY KEY,
  repository_id VARCHAR(64) NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  color VARCHAR(20) DEFAULT '#0d9488',
  description VARCHAR(180),
  CONSTRAINT unique_repo_label UNIQUE (repository_id, name)
);

-- ==============================================================================
-- 18. Issue Label Mappings Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS issue_label_mappings (
  issue_id VARCHAR(64) NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  label_id BIGINT NOT NULL REFERENCES issue_labels(id) ON DELETE CASCADE,
  PRIMARY KEY (issue_id, label_id)
);

-- ==============================================================================
-- 19. Issue Comments Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS issue_comments (
  id VARCHAR(64) PRIMARY KEY,
  issue_id VARCHAR(64) NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 20. Repository Activities Table
-- ==============================================================================
CREATE TABLE IF NOT EXISTS repository_activities (
  id BIGSERIAL PRIMARY KEY,
  repository_id VARCHAR(64) NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action_type VARCHAR(60) NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- Supabase Row Level Security (RLS) Configuration
-- Enable public read/write policies so frontend & backend API can query directly
-- ==============================================================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_contributors ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE repositories ENABLE ROW LEVEL SECURITY;
ALTER TABLE repository_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE repository_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE pull_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE pull_request_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE pull_request_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue_label_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE repository_activities ENABLE ROW LEVEL SECURITY;

-- Allow public read & write access (can be locked down per user later via auth.uid())
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN 
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
      AND table_name IN (
        'users', 'user_skills', 'connection_requests', 'projects', 'project_contributors',
        'conversations', 'conversation_participants', 'messages', 'project_history',
        'repositories', 'repository_members', 'repository_branches', 'pull_requests',
        'pull_request_reviews', 'pull_request_comments', 'issues', 'issue_labels',
        'issue_label_mappings', 'issue_comments', 'repository_activities'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Public access policy" ON %I', t);
    EXECUTE format('CREATE POLICY "Public access policy" ON %I FOR ALL USING (true) WITH CHECK (true)', t);
  END LOOP;
END $$;

-- ==============================================================================
-- Sample Seed Data for Developers & Projects
-- ==============================================================================
INSERT INTO users (id, name, username, email, password, role, specialization, experience_level, years_of_experience, bio, city, country, availability, projects_count, connections_count, compatibility_score, is_online)
VALUES 
('user_1', 'Elena Rostova', 'elena_codes', 'elena.rostova@example.com', 'demo123', 'Frontend Developer', 'Design Systems, WebGL & Microfrontends', 'Lead / Staff (8+ yrs)', 9, 'Senior Frontend Engineer passionate about high-performance web applications and fluid UI animations.', 'Berlin', 'Germany', 'Full-Time Available', 14, 28, 98, true),
('user_2', 'Sofia Martinez', 'sofia_ux', 'sofia.design@example.com', 'demo123', 'UI/UX & Product Designer', 'Design Systems, SaaS UX & Accessibility', 'Senior (5-8 yrs)', 7, 'Product Designer who codes. Bridging the gap between Figma mockups and production React components.', 'Madrid', 'Spain', 'Full-Time Available', 9, 31, 95, true),
('user_3', 'Priya Sharma', 'priya_ml', 'priya.sharma@example.com', 'demo123', 'AI & Machine Learning Engineer', 'LLMs, PyTorch, LangChain & Vector DBs', 'Senior (5-8 yrs)', 6, 'Machine learning engineer building production agentic AI pipelines and custom fine-tuned transformer models.', 'Bengaluru', 'India', 'Full-Time Available', 11, 24, 94, false),
('user_4', 'Marcus Chen', 'marcus_cloud', 'marcus.chen@example.com', 'demo123', 'DevOps & Cloud Engineer', 'Kubernetes, Terraform, AWS & GitOps', 'Lead / Staff (8+ yrs)', 8, 'Cloud architect specializing in zero-downtime deployments, Kubernetes clusters, and OpenTelemetry instrumentation.', 'San Francisco', 'United States', 'Part-Time Available', 18, 42, 92, true)
ON CONFLICT (id) DO NOTHING;

-- Seed User Skills
INSERT INTO user_skills (user_id, skill_name, category, level)
VALUES
('user_1', 'React', 'frontend', 'Expert'),
('user_1', 'TypeScript', 'frontend', 'Expert'),
('user_1', 'Tailwind CSS', 'frontend', 'Advanced'),
('user_1', 'Next.js', 'frontend', 'Advanced'),
('user_2', 'Figma', 'design', 'Expert'),
('user_2', 'UI/UX', 'design', 'Expert'),
('user_2', 'Tailwind CSS', 'frontend', 'Intermediate'),
('user_3', 'Python', 'ai', 'Expert'),
('user_3', 'PyTorch', 'ai', 'Advanced'),
('user_3', 'FastAPI', 'backend', 'Advanced'),
('user_4', 'Kubernetes', 'devops', 'Expert'),
('user_4', 'Docker', 'devops', 'Expert'),
('user_4', 'AWS', 'cloud', 'Advanced')
ON CONFLICT DO NOTHING;
