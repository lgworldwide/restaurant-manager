import mysql from "mysql2/promise";

const url = process.env.DATABASE_URL;
const conn = await mysql.createConnection(url);

const sqls = [
  `CREATE TABLE IF NOT EXISTS employees (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(50) NOT NULL,
    firstName VARCHAR(100) NOT NULL,
    lastName VARCHAR(100) NOT NULL,
    hireDate TIMESTAMP NOT NULL,
    role VARCHAR(50) NOT NULL,
    phone VARCHAR(30),
    emergencyContactName VARCHAR(200),
    emergencyContactPhone VARCHAR(30),
    photoUrl TEXT,
    handbookAgreed BOOLEAN NOT NULL DEFAULT false,
    handbookSignedDate TIMESTAMP NULL,
    isActive BOOLEAN NOT NULL DEFAULT true,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_emp_restaurant (restaurantSlug),
    INDEX idx_emp_active (isActive)
  )`,
  `CREATE TABLE IF NOT EXISTS employee_credentials (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employeeId INT NOT NULL,
    type VARCHAR(50) NOT NULL,
    credentialName VARCHAR(200) NOT NULL,
    expirationDate TIMESTAMP NULL,
    issuedDate TIMESTAMP NULL,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cred_employee (employeeId)
  )`,
  `CREATE TABLE IF NOT EXISTS evaluation_criteria (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(50) NOT NULL,
    category VARCHAR(100) NOT NULL,
    name VARCHAR(300) NOT NULL,
    sortOrder INT NOT NULL DEFAULT 0,
    isActive BOOLEAN NOT NULL DEFAULT true,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_criteria_restaurant (restaurantSlug)
  )`,
  `CREATE TABLE IF NOT EXISTS evaluations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employeeId INT NOT NULL,
    evaluatorName VARCHAR(200) NOT NULL,
    evaluationDate TIMESTAMP NOT NULL,
    totalScore INT NOT NULL DEFAULT 0,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_eval_employee (employeeId)
  )`,
  `CREATE TABLE IF NOT EXISTS evaluation_scores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    evaluationId INT NOT NULL,
    criteriaId INT NOT NULL,
    passed BOOLEAN NOT NULL DEFAULT false,
    INDEX idx_score_eval (evaluationId),
    INDEX idx_score_criteria (criteriaId)
  )`,
  `CREATE TABLE IF NOT EXISTS employee_sales_metrics (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employeeId INT NOT NULL,
    shiftDate TIMESTAMP NOT NULL,
    totalSales DECIMAL(10,2) NOT NULL DEFAULT 0,
    ticketCount INT NOT NULL DEFAULT 0,
    guestCount INT NOT NULL DEFAULT 0,
    source VARCHAR(20) NOT NULL DEFAULT 'manual',
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sales_employee (employeeId),
    INDEX idx_sales_date (shiftDate)
  )`
];

for (const sql of sqls) {
  const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
  await conn.execute(sql);
  console.log(`✓ Created table: ${tableName}`);
}

const shiftSqls = [
  `CREATE TABLE IF NOT EXISTS shifts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    restaurantSlug VARCHAR(50) NOT NULL,
    shiftDate TIMESTAMP NOT NULL,
    startTime VARCHAR(10) NOT NULL,
    endTime VARCHAR(10) NOT NULL,
    roleNeeded VARCHAR(50) NOT NULL,
    positionsNeeded INT NOT NULL DEFAULT 1,
    positionsFilled INT NOT NULL DEFAULT 0,
    isOpen BOOLEAN NOT NULL DEFAULT true,
    notes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_shift_restaurant (restaurantSlug),
    INDEX idx_shift_date (shiftDate)
  )`,
  `CREATE TABLE IF NOT EXISTS shift_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    shiftId INT NOT NULL,
    employeeId INT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'assigned',
    assignedBy VARCHAR(200),
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_assign_shift (shiftId),
    INDEX idx_assign_employee (employeeId)
  )`,
  `CREATE TABLE IF NOT EXISTS employee_availability (
    id INT AUTO_INCREMENT PRIMARY KEY,
    employeeId INT NOT NULL,
    dayOfWeek INT NOT NULL,
    startTime VARCHAR(10) NOT NULL,
    endTime VARCHAR(10) NOT NULL,
    isAvailable BOOLEAN NOT NULL DEFAULT true,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_avail_employee (employeeId)
  )`,
  `CREATE TABLE IF NOT EXISTS shift_swap_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    shiftAssignmentId INT NOT NULL,
    requestedById INT NOT NULL,
    targetEmployeeId INT,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    reason TEXT,
    managerNotes TEXT,
    createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_swap_assignment (shiftAssignmentId)
  )`
];

for (const sql of shiftSqls) {
  const tableName = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/)?.[1];
  await conn.execute(sql);
  console.log(`✓ Created table: ${tableName}`);
}

await conn.end();
console.log("\\nAll employee management + shift scheduling tables created successfully.");
