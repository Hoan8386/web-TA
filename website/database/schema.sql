-- ============================================================================
-- Personal Vocabulary App — MySQL 8.0+ DDL Schema (16 physical tables)
-- Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_unicode_ci
-- Synchronized 1-to-1 with website/apps/api/prisma/schema.prisma
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. users
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(36) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NULL,
  `display_name` VARCHAR(100) NOT NULL,
  `avatar_url` VARCHAR(500) NULL,
  `active_wallpaper_url` VARCHAR(500) NULL,
  `role` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
  `coin_balance` INT NOT NULL DEFAULT 0,
  `current_streak` INT NOT NULL DEFAULT 0,
  `longest_streak` INT NOT NULL DEFAULT 0,
  `last_study_date` DATE NULL,
  `exam_name` VARCHAR(100) NULL,
  `exam_target_date` DATE NULL,
  `reminder_time` VARCHAR(5) NULL,
  `tts_voice` VARCHAR(32) NOT NULL DEFAULT 'Aria',
  `tts_speed` DOUBLE NOT NULL DEFAULT 1.0,
  `theme` ENUM('light', 'dark') NOT NULL DEFAULT 'light',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. refresh_tokens
CREATE TABLE IF NOT EXISTS `refresh_tokens` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `token_hash` VARCHAR(255) NOT NULL,
  `user_agent` VARCHAR(255) NULL,
  `ip_address` VARCHAR(64) NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `revoked_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_refresh_tokens_token_hash` (`token_hash`),
  KEY `idx_refresh_tokens_user_id` (`user_id`),
  KEY `idx_refresh_tokens_expires_at` (`expires_at`),
  CONSTRAINT `fk_refresh_tokens_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. otp_codes
CREATE TABLE IF NOT EXISTS `otp_codes` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NULL,
  `email` VARCHAR(255) NOT NULL,
  `code_hash` VARCHAR(255) NOT NULL,
  `attempts` INT NOT NULL DEFAULT 0,
  `expires_at` DATETIME(3) NOT NULL,
  `used_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_otp_codes_email_created` (`email`, `created_at`),
  KEY `idx_otp_codes_expires_at` (`expires_at`),
  KEY `idx_otp_codes_user_id` (`user_id`),
  CONSTRAINT `fk_otp_codes_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. folders
CREATE TABLE IF NOT EXISTS `folders` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `icon` VARCHAR(64) NULL,
  `color` VARCHAR(32) NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_folders_user_sort` (`user_id`, `sort_order`),
  CONSTRAINT `fk_folders_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. roadmaps
