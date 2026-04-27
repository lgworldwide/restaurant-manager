CREATE TABLE `cogs_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`weekStartDate` varchar(10) NOT NULL,
	`totalCost` decimal(12,2) NOT NULL,
	`theoreticalUsage` text,
	`actualUsage` text,
	`variancePercentage` decimal(5,2),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cogs_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_counts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`inventoryItemId` int NOT NULL,
	`countedByUserId` int,
	`countDate` timestamp NOT NULL,
	`countedQuantity` decimal(10,2) NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `inventory_counts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `inventory_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`name` varchar(255) NOT NULL,
	`category` varchar(100) NOT NULL,
	`currentStock` decimal(10,2) NOT NULL DEFAULT '0',
	`parLevel` decimal(10,2) NOT NULL,
	`reorderPoint` decimal(10,2) NOT NULL,
	`unitOfMeasure` varchar(50) NOT NULL,
	`preferredVendor` varchar(100),
	`vendorItemCode` varchar(100),
	`lastCountDate` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `inventory_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sales_data_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantSlug` varchar(100) NOT NULL,
	`date` varchar(10) NOT NULL,
	`inventoryItemId` int,
	`itemName` varchar(255),
	`quantitySold` decimal(10,2) NOT NULL,
	`source` varchar(50) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sales_data_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_accounts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(100) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`role` varchar(20) NOT NULL DEFAULT 'employee',
	`employeeId` int,
	`restaurantSlug` varchar(100),
	`displayName` varchar(200) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_accounts_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
CREATE TABLE `vendor_minimum_requirements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vendorId` int NOT NULL,
	`minimumType` varchar(50) NOT NULL,
	`minimumValue` decimal(12,2) NOT NULL,
	`appliesToDeliveryDays` text,
	`appliesToCategories` text,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendor_minimum_requirements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vendor_promotional_deals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vendorId` int NOT NULL,
	`productNames` text NOT NULL,
	`dealDescription` varchar(500) NOT NULL,
	`discountAmount` decimal(10,2),
	`discountPercentage` decimal(5,2),
	`startDate` varchar(10) NOT NULL,
	`endDate` varchar(10) NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendor_promotional_deals_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vendor_rebate_programs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vendorId` int NOT NULL,
	`rebatePercentage` decimal(5,2) NOT NULL,
	`qualifyingMinimumSpend` decimal(12,2) NOT NULL,
	`qualifyingCategories` text,
	`trackingPeriod` varchar(20) NOT NULL,
	`startDate` varchar(10) NOT NULL,
	`endDate` varchar(10),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendor_rebate_programs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vendor_tiered_pricing` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vendorId` int NOT NULL,
	`productName` varchar(255) NOT NULL,
	`tierThresholds` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendor_tiered_pricing_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vendor_volume_incentives` (
	`id` int AUTO_INCREMENT NOT NULL,
	`vendorId` int NOT NULL,
	`productName` varchar(255) NOT NULL,
	`requiredQuantity` decimal(10,2) NOT NULL,
	`requiredUnit` varchar(50) NOT NULL,
	`freeProductReceived` varchar(255) NOT NULL,
	`dealExpirationDate` varchar(10),
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vendor_volume_incentives_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','owner','manager','employee') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `users` ADD `restaurantSlug` varchar(100);--> statement-breakpoint
ALTER TABLE `users` ADD `employeeId` int;