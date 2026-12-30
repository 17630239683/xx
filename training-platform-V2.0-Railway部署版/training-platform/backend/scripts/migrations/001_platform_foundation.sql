-- V2.0 平台基础能力：专业、组织、AI、知识库、实训、学习成长
CREATE TABLE IF NOT EXISTS majors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS organizations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  org_type TEXT NOT NULL DEFAULT 'department',
  parent_id INTEGER REFERENCES organizations(id),
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  major_id INTEGER NOT NULL REFERENCES majors(id),
  parent_id INTEGER REFERENCES knowledge_points(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(major_id, code)
);

CREATE TABLE IF NOT EXISTS ai_models (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  model_name TEXT NOT NULL,
  base_url TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  capabilities_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_type TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending',
  input_json TEXT NOT NULL,
  result_json TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  model_code TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ai_approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES ai_tasks(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending',
  comment TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  major_id INTEGER REFERENCES majors(id),
  name TEXT NOT NULL,
  file_path TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'uploaded',
  owner_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  document_id INTEGER NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding_ref TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(document_id, chunk_index)
);

CREATE TABLE IF NOT EXISTS simulation_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  major_id INTEGER REFERENCES majors(id),
  provider_type TEXT NOT NULL DEFAULT 'internal',
  adapter_type TEXT NOT NULL DEFAULT 'iframe',
  launch_url TEXT NOT NULL DEFAULT '',
  config_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS simulation_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_code TEXT NOT NULL UNIQUE,
  project_id INTEGER NOT NULL REFERENCES simulation_projects(id),
  student_id INTEGER REFERENCES students(id),
  course_id INTEGER REFERENCES courses(id),
  task_id INTEGER REFERENCES tasks(id),
  status TEXT NOT NULL DEFAULT 'created',
  score REAL,
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT '',
  result_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS simulation_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL UNIQUE,
  session_id INTEGER NOT NULL REFERENCES simulation_sessions(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  received_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skill_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id),
  major_id INTEGER NOT NULL REFERENCES majors(id),
  profile_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL,
  UNIQUE(student_id, major_id)
);

CREATE TABLE IF NOT EXISTS learning_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id),
  course_id INTEGER REFERENCES courses(id),
  event_type TEXT NOT NULL,
  event_ref TEXT NOT NULL DEFAULT '',
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_knowledge_points_major ON knowledge_points(major_id);
CREATE INDEX IF NOT EXISTS idx_ai_tasks_user_created ON ai_tasks(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sim_sessions_student ON simulation_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_learning_records_student ON learning_records(student_id, created_at);

CREATE TABLE IF NOT EXISTS lesson_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
  major_id INTEGER REFERENCES majors(id),
  title TEXT NOT NULL,
  version_no INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'draft',
  content_json TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lesson_versions_creator ON lesson_versions(created_by, created_at);

-- 现有班级、课程关联专业主数据；保留原 major/category 文本字段以兼容旧页面。
ALTER TABLE classes ADD COLUMN major_id INTEGER REFERENCES majors(id);
ALTER TABLE courses ADD COLUMN major_id INTEGER REFERENCES majors(id);
UPDATE classes SET major_id = (SELECT id FROM majors WHERE name = classes.major OR code = classes.major
  OR (classes.major IN ('配网运检','配电运维') AND code='DISTRIBUTION_OAM')
  OR (classes.major IN ('变电运维','变电运检') AND code='SUBSTATION_OAM')
  OR (classes.major IN ('营销计量','电力营销') AND code='POWER_MARKETING') LIMIT 1) WHERE major_id IS NULL;
UPDATE courses SET major_id = (SELECT id FROM majors WHERE name = courses.category OR code = courses.category
  OR (courses.category IN ('配网运检','配电运检') AND code='DISTRIBUTION_OAM')
  OR (courses.category IN ('变电运维','变电运检') AND code='SUBSTATION_OAM')
  OR (courses.category IN ('营销计量','电力营销') AND code='POWER_MARKETING') LIMIT 1) WHERE major_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_classes_major_id ON classes(major_id);
CREATE INDEX IF NOT EXISTS idx_courses_major_id ON courses(major_id);
