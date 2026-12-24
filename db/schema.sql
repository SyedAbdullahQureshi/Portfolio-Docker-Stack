-- ============================================================================
-- CAMPUS CONNECT - Complete Database Schema (MySQL 8.0+)
-- Normalized relational design with foreign keys, unique constraints,
-- indexes, and created/updated timestamps on every table.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS campus_connect
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE campus_connect;

-- Enable referential integrity checks (FKs are enforced by InnoDB by default).
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Departments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100)  NOT NULL,
    code          VARCHAR(20)   NOT NULL,
    description   TEXT          NULL,
    created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_departments_name (name),
    UNIQUE KEY uk_departments_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 2. Users (authentication + role/authorization)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    email          VARCHAR(255)  NOT NULL,
    full_name      VARCHAR(150)  NOT NULL,
    password_hash  VARCHAR(255)  NOT NULL,
    role           ENUM('student','faculty','admin') NOT NULL DEFAULT 'student',
    status         ENUM('active','pending','suspended') NOT NULL DEFAULT 'active',
    is_verified    TINYINT(1)    NOT NULL DEFAULT 0,
    reset_token    VARCHAR(128)  NULL,
    reset_expires  DATETIME      NULL,
    last_login_at  DATETIME      NULL,
    created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_users_email (email),
    KEY idx_users_role (role),
    KEY idx_users_status (status),
    KEY idx_users_reset_token (reset_token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 3. StudentProfiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_profiles (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT          NOT NULL,
    student_id    VARCHAR(50)  NOT NULL,
    department_id INT          NULL,
    major         VARCHAR(150) NULL,
    enrollment_year INT        NULL,
    phone         VARCHAR(30)  NULL,
    bio           TEXT         NULL,
    avatar_url    VARCHAR(255) NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_student_profiles_user (user_id),
    UNIQUE KEY uk_student_profiles_student_id (student_id),
    KEY idx_student_profiles_department (department_id),
    CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_student_profiles_department FOREIGN KEY (department_id)
        REFERENCES departments (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 4. FacultyProfiles
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS faculty_profiles (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT          NOT NULL,
    faculty_id    VARCHAR(50)  NOT NULL,
    department_id INT          NULL,
    designation   VARCHAR(100) NULL,
    phone         VARCHAR(30)  NULL,
    bio           TEXT         NULL,
    avatar_url    VARCHAR(255) NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_faculty_profiles_user (user_id),
    UNIQUE KEY uk_faculty_profiles_faculty_id (faculty_id),
    KEY idx_faculty_profiles_department (department_id),
    CONSTRAINT fk_faculty_profiles_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_faculty_profiles_department FOREIGN KEY (department_id)
        REFERENCES departments (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 5. Announcements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS announcements (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT          NOT NULL,
    category    ENUM('Academic','Examination','Events','Administration','General Notices')
                NOT NULL DEFAULT 'General Notices',
    title       VARCHAR(200) NOT NULL,
    content     TEXT         NOT NULL,
    is_pinned   TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_announcements_category (category),
    KEY idx_announcements_pinned (is_pinned),
    KEY idx_announcements_created (created_at),
    CONSTRAINT fk_announcements_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 6. Posts (community discussions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS posts (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT          NOT NULL,
    title      VARCHAR(200) NOT NULL,
    content    TEXT         NOT NULL,
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_posts_user (user_id),
    KEY idx_posts_created (created_at),
    CONSTRAINT fk_posts_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 7. Comments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comments (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    post_id    INT         NOT NULL,
    user_id    INT         NOT NULL,
    content    TEXT        NOT NULL,
    created_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_comments_post (post_id),
    KEY idx_comments_user (user_id),
    CONSTRAINT fk_comments_post FOREIGN KEY (post_id)
        REFERENCES posts (id) ON DELETE CASCADE,
    CONSTRAINT fk_comments_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 8. Likes (one like per user per post)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS post_likes (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    post_id    INT      NOT NULL,
    user_id    INT      NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_likes_post_user (post_id, user_id),
    CONSTRAINT fk_likes_post FOREIGN KEY (post_id)
        REFERENCES posts (id) ON DELETE CASCADE,
    CONSTRAINT fk_likes_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 9. Conversations (one-to-one chat; ordered pair for uniqueness)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversations (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user1_id   INT      NOT NULL,
    user2_id   INT      NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    -- enforce user1_id < user2_id at the application level; unique per pair
    UNIQUE KEY uk_conversations_pair (user1_id, user2_id),
    KEY idx_conversations_user1 (user1_id),
    KEY idx_conversations_user2 (user2_id),
    CONSTRAINT fk_conversations_user1 FOREIGN KEY (user1_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_conversations_user2 FOREIGN KEY (user2_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 10. Messages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS messages (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    conversation_id INT         NOT NULL,
    sender_id       INT         NOT NULL,
    content         TEXT        NOT NULL,
    created_at      DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_messages_conversation (conversation_id, created_at),
    KEY idx_messages_sender (sender_id),
    CONSTRAINT fk_messages_conversation FOREIGN KEY (conversation_id)
        REFERENCES conversations (id) ON DELETE CASCADE,
    CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 11. Events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT          NOT NULL,
    category   VARCHAR(100) NOT NULL DEFAULT 'General',
    title      VARCHAR(200) NOT NULL,
    description TEXT        NULL,
    location   VARCHAR(255) NULL,
    event_date DATETIME     NOT NULL,
    capacity   INT          NOT NULL DEFAULT 0,
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_events_category (category),
    KEY idx_events_date (event_date),
    CONSTRAINT fk_events_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 12. EventRegistrations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_registrations (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    event_id   INT      NOT NULL,
    user_id    INT      NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_event_registrations (event_id, user_id),
    CONSTRAINT fk_event_registrations_event FOREIGN KEY (event_id)
        REFERENCES events (id) ON DELETE CASCADE,
    CONSTRAINT fk_event_registrations_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 13. StudyMaterials
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS study_materials (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT          NOT NULL,
    department_id INT          NULL,
    subject       VARCHAR(150) NOT NULL,
    title         VARCHAR(200) NOT NULL,
    description   TEXT         NULL,
    file_path     VARCHAR(500) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    mime_type     VARCHAR(120) NOT NULL,
    file_size     INT          NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_materials_department (department_id),
    KEY idx_materials_subject (subject),
    KEY idx_materials_created (created_at),
    CONSTRAINT fk_materials_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_materials_department FOREIGN KEY (department_id)
        REFERENCES departments (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 14. Notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT          NOT NULL,
    type       ENUM('announcement','message','event','comment','admin')
               NOT NULL DEFAULT 'admin',
    message    VARCHAR(500) NOT NULL,
    link       VARCHAR(255) NULL,
    is_read    TINYINT(1)   NOT NULL DEFAULT 0,
    created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_notifications_user (user_id, is_read),
    KEY idx_notifications_type (type),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ----------------------------------------------------------------------------
-- 15. Reports (content moderation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    report_type ENUM('post','comment','user') NOT NULL DEFAULT 'post',
    post_id     INT      NULL,
    comment_id  INT      NULL,
    reported_user_id INT NULL,
    reporter_id INT      NOT NULL,
    reason      VARCHAR(500) NOT NULL,
    status      ENUM('pending','resolved','dismissed') NOT NULL DEFAULT 'pending',
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_reports_status (status),
    KEY idx_reports_reported_user (reported_user_id),
    CONSTRAINT fk_reports_post FOREIGN KEY (post_id)
        REFERENCES posts (id) ON DELETE SET NULL,
    CONSTRAINT fk_reports_comment FOREIGN KEY (comment_id)
        REFERENCES comments (id) ON DELETE SET NULL,
    CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id)
        REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
