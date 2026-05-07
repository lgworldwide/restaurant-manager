CREATE TABLE `alcohol_certifications` (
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
--> statement-breakpoint
CREATE TABLE `alcohol_incidents` (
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
--> statement-breakpoint
CREATE TABLE `alcohol_quiz_attempts` (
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
--> statement-breakpoint
CREATE TABLE `checklist_completions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`templateId` int NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`completedByUserId` int,
	`completedByName` varchar(200) NOT NULL,
	`shiftType` varchar(30) NOT NULL,
	`taskResults` json NOT NULL,
	`completionPercentage` int NOT NULL DEFAULT 0,
	`notes` text,
	`completedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `checklist_completions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `checklist_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`name` varchar(255) NOT NULL,
	`category` varchar(100) NOT NULL,
	`tasks` json NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `checklist_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_receiving_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deliveryReceivingId` int NOT NULL,
	`itemName` varchar(255) NOT NULL,
	`orderedQuantity` decimal(10,2),
	`receivedQuantity` decimal(10,2),
	`isDamaged` boolean NOT NULL DEFAULT false,
	`storageLocation` varchar(100),
	`notes` text,
	CONSTRAINT `delivery_receiving_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_receivings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`vendorName` varchar(200) NOT NULL,
	`deliveryDate` timestamp NOT NULL,
	`receivedByUserId` int,
	`receivedByName` varchar(200),
	`status` varchar(30) NOT NULL DEFAULT 'complete',
	`notes` text,
	`photoUrls` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `delivery_receivings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_license_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`credentialId` int,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`fileName` varchar(500),
	`uploadedByName` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employee_license_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_roles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`restaurantSlug` varchar(50) NOT NULL,
	`roleName` varchar(80) NOT NULL,
	`payRate` decimal(8,2) NOT NULL DEFAULT '0.00',
	`isDefault` boolean NOT NULL DEFAULT false,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_roles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_ticket_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ticketId` int NOT NULL,
	`authorName` varchar(200) NOT NULL,
	`authorRole` varchar(30) NOT NULL,
	`content` text NOT NULL,
	`isInternalNote` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employee_ticket_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_tickets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`submittedByUserId` int,
	`submittedByName` varchar(200) NOT NULL,
	`category` varchar(50) NOT NULL,
	`subject` varchar(500) NOT NULL,
	`description` text,
	`priority` varchar(20) NOT NULL DEFAULT 'medium',
	`assignedTo` varchar(200),
	`status` varchar(30) NOT NULL DEFAULT 'submitted',
	`isSensitive` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_tickets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_uploads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurant_slug` varchar(100) NOT NULL,
	`uploaded_by_name` varchar(255) NOT NULL,
	`file_name` varchar(500) NOT NULL,
	`items_updated` int NOT NULL DEFAULT 0,
	`items_created` int NOT NULL DEFAULT 0,
	`total_rows` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventory_uploads_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `item_vendor_aliases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`itemId` int NOT NULL,
	`vendorId` int NOT NULL,
	`vendorItemName` varchar(512),
	`vendorItemCode` varchar(64),
	`isPricedByWeight` boolean NOT NULL DEFAULT false,
	`packSize` varchar(128),
	`vendorCategory` varchar(128),
	`lastMatchedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `item_vendor_aliases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `price_upload_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`vendorId` int NOT NULL,
	`fileName` varchar(256),
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`itemsMatched` int NOT NULL DEFAULT 0,
	`itemsUnmatched` int NOT NULL DEFAULT 0,
	`itemsTotal` int NOT NULL DEFAULT 0,
	`status` enum('pending','confirmed','cancelled') NOT NULL DEFAULT 'pending',
	CONSTRAINT `price_upload_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shift_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`name` varchar(255) NOT NULL,
	`positions` json NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `shift_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `task_request_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskRequestId` int NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`fileName` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `task_request_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `task_request_notes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskRequestId` int NOT NULL,
	`authorName` varchar(200) NOT NULL,
	`content` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `task_request_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `task_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`category` varchar(50) NOT NULL,
	`requesterName` varchar(200),
	`requesterContact` varchar(300),
	`dateReceived` timestamp NOT NULL,
	`priority` varchar(20) NOT NULL DEFAULT 'medium',
	`assignedTo` varchar(200),
	`status` varchar(30) NOT NULL DEFAULT 'new',
	`dueDate` timestamp,
	`description` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `task_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `timecard_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`employeeRoleId` int,
	`restaurantSlug` varchar(50) NOT NULL,
	`shiftDate` timestamp NOT NULL,
	`startTime` varchar(10) NOT NULL,
	`endTime` varchar(10) NOT NULL,
	`hoursWorked` decimal(6,2) NOT NULL,
	`payRate` decimal(8,2) NOT NULL DEFAULT '0.00',
	`totalPay` decimal(10,2) NOT NULL DEFAULT '0.00',
	`clockInAt` timestamp,
	`clockOutAt` timestamp,
	`scanDeviceId` varchar(100),
	`entryMethod` enum('manual','csv_import','nfc_scan','barcode_scan') NOT NULL DEFAULT 'manual',
	`weekStartDate` timestamp NOT NULL,
	`notes` text,
	`importBatchId` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `timecard_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `timecard_imports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(50) NOT NULL,
	`fileName` varchar(500) NOT NULL,
	`weekStartDate` timestamp NOT NULL,
	`weekEndDate` timestamp NOT NULL,
	`totalEmployees` int NOT NULL DEFAULT 0,
	`totalShifts` int NOT NULL DEFAULT 0,
	`totalHours` decimal(8,2) NOT NULL DEFAULT '0.00',
	`importedByName` varchar(200),
	`batchId` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `timecard_imports_id` PRIMARY KEY(`id`),
	CONSTRAINT `timecard_imports_batchId_unique` UNIQUE(`batchId`)
);
--> statement-breakpoint
CREATE TABLE `vendor_contacts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vendorName` varchar(200) NOT NULL,
	`repName` varchar(200),
	`repPhone` varchar(50),
	`repEmail` varchar(200),
	`companyWebsite` varchar(500),
	`accountNumber` varchar(100),
	`deliveryDays` json,
	`notes` text,
	`restaurantSlug` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendor_contacts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wedding_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`weddingId` int NOT NULL,
	`fileType` varchar(30) NOT NULL,
	`fileUrl` text NOT NULL,
	`fileKey` text NOT NULL,
	`fileName` varchar(500),
	`uploadedByName` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `wedding_files_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `wedding_staff_assignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`weddingId` int NOT NULL,
	`employeeId` int NOT NULL,
	`role` varchar(100),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `wedding_staff_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `weddings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`brideName` varchar(200),
	`groomName` varchar(200),
	`weddingDate` timestamp NOT NULL,
	`weddingTime` varchar(20),
	`guestCount` int,
	`contactName` varchar(200),
	`contactPhone` varchar(50),
	`contactEmail` varchar(320),
	`venueName` varchar(255),
	`venueContactName` varchar(200),
	`venuePhone` varchar(50),
	`venueEmail` varchar(320),
	`venueAddress` text,
	`paymentStatus` varchar(30) NOT NULL DEFAULT 'pending',
	`totalAmount` decimal(10,2),
	`depositAmount` decimal(10,2),
	`allergies` text,
	`specialRequests` text,
	`menuDetails` text,
	`pipelineStage` varchar(30) NOT NULL DEFAULT 'inquiry',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `weddings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `sales_data_entries` ADD `entryDate` varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE `shifts` ADD `shiftType` varchar(30) DEFAULT 'mid';--> statement-breakpoint
ALTER TABLE `shifts` ADD `checkoutStatus` varchar(30) DEFAULT 'not_required';--> statement-breakpoint
ALTER TABLE `shifts` ADD `checkoutVerifiedBy` varchar(200);--> statement-breakpoint
ALTER TABLE `shifts` ADD `checkoutVerifiedAt` timestamp;--> statement-breakpoint
ALTER TABLE `sales_data_entries` DROP COLUMN `date`;