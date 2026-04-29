CREATE TABLE IF NOT EXISTS `alcohol_certifications` (
  `id` int AUTO_INCREMENT NOT NULL,
  `employeeId` int NOT NULL,
  `restaurantSlug` varchar(100) NOT NULL,
  `completedAt` timestamp NOT NULL,
  `expiresAt` timestamp NOT NULL,
  `quizScore` int NOT NULL,
  `status` enum('current','expiring_soon','expired') NOT NULL DEFAULT 'current',
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `alcohol_certifications_id` PRIMARY KEY(`id`)
);

CREATE TABLE IF NOT EXISTS `alcohol_quiz_attempts` (
  `id` int AUTO_INCREMENT NOT NULL,
  `employeeId` int NOT NULL,
  `restaurantSlug` varchar(100) NOT NULL,
  `attemptedAt` timestamp NOT NULL DEFAULT (now()),
  `score` int NOT NULL,
  `totalQuestions` int NOT NULL,
  `passed` boolean NOT NULL,
  `answers` json,
  CONSTRAINT `alcohol_quiz_attempts_id` PRIMARY KEY(`id`)
);

CREATE TABLE IF NOT EXISTS `alcohol_incidents` (
  `id` int AUTO_INCREMENT NOT NULL,
  `restaurantSlug` varchar(100) NOT NULL,
  `date` varchar(10) NOT NULL,
  `time` varchar(8),
  `employeeId` int,
  `employeeName` varchar(200),
  `incidentType` enum('underage_attempt','fake_id','over_service','refusal','other') NOT NULL,
  `description` text NOT NULL,
  `outcome` text,
  `idConfiscated` boolean DEFAULT false,
  `notes` text,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `alcohol_incidents_id` PRIMARY KEY(`id`)
);
