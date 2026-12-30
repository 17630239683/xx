-- 电力数智化培训平台 · 建表脚本（SQLite / 兼容国产库时仅需调整类型）
-- 字段口径：id 主键、*_at 时间戳、status 状态枚举，前后端统一
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('teacher','student','admin')),
  org TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  major TEXT NOT NULL DEFAULT '',
  head_teacher_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id),
  direction TEXT NOT NULL DEFAULT '配网作业',
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT '正常' CHECK (status IN ('正常','进度偏慢','需关注','未开始')),
  last_study TEXT NOT NULL DEFAULT '—',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '配网运检',
  teacher_id INTEGER NOT NULL REFERENCES users(id),
  class_id INTEGER NOT NULL REFERENCES classes(id),
  status TEXT NOT NULL DEFAULT '进行中' CHECK (status IN ('进行中','已撤回','已结束')),
  lesson_code TEXT NOT NULL DEFAULT '',
  due_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER REFERENCES courses(id),
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT '学习任务' CHECK (type IN ('学习任务','课后练习','理论考试','技能考评')),
  class_id INTEGER NOT NULL REFERENCES classes(id),
  due_at TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '进行中' CHECK (status IN ('进行中','待开始','已截止')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  score INTEGER,
  dims TEXT NOT NULL DEFAULT '',
  graded INTEGER NOT NULL DEFAULT 0,
  redline INTEGER NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL,
  graded_at TEXT NOT NULL DEFAULT '',
  graded_by INTEGER REFERENCES users(id),
  UNIQUE(task_id, student_id)
);

CREATE TABLE IF NOT EXISTS approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT '课程审批',
  applicant TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  handled_by INTEGER REFERENCES users(id),
  handled_at TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  publisher TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  actor TEXT NOT NULL,
  role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT ''
);

-- 备课建课：资源库（上传素材）与课程环节（6 环节结构与绑定关系）
CREATE TABLE IF NOT EXISTS resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'PPT' CHECK (type IN ('PPT','文档','视频','图片','题库','其他')),
  size TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  owner_id INTEGER NOT NULL REFERENCES users(id),
  owner_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS course_sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  name TEXT NOT NULL,
  minutes INTEGER NOT NULL DEFAULT 10 CHECK (minutes BETWEEN 1 AND 480),
  type TEXT NOT NULL DEFAULT 'PPT讲解',
  resource_id INTEGER REFERENCES resources(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id);
CREATE INDEX IF NOT EXISTS idx_tasks_class ON tasks(class_id);
CREATE INDEX IF NOT EXISTS idx_subs_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_subs_task ON submissions(task_id);
CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit_logs(ts);
