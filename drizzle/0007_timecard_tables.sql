-- Time Cards migration
-- employee_roles: maps an employee to a role with a pay rate
CREATE TABLE IF NOT EXISTS `employee_roles` (
  `id` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
  `employeeId` int NOT NULL,
  `restaurantSlug` varchar(50) NOT NULL,
  `roleName` varchar(80) NOT NULL,
  `payRate` decimal(8,2) NOT NULL DEFAULT '0.00',
  `isDefault` boolean NOT NULL DEFAULT false,
  `isActive` boolean NOT NULL DEFAULT true,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP
);

-- timecard_entries: one row per shift worked
CREATE TABLE IF NOT EXISTS `timecard_entries` (
  `id` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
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
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP
);

-- timecard_imports: audit log for CSV uploads
CREATE TABLE IF NOT EXISTS `timecard_imports` (
  `id` int AUTO_INCREMENT PRIMARY KEY NOT NULL,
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
  UNIQUE KEY `timecard_imports_batchId_unique` (`batchId`)
);
