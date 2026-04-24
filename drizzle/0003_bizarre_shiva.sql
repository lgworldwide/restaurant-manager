CREATE TABLE `bar_inventory_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`barItemId` int NOT NULL,
	`countedAt` timestamp NOT NULL DEFAULT (now()),
	`bottleCount` decimal(6,1) NOT NULL,
	`countedBy` varchar(128),
	`notes` text,
	CONSTRAINT `bar_inventory_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bar_recipe_ingredients` (
	`id` int AUTO_INCREMENT NOT NULL,
	`recipeId` int NOT NULL,
	`barItemId` int,
	`ingredientName` varchar(256) NOT NULL,
	`quantityOz` decimal(5,2) NOT NULL,
	`unit` varchar(32) NOT NULL DEFAULT 'oz',
	`notes` text,
	`sortOrder` int NOT NULL DEFAULT 0,
	CONSTRAINT `bar_recipe_ingredients_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bar_recipes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`name` varchar(256) NOT NULL,
	`category` varchar(64),
	`description` text,
	`glassType` varchar(64),
	`isActive` boolean NOT NULL DEFAULT true,
	`toastMenuItemName` varchar(256),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bar_recipes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bar_sales_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`salesSessionId` int NOT NULL,
	`restaurantId` int NOT NULL,
	`toastMenuItemName` varchar(256) NOT NULL,
	`quantitySold` int NOT NULL,
	`recipeId` int,
	`expectedOzConsumed` decimal(8,2),
	CONSTRAINT `bar_sales_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bar_sales_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`sourceFile` varchar(256),
	`uploadedAt` timestamp NOT NULL DEFAULT (now()),
	`notes` text,
	CONSTRAINT `bar_sales_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `bar_variance_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`restaurantId` int NOT NULL,
	`salesSessionId` int NOT NULL,
	`barItemId` int NOT NULL,
	`periodStart` timestamp NOT NULL,
	`periodEnd` timestamp NOT NULL,
	`openingBottleCount` decimal(6,1),
	`closingBottleCount` decimal(6,1),
	`bottlesReceived` decimal(6,1) DEFAULT '0',
	`actualOzConsumed` decimal(8,2),
	`expectedOzConsumed` decimal(8,2),
	`varianceOz` decimal(8,2),
	`variancePct` decimal(6,2),
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `bar_variance_reports_id` PRIMARY KEY(`id`)
);
