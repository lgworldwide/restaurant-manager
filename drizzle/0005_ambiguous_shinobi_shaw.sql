CREATE TABLE `employee_availability` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`dayOfWeek` int NOT NULL,
	`startTime` varchar(10) NOT NULL,
	`endTime` varchar(10) NOT NULL,
	`isAvailable` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employee_availability_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_credentials` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`type` varchar(50) NOT NULL,
	`credentialName` varchar(200) NOT NULL,
	`expirationDate` timestamp,
	`issuedDate` timestamp,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employee_credentials_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_health_safety` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`allergies` json NOT NULL DEFAULT ('[]'),
	`healthConditions` json NOT NULL DEFAULT ('[]'),
	`doctorName` varchar(200),
	`doctorPhone` varchar(30),
	`insuranceProvider` varchar(200),
	`policyNumber` varchar(100),
	`groupNumber` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_health_safety_id` PRIMARY KEY(`id`),
	CONSTRAINT `employee_health_safety_employeeId_unique` UNIQUE(`employeeId`)
);
--> statement-breakpoint
CREATE TABLE `employee_sales_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`shiftDate` timestamp NOT NULL,
	`totalSales` decimal(10,2) NOT NULL DEFAULT '0',
	`ticketCount` int NOT NULL DEFAULT 0,
	`guestCount` int NOT NULL DEFAULT 0,
	`source` varchar(20) NOT NULL DEFAULT 'manual',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employee_sales_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(50) NOT NULL,
	`firstName` varchar(100) NOT NULL,
	`lastName` varchar(100) NOT NULL,
	`hireDate` timestamp NOT NULL,
	`role` varchar(50) NOT NULL,
	`phone` varchar(30),
	`emergencyContactName` varchar(200),
	`emergencyContactPhone` varchar(30),
	`photoUrl` text,
	`handbookAgreed` boolean NOT NULL DEFAULT false,
	`handbookSignedDate` timestamp,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employees_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evaluation_criteria` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(50) NOT NULL,
	`category` varchar(100) NOT NULL,
	`name` varchar(300) NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `evaluation_criteria_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evaluation_scores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`evaluationId` int NOT NULL,
	`criteriaId` int NOT NULL,
	`passed` boolean NOT NULL DEFAULT false,
	CONSTRAINT `evaluation_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evaluations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`evaluatorName` varchar(200) NOT NULL,
	`evaluationDate` timestamp NOT NULL,
	`totalScore` int NOT NULL DEFAULT 0,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `evaluations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shift_assignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shiftId` int NOT NULL,
	`employeeId` int NOT NULL,
	`status` varchar(30) NOT NULL DEFAULT 'assigned',
	`assignedBy` varchar(200),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `shift_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shift_swap_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`shiftAssignmentId` int NOT NULL,
	`requestedById` int NOT NULL,
	`targetEmployeeId` int,
	`status` varchar(30) NOT NULL DEFAULT 'pending',
	`reason` text,
	`managerNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `shift_swap_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `shifts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(50) NOT NULL,
	`shiftDate` timestamp NOT NULL,
	`startTime` varchar(10) NOT NULL,
	`endTime` varchar(10) NOT NULL,
	`roleNeeded` varchar(50) NOT NULL,
	`positionsNeeded` int NOT NULL DEFAULT 1,
	`positionsFilled` int NOT NULL DEFAULT 0,
	`isOpen` boolean NOT NULL DEFAULT true,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `shifts_id` PRIMARY KEY(`id`)
);