CREATE TABLE IF NOT EXISTS `roadmaps` (
  `id` VARCHAR(36) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `category` VARCHAR(64) NOT NULL,
  `level` VARCHAR(32) NULL,
  `cover_image` VARCHAR(500) NULL,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roadmaps_slug` (`slug`),
  KEY `idx_roadmaps_category_published` (`category`, `is_published`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. decks
CREATE TABLE IF NOT EXISTS `decks` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NULL,
  `folder_id` VARCHAR(36) NULL,
  `roadmap_id` VARCHAR(36) NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `cover_image` VARCHAR(500) NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_system` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_decks_user_folder_sort` (`user_id`, `folder_id`, `sort_order`),
  KEY `idx_decks_roadmap_sort` (`roadmap_id`, `sort_order`),
  CONSTRAINT `fk_decks_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_decks_folder_id`
    FOREIGN KEY (`folder_id`) REFERENCES `folders` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_decks_roadmap_id`
    FOREIGN KEY (`roadmap_id`) REFERENCES `roadmaps` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. words
CREATE TABLE IF NOT EXISTS `words` (
  `id` VARCHAR(36) NOT NULL,
  `deck_id` VARCHAR(36) NOT NULL,
  `term` VARCHAR(200) NOT NULL,
  `ipa` VARCHAR(120) NULL,
  `part_of_speech` VARCHAR(50) NULL,
  `meaning` VARCHAR(500) NOT NULL,
  `example_en` TEXT NULL,
  `example_vi` TEXT NULL,
  `audio_url` VARCHAR(500) NULL,
  `image_url` VARCHAR(500) NULL,
  `note` TEXT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_words_deck_sort` (`deck_id`, `sort_order`),
  FULLTEXT KEY `ft_words_term_meaning` (`term`, `meaning`),
  CONSTRAINT `fk_words_deck_id`
    FOREIGN KEY (`deck_id`) REFERENCES `decks` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. user_pinned_roadmaps
CREATE TABLE IF NOT EXISTS `user_pinned_roadmaps` (
  `user_id` VARCHAR(36) NOT NULL,
  `roadmap_id` VARCHAR(36) NOT NULL,
  `pinned_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_id`, `roadmap_id`),
  KEY `idx_user_pinned_roadmaps_roadmap_id` (`roadmap_id`),
  CONSTRAINT `fk_user_pinned_roadmaps_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_pinned_roadmaps_roadmap_id`
    FOREIGN KEY (`roadmap_id`) REFERENCES `roadmaps` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. user_word_progress
CREATE TABLE IF NOT EXISTS `user_word_progress` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `word_id` VARCHAR(36) NOT NULL,
  `srs_level` TINYINT NOT NULL DEFAULT 0,
  `mastery_status` ENUM('UNLEARNED', 'LEARNING', 'MASTERED') NOT NULL DEFAULT 'UNLEARNED',
  `is_manual_mastered` TINYINT(1) NOT NULL DEFAULT 0,
  `correct_count` INT NOT NULL DEFAULT 0,
  `wrong_count` INT NOT NULL DEFAULT 0,
  `last_reviewed_at` DATETIME(3) NULL,
  `next_review_at` DATETIME(3) NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_word_progress_user_word` (`user_id`, `word_id`),
  KEY `idx_user_word_progress_srs` (`user_id`, `next_review_at`, `srs_level`),
  KEY `idx_user_word_progress_mastery` (`user_id`, `mastery_status`),
  CONSTRAINT `chk_user_word_progress_srs_level` CHECK (`srs_level` BETWEEN 0 AND 5),
  CONSTRAINT `fk_user_word_progress_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_word_progress_word_id`
    FOREIGN KEY (`word_id`) REFERENCES `words` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. practice_sessions
CREATE TABLE IF NOT EXISTS `practice_sessions` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `deck_id` VARCHAR(36) NULL,
  `roadmap_id` VARCHAR(36) NULL,
  `mode` ENUM('FLASHCARD', 'QUIZ', 'LISTENING', 'TYPING', 'MATCHING', 'MIXED_ARCADE') NOT NULL,
  `total_words` INT NOT NULL DEFAULT 0,
  `correct_words` INT NOT NULL DEFAULT 0,
  `accuracy_pct` DOUBLE NOT NULL DEFAULT 0,
  `duration_seconds` INT NOT NULL DEFAULT 0,
  `coins_earned` INT NOT NULL DEFAULT 0,
  `status` ENUM('IN_PROGRESS', 'COMPLETED', 'ABANDONED') NOT NULL DEFAULT 'IN_PROGRESS',
  `config_json` JSON NULL,
  `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `finished_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_practice_sessions_user_started` (`user_id`, `started_at`),
  KEY `idx_practice_sessions_user_status` (`user_id`, `status`),
  KEY `idx_practice_sessions_deck_id` (`deck_id`),
  KEY `idx_practice_sessions_roadmap_id` (`roadmap_id`),
  CONSTRAINT `fk_practice_sessions_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_practice_sessions_deck_id`
    FOREIGN KEY (`deck_id`) REFERENCES `decks` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_practice_sessions_roadmap_id`
    FOREIGN KEY (`roadmap_id`) REFERENCES `roadmaps` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. practice_session_items
CREATE TABLE IF NOT EXISTS `practice_session_items` (
  `id` VARCHAR(36) NOT NULL,
  `session_id` VARCHAR(36) NOT NULL,
  `word_id` VARCHAR(36) NOT NULL,
  `is_correct` TINYINT(1) NOT NULL DEFAULT 0,
  `user_answer` VARCHAR(500) NULL,
  `response_time_ms` INT NULL,
  `prev_srs_level` TINYINT NOT NULL DEFAULT 0,
  `new_srs_level` TINYINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_practice_session_items_session` (`session_id`),
  KEY `idx_practice_session_items_word` (`word_id`),
  CONSTRAINT `fk_practice_session_items_session_id`
    FOREIGN KEY (`session_id`) REFERENCES `practice_sessions` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_practice_session_items_word_id`
    FOREIGN KEY (`word_id`) REFERENCES `words` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. ai_generation_jobs
CREATE TABLE IF NOT EXISTS `ai_generation_jobs` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `target_deck_id` VARCHAR(36) NULL,
  `mode` ENUM('TOPIC', 'HIGHLIGHT', 'OCR_FILE') NOT NULL,
  `input_payload` JSON NOT NULL,
  `source_file_path` VARCHAR(500) NULL,
  `status` ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING',
  `result_words_json` JSON NULL,
  `error_message` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completed_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_ai_jobs_user_created` (`user_id`, `created_at`),
  KEY `idx_ai_jobs_status` (`status`),
  KEY `idx_ai_jobs_target_deck_id` (`target_deck_id`),
  CONSTRAINT `fk_ai_jobs_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ai_jobs_target_deck_id`
    FOREIGN KEY (`target_deck_id`) REFERENCES `decks` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. coin_transactions
CREATE TABLE IF NOT EXISTS `coin_transactions` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `amount` INT NOT NULL,
  `reason` ENUM('PRACTICE_REWARD', 'STREAK_BONUS', 'STORE_PURCHASE', 'ADMIN_ADJUST') NOT NULL,
  `reference_id` VARCHAR(36) NULL,
  `balance_after` INT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_coin_transactions_user_created` (`user_id`, `created_at`),
  CONSTRAINT `fk_coin_transactions_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. daily_activity_logs
CREATE TABLE IF NOT EXISTS `daily_activity_logs` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `activity_date` DATE NOT NULL,
  `words_reviewed` INT NOT NULL DEFAULT 0,
  `sessions_completed` INT NOT NULL DEFAULT 0,
  `study_seconds` INT NOT NULL DEFAULT 0,
  `coins_earned` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_daily_activity_user_date` (`user_id`, `activity_date`),
  CONSTRAINT `fk_daily_activity_logs_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. store_items
CREATE TABLE IF NOT EXISTS `store_items` (
  `id` VARCHAR(36) NOT NULL,
  `type` ENUM('AVATAR', 'WALLPAPER', 'SPECIAL') NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `description` VARCHAR(500) NULL,
  `image_url` VARCHAR(500) NOT NULL,
  `price_coins` INT NOT NULL DEFAULT 0,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_store_items_type_active` (`type`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. user_store_items
CREATE TABLE IF NOT EXISTS `user_store_items` (
  `id` VARCHAR(36) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `item_id` VARCHAR(36) NOT NULL,
  `is_equipped` TINYINT(1) NOT NULL DEFAULT 0,
  `purchased_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_store_items_user_item` (`user_id`, `item_id`),
  KEY `idx_user_store_items_item_id` (`item_id`),
  CONSTRAINT `fk_user_store_items_user_id`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_user_store_items_item_id`
    FOREIGN KEY (`item_id`) REFERENCES `store_items` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
