# Physical schema

Generated with `python scripts/contracts.py` from the SQLAlchemy models. The Alembic version table is managed separately.

```mermaid
erDiagram
  courses {
    VARCHAR id PK
    VARCHAR title
    INTEGER level
  }
  inquiries {
    VARCHAR id PK
    VARCHAR email
    VARCHAR category
    VARCHAR message
    DATETIME created_at
  }
  learning_paths {
    VARCHAR id PK
    VARCHAR title
    VARCHAR description
    VARCHAR role
    INTEGER position
  }
  organizations {
    VARCHAR id PK
    VARCHAR name
    DATETIME created_at
  }
  permissions {
    VARCHAR id PK
  }
  rate_limits {
    VARCHAR key PK
    BIGINT expiration
    INTEGER hits
  }
  roles {
    VARCHAR id PK
  }
  users {
    VARCHAR id PK
    VARCHAR email UK
    VARCHAR name
    VARCHAR password_hash
    VARCHAR firebase_uid UK
    BIGINT firebase_password_time
    BOOLEAN verified
    BOOLEAN disabled
    DATETIME created_at
  }
  audit_logs {
    VARCHAR id PK
    VARCHAR user_id FK
    VARCHAR action
    VARCHAR subject
    DATETIME created_at
  }
  email_tokens {
    VARCHAR token_hash PK
    VARCHAR user_id FK
    VARCHAR purpose
    DATETIME expires_at
  }
  enrollments {
    VARCHAR user_id PK, FK
    VARCHAR path_id PK, FK
    DATETIME created_at
  }
  machine_activity {
    VARCHAR user_id PK, FK
    VARCHAR machine PK
    INTEGER starts
    INTEGER submissions
    DATETIME updated_at
  }
  machine_runs {
    VARCHAR user_id PK, FK
    VARCHAR id UK
    VARCHAR machine
    VARCHAR seed
    DATETIME expires_at
    DATETIME created_at
  }
  machine_solves {
    VARCHAR user_id PK, FK
    VARCHAR machine PK
    INTEGER objective PK
    DATETIME created_at
  }
  modules {
    VARCHAR id PK
    VARCHAR course_id FK
    VARCHAR title
    INTEGER position
  }
  notification_preferences {
    VARCHAR user_id PK, FK
    BOOLEAN reminders
    BOOLEAN completions
    BOOLEAN badges
  }
  notification_states {
    VARCHAR user_id PK, FK
    VARCHAR source_key PK
    VARCHAR event_id
    VARCHAR state
  }
  organization_members {
    VARCHAR organization_id PK, FK
    VARCHAR user_id PK, FK
    VARCHAR role
  }
  role_permissions {
    VARCHAR role_id PK, FK
    VARCHAR permission_id PK, FK
  }
  sessions {
    VARCHAR id PK
    VARCHAR user_id FK
    VARCHAR token_hash UK
    VARCHAR device
    DATETIME created_at
    DATETIME expires_at
  }
  user_profiles {
    VARCHAR user_id PK, FK
    VARCHAR path_id FK
    VARCHAR experience
    VARCHAR networking
    VARCHAR programming
    VARCHAR linux
    VARCHAR interest
    VARCHAR job
    INTEGER hours
    VARCHAR goal
    INTEGER placement
  }
  user_roles {
    VARCHAR user_id PK, FK
    VARCHAR role_id PK, FK
  }
  workspace_preferences {
    VARCHAR user_id PK, FK
    JSON widgets
    VARCHAR start_tab
    VARCHAR calendar_view
    INTEGER revision
  }
  learning_path_modules {
    VARCHAR path_id PK, FK
    VARCHAR module_id PK, FK
    INTEGER position
  }
  lessons {
    VARCHAR id PK
    VARCHAR module_id FK
    VARCHAR title
    INTEGER position
    INTEGER version
    INTEGER minutes
    BOOLEAN published
  }
  bookmarks {
    VARCHAR user_id PK, FK
    VARCHAR lesson_id PK, FK
    DATETIME created_at
  }
  game_stars {
    VARCHAR user_id PK, FK
    VARCHAR lesson_id PK, FK
    VARCHAR game PK
    DATETIME created_at
  }
  lesson_progress {
    VARCHAR user_id PK, FK
    VARCHAR lesson_id PK, FK
    INTEGER step
    JSON simulation
    DATETIME updated_at
    DATETIME completed_at
  }
  lesson_versions {
    VARCHAR lesson_id PK, FK
    INTEGER version PK
    JSON content
    DATETIME created_at
  }
  planned_lessons {
    VARCHAR user_id PK, FK
    VARCHAR lesson_id PK, FK
    DATE day
    DATETIME updated_at
  }
  quizzes {
    VARCHAR id PK, FK
  }
  student_notes {
    VARCHAR user_id PK, FK
    VARCHAR lesson_id PK, FK
    VARCHAR body
    DATETIME updated_at
  }
  questions {
    VARCHAR id PK
    VARCHAR quiz_id FK
    VARCHAR prompt
    VARCHAR hint
  }
  quiz_attempts {
    VARCHAR id PK
    VARCHAR user_id FK
    VARCHAR quiz_id FK
    INTEGER score
    INTEGER total
    DATETIME created_at
  }
  question_options {
    VARCHAR id PK
    VARCHAR question_id FK
    VARCHAR label
    BOOLEAN correct
  }
  quiz_responses {
    VARCHAR attempt_id PK, FK
    VARCHAR question_id PK, FK
    VARCHAR option_id FK
  }
  users |o--o{ audit_logs : user_id
  users ||--o{ email_tokens : user_id
  users ||--o{ enrollments : user_id
  learning_paths ||--o{ enrollments : path_id
  users ||--o{ machine_activity : user_id
  users ||--o| machine_runs : user_id
  users ||--o{ machine_solves : user_id
  courses ||--o{ modules : course_id
  users ||--o| notification_preferences : user_id
  users ||--o{ notification_states : user_id
  organizations ||--o{ organization_members : organization_id
  users ||--o{ organization_members : user_id
  roles ||--o{ role_permissions : role_id
  permissions ||--o{ role_permissions : permission_id
  users ||--o{ sessions : user_id
  users ||--o| user_profiles : user_id
  learning_paths ||--o{ user_profiles : path_id
  users ||--o{ user_roles : user_id
  roles ||--o{ user_roles : role_id
  users ||--o| workspace_preferences : user_id
  learning_paths ||--o{ learning_path_modules : path_id
  modules ||--o{ learning_path_modules : module_id
  modules ||--o{ lessons : module_id
  users ||--o{ bookmarks : user_id
  lessons ||--o{ bookmarks : lesson_id
  users ||--o{ game_stars : user_id
  lessons ||--o{ game_stars : lesson_id
  users ||--o{ lesson_progress : user_id
  lessons ||--o{ lesson_progress : lesson_id
  lessons ||--o{ lesson_versions : lesson_id
  users ||--o{ planned_lessons : user_id
  lessons ||--o{ planned_lessons : lesson_id
  lessons ||--o| quizzes : id
  users ||--o{ student_notes : user_id
  lessons ||--o{ student_notes : lesson_id
  quizzes ||--o{ questions : quiz_id
  users ||--o{ quiz_attempts : user_id
  quizzes ||--o{ quiz_attempts : quiz_id
  questions ||--o{ question_options : question_id
  quiz_attempts ||--o{ quiz_responses : attempt_id
  questions ||--o{ quiz_responses : question_id
  question_options ||--o{ quiz_responses : option_id
```
