import mysql from "mysql2/promise";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error("DATABASE_URL not set"); process.exit(1); }

async function run() {
  const conn = await mysql.createConnection(DATABASE_URL);

  // 1. Checklist Templates
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS checklist_templates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      restaurantSlug VARCHAR(100) NOT NULL,
      name VARCHAR(255) NOT NULL,
      category VARCHAR(100) NOT NULL,
      tasks JSON NOT NULL,
      isActive BOOLEAN NOT NULL DEFAULT true,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ checklist_templates");

  // 2. Checklist Completions
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS checklist_completions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      templateId INT NOT NULL,
      restaurantSlug VARCHAR(100) NOT NULL,
      completedByUserId INT,
      completedByName VARCHAR(200) NOT NULL,
      shiftType VARCHAR(30) NOT NULL,
      taskResults JSON NOT NULL,
      completionPercentage INT NOT NULL DEFAULT 0,
      notes TEXT,
      completedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ checklist_completions");

  // 3. Weddings
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS weddings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      restaurantSlug VARCHAR(100) NOT NULL,
      brideName VARCHAR(200),
      groomName VARCHAR(200),
      weddingDate TIMESTAMP NOT NULL,
      weddingTime VARCHAR(20),
      guestCount INT,
      contactName VARCHAR(200),
      contactPhone VARCHAR(50),
      contactEmail VARCHAR(320),
      venueName VARCHAR(255),
      venueContactName VARCHAR(200),
      venuePhone VARCHAR(50),
      venueEmail VARCHAR(320),
      venueAddress TEXT,
      paymentStatus VARCHAR(30) NOT NULL DEFAULT 'pending',
      totalAmount DECIMAL(10,2),
      depositAmount DECIMAL(10,2),
      allergies TEXT,
      specialRequests TEXT,
      menuDetails TEXT,
      pipelineStage VARCHAR(30) NOT NULL DEFAULT 'inquiry',
      notes TEXT,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ weddings");

  // 4. Wedding Staff Assignments
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS wedding_staff_assignments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      weddingId INT NOT NULL,
      employeeId INT NOT NULL,
      role VARCHAR(100),
      notes TEXT,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ wedding_staff_assignments");

  // 5. Wedding Files
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS wedding_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      weddingId INT NOT NULL,
      fileType VARCHAR(30) NOT NULL,
      fileUrl TEXT NOT NULL,
      fileKey TEXT NOT NULL,
      fileName VARCHAR(500),
      uploadedByName VARCHAR(200),
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ wedding_files");

  // 6. Task Requests
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS task_requests (
      id INT AUTO_INCREMENT PRIMARY KEY,
      restaurantSlug VARCHAR(100) NOT NULL,
      category VARCHAR(50) NOT NULL,
      requesterName VARCHAR(200),
      requesterContact VARCHAR(300),
      dateReceived TIMESTAMP NOT NULL,
      priority VARCHAR(20) NOT NULL DEFAULT 'medium',
      assignedTo VARCHAR(200),
      status VARCHAR(30) NOT NULL DEFAULT 'new',
      dueDate TIMESTAMP NULL,
      description TEXT,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ task_requests");

  // 7. Task Request Notes
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS task_request_notes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      taskRequestId INT NOT NULL,
      authorName VARCHAR(200) NOT NULL,
      content TEXT NOT NULL,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ task_request_notes");

  // 8. Task Request Files
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS task_request_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      taskRequestId INT NOT NULL,
      fileUrl TEXT NOT NULL,
      fileKey TEXT NOT NULL,
      fileName VARCHAR(500),
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ task_request_files");

  // 9. Employee Tickets
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS employee_tickets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      restaurantSlug VARCHAR(100) NOT NULL,
      submittedByUserId INT,
      submittedByName VARCHAR(200) NOT NULL,
      category VARCHAR(50) NOT NULL,
      subject VARCHAR(500) NOT NULL,
      description TEXT,
      priority VARCHAR(20) NOT NULL DEFAULT 'medium',
      assignedTo VARCHAR(200),
      status VARCHAR(30) NOT NULL DEFAULT 'submitted',
      isSensitive BOOLEAN NOT NULL DEFAULT false,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ employee_tickets");

  // 10. Employee Ticket Messages
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS employee_ticket_messages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ticketId INT NOT NULL,
      authorName VARCHAR(200) NOT NULL,
      authorRole VARCHAR(30) NOT NULL,
      content TEXT NOT NULL,
      isInternalNote BOOLEAN NOT NULL DEFAULT false,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ employee_ticket_messages");

  // 11. Shift Templates
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS shift_templates (
      id INT AUTO_INCREMENT PRIMARY KEY,
      restaurantSlug VARCHAR(100) NOT NULL,
      name VARCHAR(255) NOT NULL,
      positions JSON NOT NULL,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ shift_templates");

  // 12. Employee License Files
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS employee_license_files (
      id INT AUTO_INCREMENT PRIMARY KEY,
      employeeId INT NOT NULL,
      credentialId INT,
      fileUrl TEXT NOT NULL,
      fileKey TEXT NOT NULL,
      fileName VARCHAR(500),
      uploadedByName VARCHAR(200),
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log("✓ employee_license_files");

  // 13. Add shiftType and checkoutStatus columns to shifts table
  try {
    await conn.execute(`ALTER TABLE shifts ADD COLUMN shiftType VARCHAR(30) DEFAULT 'mid'`);
    console.log("✓ shifts.shiftType added");
  } catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; console.log("⊘ shifts.shiftType exists"); }

  try {
    await conn.execute(`ALTER TABLE shifts ADD COLUMN checkoutStatus VARCHAR(30) DEFAULT 'not_required'`);
    console.log("✓ shifts.checkoutStatus added");
  } catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; console.log("⊘ shifts.checkoutStatus exists"); }

  try {
    await conn.execute(`ALTER TABLE shifts ADD COLUMN checkoutVerifiedBy VARCHAR(200)`);
    console.log("✓ shifts.checkoutVerifiedBy added");
  } catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; console.log("⊘ shifts.checkoutVerifiedBy exists"); }

  try {
    await conn.execute(`ALTER TABLE shifts ADD COLUMN checkoutVerifiedAt TIMESTAMP NULL`);
    console.log("✓ shifts.checkoutVerifiedAt added");
  } catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; console.log("⊘ shifts.checkoutVerifiedAt exists"); }

  // Seed default shift templates
  const [existing] = await conn.execute(`SELECT COUNT(*) as cnt FROM shift_templates`);
  if (existing[0].cnt === 0) {
    const templates = [
      { slug: "sangrias", name: "Friday Night", positions: [{ role: "Bartender", count: 2 }, { role: "Server", count: 3 }, { role: "Host", count: 1 }, { role: "Busser", count: 1 }] },
      { slug: "sangrias", name: "Saturday Night", positions: [{ role: "Bartender", count: 3 }, { role: "Server", count: 4 }, { role: "Host", count: 1 }, { role: "Busser", count: 2 }] },
      { slug: "sangrias", name: "Weekday Lunch", positions: [{ role: "Bartender", count: 1 }, { role: "Server", count: 2 }, { role: "Host", count: 1 }] },
      { slug: "tipsy-taco", name: "Friday Night", positions: [{ role: "Bartender", count: 2 }, { role: "Server", count: 2 }, { role: "Host", count: 1 }, { role: "Cook", count: 2 }] },
      { slug: "tipsy-taco", name: "Saturday Night", positions: [{ role: "Bartender", count: 2 }, { role: "Server", count: 3 }, { role: "Host", count: 1 }, { role: "Cook", count: 3 }] },
      { slug: "tipsy-taco", name: "Weekday Lunch", positions: [{ role: "Bartender", count: 1 }, { role: "Server", count: 2 }, { role: "Cook", count: 1 }] },
    ];
    for (const t of templates) {
      await conn.execute(`INSERT INTO shift_templates (restaurantSlug, name, positions) VALUES (?, ?, ?)`, [t.slug, t.name, JSON.stringify(t.positions)]);
    }
    console.log("✓ Seeded 6 shift templates");
  }

  // Seed default checklists
  const [existingCL] = await conn.execute(`SELECT COUNT(*) as cnt FROM checklist_templates`);
  if (existingCL[0].cnt === 0) {
    const checklists = [
      {
        slug: "tipsy-taco", name: "Opening Tasks", category: "opening",
        tasks: [
          { id: "o1", label: "Turn on all lights and signage" },
          { id: "o2", label: "Unlock doors and check exterior" },
          { id: "o3", label: "Turn on POS systems and verify connectivity" },
          { id: "o4", label: "Check voicemail and emails" },
          { id: "o5", label: "Verify cash drawers and make change" },
          { id: "o6", label: "Check restrooms — stocked and clean" },
          { id: "o7", label: "Set up host stand with menus and reservation list" },
          { id: "o8", label: "Check daily specials board" },
          { id: "o9", label: "Verify all tables are set and clean" },
          { id: "o10", label: "Check bar — ice, garnishes, glassware ready" },
          { id: "o11", label: "Turn on music at appropriate volume" },
          { id: "o12", label: "Review 86'd items and communicate to staff" },
          { id: "o13", label: "Pre-shift meeting with team" },
          { id: "o14", label: "Check food prep — all stations stocked" },
          { id: "o15", label: "Verify delivery schedule for the day" },
        ]
      },
      {
        slug: "tipsy-taco", name: "Closing Tasks", category: "closing",
        tasks: [
          { id: "c1", label: "Last call announced 30 minutes before close" },
          { id: "c2", label: "Close out all open tabs" },
          { id: "c3", label: "Run end-of-day POS reports" },
          { id: "c4", label: "Count and secure cash drawers" },
          { id: "c5", label: "Clean and sanitize all tables and surfaces" },
          { id: "c6", label: "Sweep and mop all floors" },
          { id: "c7", label: "Clean restrooms — restock supplies" },
          { id: "c8", label: "Break down bar — clean wells, wash tools" },
          { id: "c9", label: "Store all perishable items properly" },
          { id: "c10", label: "Take out trash and recycling" },
          { id: "c11", label: "Turn off all equipment (except refrigeration)" },
          { id: "c12", label: "Lock all doors and windows" },
          { id: "c13", label: "Set alarm system" },
          { id: "c14", label: "Check that all employees have clocked out" },
        ]
      },
      {
        slug: "sangrias", name: "FOH Duties", category: "foh",
        tasks: [
          { id: "f1", label: "Polish all silverware and roll napkins" },
          { id: "f2", label: "Wipe down and sanitize all menus" },
          { id: "f3", label: "Check and refill condiment stations" },
          { id: "f4", label: "Verify table settings — plates, glasses, silverware" },
          { id: "f5", label: "Clean and organize host stand" },
          { id: "f6", label: "Check all booth and chair cushions" },
          { id: "f7", label: "Wipe down windows and glass doors" },
          { id: "f8", label: "Vacuum carpeted areas" },
          { id: "f9", label: "Clean and organize server station" },
          { id: "f10", label: "Restock to-go containers and bags" },
          { id: "f11", label: "Check patio furniture and clean if needed" },
          { id: "f12", label: "Verify music/TV systems working" },
        ]
      },
      {
        slug: "sangrias", name: "Bar Side Work", category: "bar",
        tasks: [
          { id: "b1", label: "Cut all fruit garnishes (limes, lemons, oranges)" },
          { id: "b2", label: "Prep simple syrup and specialty syrups" },
          { id: "b3", label: "Check and refill all juice containers" },
          { id: "b4", label: "Polish all glassware" },
          { id: "b5", label: "Wipe down and organize back bar" },
          { id: "b6", label: "Check CO2 levels on draft system" },
          { id: "b7", label: "Clean beer tap lines (weekly)" },
          { id: "b8", label: "Restock napkins, straws, picks" },
          { id: "b9", label: "Clean bar mats and drain trays" },
          { id: "b10", label: "Inventory check — flag low items" },
          { id: "b11", label: "Clean and sanitize blenders" },
          { id: "b12", label: "Wipe down speed rails" },
          { id: "b13", label: "Empty and clean ice bins" },
          { id: "b14", label: "Clean bar sinks and drains" },
        ]
      },
      {
        slug: "tipsy-taco", name: "Bar Side Work", category: "bar",
        tasks: [
          { id: "tb1", label: "Cut all fruit garnishes (limes, lemons, oranges)" },
          { id: "tb2", label: "Prep simple syrup and specialty syrups" },
          { id: "tb3", label: "Check and refill all juice containers" },
          { id: "tb4", label: "Polish all glassware" },
          { id: "tb5", label: "Wipe down and organize back bar" },
          { id: "tb6", label: "Check CO2 levels on draft system" },
          { id: "tb7", label: "Restock napkins, straws, picks" },
          { id: "tb8", label: "Clean bar mats and drain trays" },
          { id: "tb9", label: "Inventory check — flag low items" },
          { id: "tb10", label: "Clean and sanitize blenders" },
          { id: "tb11", label: "Wipe down speed rails" },
        ]
      },
      {
        slug: "sangrias", name: "Weekly Deep Cleaning", category: "cleaning",
        tasks: [
          { id: "dc1", label: "Deep clean all hood vents and filters" },
          { id: "dc2", label: "Clean behind and under all equipment" },
          { id: "dc3", label: "Degrease all kitchen surfaces" },
          { id: "dc4", label: "Clean walk-in cooler — shelves, walls, floor" },
          { id: "dc5", label: "Clean walk-in freezer" },
          { id: "dc6", label: "Deep clean all ovens and grills" },
          { id: "dc7", label: "Clean and sanitize ice machine" },
          { id: "dc8", label: "Clean all floor drains" },
          { id: "dc9", label: "Wash all walls in kitchen" },
          { id: "dc10", label: "Deep clean restrooms — grout, fixtures, vents" },
          { id: "dc11", label: "Clean light fixtures and ceiling fans" },
          { id: "dc12", label: "Organize dry storage — FIFO check" },
          { id: "dc13", label: "Clean exterior — windows, entrance, patio" },
          { id: "dc14", label: "Sanitize all trash cans" },
        ]
      },
      {
        slug: "tipsy-taco", name: "Weekly Deep Cleaning", category: "cleaning",
        tasks: [
          { id: "tdc1", label: "Deep clean all hood vents and filters" },
          { id: "tdc2", label: "Clean behind and under all equipment" },
          { id: "tdc3", label: "Degrease all kitchen surfaces" },
          { id: "tdc4", label: "Clean walk-in cooler — shelves, walls, floor" },
          { id: "tdc5", label: "Clean walk-in freezer" },
          { id: "tdc6", label: "Deep clean all ovens and grills" },
          { id: "tdc7", label: "Clean and sanitize ice machine" },
          { id: "tdc8", label: "Clean all floor drains" },
          { id: "tdc9", label: "Wash all walls in kitchen" },
          { id: "tdc10", label: "Deep clean restrooms — grout, fixtures, vents" },
          { id: "tdc11", label: "Clean light fixtures and ceiling fans" },
          { id: "tdc12", label: "Organize dry storage — FIFO check" },
        ]
      },
      {
        slug: "sangrias", name: "Manager Daily Tasks", category: "manager",
        tasks: [
          { id: "m1", label: "Review previous day's sales and labor reports" },
          { id: "m2", label: "Check inventory levels and place orders if needed" },
          { id: "m3", label: "Review reservations and event bookings" },
          { id: "m4", label: "Check employee schedule — confirm coverage" },
          { id: "m5", label: "Walk-through inspection of all areas" },
          { id: "m6", label: "Review and respond to online reviews" },
          { id: "m7", label: "Check voicemail and emails" },
          { id: "m8", label: "Verify daily specials with kitchen" },
          { id: "m9", label: "Cash handling — verify banks and deposits" },
          { id: "m10", label: "Address any maintenance issues" },
          { id: "m11", label: "Review food cost and waste reports" },
          { id: "m12", label: "Check compliance — health permits, licenses displayed" },
        ]
      },
      {
        slug: "tipsy-taco", name: "Manager Daily Tasks", category: "manager",
        tasks: [
          { id: "tm1", label: "Review previous day's sales and labor reports" },
          { id: "tm2", label: "Check inventory levels and place orders if needed" },
          { id: "tm3", label: "Review reservations and event bookings" },
          { id: "tm4", label: "Check employee schedule — confirm coverage" },
          { id: "tm5", label: "Walk-through inspection of all areas" },
          { id: "tm6", label: "Review and respond to online reviews" },
          { id: "tm7", label: "Check voicemail and emails" },
          { id: "tm8", label: "Verify daily specials with kitchen" },
          { id: "tm9", label: "Cash handling — verify banks and deposits" },
          { id: "tm10", label: "Address any maintenance issues" },
        ]
      },
      {
        slug: "sangrias", name: "Bar Checklist", category: "bar",
        tasks: [
          { id: "bc1", label: "All bottles faced and organized" },
          { id: "bc2", label: "Speed rail fully stocked" },
          { id: "bc3", label: "All garnishes fresh and prepped" },
          { id: "bc4", label: "Ice bins full" },
          { id: "bc5", label: "Glassware polished and stocked" },
          { id: "bc6", label: "Draft beer lines working — no foam issues" },
          { id: "bc7", label: "All POS stations working" },
          { id: "bc8", label: "Bar towels stocked" },
          { id: "bc9", label: "Cocktail menu specials updated" },
          { id: "bc10", label: "All refrigerators at proper temp" },
          { id: "bc11", label: "Backup liquor accessible" },
          { id: "bc12", label: "Bar sinks clean and draining" },
        ]
      },
      {
        slug: "sangrias", name: "Food Temperature Log", category: "temperature",
        tasks: [
          { id: "t1", label: "Walk-in Cooler", requiresTemp: true },
          { id: "t2", label: "Walk-in Freezer", requiresTemp: true },
          { id: "t3", label: "Prep Line Cooler", requiresTemp: true },
          { id: "t4", label: "Salad/Cold Station", requiresTemp: true },
          { id: "t5", label: "Hot Hold Station 1", requiresTemp: true },
          { id: "t6", label: "Hot Hold Station 2", requiresTemp: true },
          { id: "t7", label: "Grill Surface", requiresTemp: true },
          { id: "t8", label: "Fryer Oil", requiresTemp: true },
          { id: "t9", label: "Bar Cooler", requiresTemp: true },
          { id: "t10", label: "Dessert Cooler", requiresTemp: true },
        ]
      },
      {
        slug: "tipsy-taco", name: "Food Temperature Log", category: "temperature",
        tasks: [
          { id: "tt1", label: "Walk-in Cooler", requiresTemp: true },
          { id: "tt2", label: "Walk-in Freezer", requiresTemp: true },
          { id: "tt3", label: "Prep Line Cooler", requiresTemp: true },
          { id: "tt4", label: "Hot Hold Station", requiresTemp: true },
          { id: "tt5", label: "Grill Surface", requiresTemp: true },
          { id: "tt6", label: "Fryer Oil", requiresTemp: true },
          { id: "tt7", label: "Bar Cooler", requiresTemp: true },
        ]
      },
      {
        slug: "sangrias", name: "Ice Machine Cleaning Log", category: "ice_machine",
        tasks: [
          { id: "ic1", label: "Turn off ice machine and empty all ice" },
          { id: "ic2", label: "Remove and clean all removable parts" },
          { id: "ic3", label: "Apply approved cleaning solution" },
          { id: "ic4", label: "Scrub interior surfaces" },
          { id: "ic5", label: "Rinse thoroughly with clean water" },
          { id: "ic6", label: "Apply sanitizer solution" },
          { id: "ic7", label: "Reassemble all parts" },
          { id: "ic8", label: "Turn machine back on" },
          { id: "ic9", label: "Discard first batch of ice" },
          { id: "ic10", label: "Record date and initials", requiresNote: true },
        ]
      },
      {
        slug: "tipsy-taco", name: "Ice Machine Cleaning Log", category: "ice_machine",
        tasks: [
          { id: "tic1", label: "Turn off ice machine and empty all ice" },
          { id: "tic2", label: "Remove and clean all removable parts" },
          { id: "tic3", label: "Apply approved cleaning solution" },
          { id: "tic4", label: "Scrub interior surfaces" },
          { id: "tic5", label: "Rinse thoroughly with clean water" },
          { id: "tic6", label: "Apply sanitizer solution" },
          { id: "tic7", label: "Reassemble all parts" },
          { id: "tic8", label: "Turn machine back on" },
          { id: "tic9", label: "Discard first batch of ice" },
          { id: "tic10", label: "Record date and initials", requiresNote: true },
        ]
      },
    ];

    for (const cl of checklists) {
      await conn.execute(
        `INSERT INTO checklist_templates (restaurantSlug, name, category, tasks) VALUES (?, ?, ?, ?)`,
        [cl.slug, cl.name, cl.category, JSON.stringify(cl.tasks)]
      );
    }
    console.log("✓ Seeded " + checklists.length + " checklist templates");
  }

  await conn.end();
  console.log("Done!");
}

run().catch(e => { console.error(e); process.exit(1); });
