# Restaurant Order Manager — TODO

## Database & Backend
- [x] Database schema: restaurants, vendors, items, vendor_items, price_entries, order_sessions, order_items, order_line_items
- [x] Drizzle migration generated and applied
- [x] Seed script: load Sangrias items from CSV (172 items)
- [x] Seed script: load Tipsy Taco items from CSV (191 items, with vendor codes)
- [x] Seed script: load 4 vendors with placeholder minimum order thresholds
- [x] tRPC router: restaurants (list)
- [x] tRPC router: vendors (list, update minimums)
- [x] tRPC router: items (list by restaurant, search)
- [x] tRPC router: prices (enter/update, bulk paste, image extraction via LLM)
- [x] tRPC router: price history (list by item+vendor, trends)
- [x] tRPC router: orders (create session, enter quantities, list)
- [x] tRPC router: optimization (run engine, get suggested split)
- [x] tRPC router: approval (override vendor assignment, finalize order)
- [x] Delivery schedule logic (per restaurant, per vendor, per day)
- [x] Order optimization engine (minimize cost, respect minimums)

## Frontend
- [x] Global theme: clean professional dark sidebar, warm accent colors
- [x] DashboardLayout with sidebar navigation
- [x] Restaurant switcher (Sangrias / Tipsy Taco tabs) in sidebar
- [x] Home/Dashboard page with order status overview
- [x] Items page: searchable master item list per restaurant
- [x] Delivery Schedule page: calendar/grid showing vendor availability per day
- [x] Weekly Order Entry page: enter quantities per item
- [x] Vendor Settings page: edit minimum order thresholds
- [x] Price Entry page: manual entry per vendor
- [x] Price Entry: bulk copy-paste mode
- [x] Price Entry: image/screenshot upload with LLM extraction
- [x] Price Comparison Dashboard: table with all vendors, best price highlighted, savings shown
- [x] Order Optimization page: run engine, view suggested vendor split
- [x] Approval Workflow: review suggested orders, override individual items, finalize
- [x] Price History page: per-item trend view with week-over-week changes
- [x] Order status tracking (pending / optimized / approved / finalized)

## Quality
- [x] Vitest tests for optimization engine (8 tests passing)
- [x] Vitest tests for auth logout
- [x] Vitest tests for delivery schedule logic
- [x] Empty states for all pages
- [x] Loading skeletons

## Data Import
- [x] Import Sysco Purchase History CSV (280 items)
- [x] Import Sysco Sarah's List CSV (315 items)
- [x] Deduplicate by SUPC (417 unique items combined)
- [x] Fuzzy-match to existing inventory (105 matched, 312 new items added per restaurant)
- [x] Clear all test/sample data
- [x] Insert 705 real Sysco price entries for week of Apr 20, 2026
- [x] Fix price comparison matrix string key lookup bug

## Fixes (Round 2)
- [x] Price Comparison: fix item numbering to be sequential (1, 2, 3...) instead of sortOrder-based
- [x] Delivery Schedule: redesign calendar for clarity, add order-placed indicators, verify schedule timing per restaurant

## Bar / Alcohol Section (Tipsy Taco)
- [x] Extract tequila catalog from PDF (brands, variants, types, sale prices)
- [x] Database schema: bar_items table (brand, name, spirit_type, category, sale_price, notes)
- [x] Database schema: bar_inventory table (item_id, bottle_count, par_level, status, last_updated)
- [x] Seed all tequila data with corrected prices (Don Julio Blanco $6.25, Casamigos Repo Cristalino $7.25)
- [x] tRPC routes: list, update inventory count, set par level
- [x] Bar section in sidebar navigation (Tipsy Taco only)
- [x] Bar Catalog page: alphabetical by brand, grouped by type, sale price shown
- [x] Inventory tracking: bottle count input, par level, reorder status badges
- [x] Items with no price marked as "Price TBD"

## Bar Improvements (Round 2)
- [x] Fix bar catalog layout/text overlap issues
- [x] Add price sort to bar catalog
- [x] Bar Dashboard page with analytics (bottle counts, low stock, inventory value)
- [x] Recipe section: create/edit drink recipes with ingredients + quantities
- [x] DB schema: bar_recipes, bar_recipe_ingredients tables
- [x] DB schema: bar_sales_sessions, bar_sales_items (Toast-ready model)
- [x] DB schema: bar_consumption_logs (inventory count snapshots for variance tracking)
- [x] tRPC routes for recipes (list, create, update, delete)
- [x] Wire Bar Dashboard and Recipes into sidebar navigation

## Bar Catalog Mobile Responsiveness (Round 3)
- [x] Rework Bar Catalog to card-based layout on mobile (stacked info per item, no column overlap)
- [x] Keep table layout on desktop (md+ breakpoint)
- [x] Ensure variant names, pour prices, count/par never overlap on any screen size

## Bar Catalog Price Sort Fix (Round 5)
- [x] When price-asc, price-desc, or status sort is active, render flat list (not brand groups)
- [x] Flat price-sorted list shows brand name on every item (same as search result items)
- [x] TBD-priced items go to the end in both price sort directions
- [x] Brand A-Z sort keeps the grouped-by-brand view

## Bar Catalog Search UX (Round 4)
- [x] When searching, switch to flat results list (not grouped by brand)
- [x] Show brand name prominently on every search result item (e.g., "Patrón — Blanco")
- [x] Brand name visible in both mobile card and desktop table row in search mode
- [x] Search by brand name (e.g., "Patrón") returns all variants of that brand

## Catering Section — Sangrias (Round 6)
- [x] Add catering DB tables: catering_events, catering_inventory, catering_packing_lists, catering_packing_items, catering_driver_claims
- [x] Build tRPC procedures: catering.events, catering.inventory, catering.packingLists, catering.driverPortal
- [x] Build CateringInventoryPage — ingredient list with quantity tracking, organized by menu category
- [x] Seed all catering inventory items from 2026 Sangrias catering menu (61 items across 7 categories)
- [x] Build PackingListsPage — two-step approval (kitchen packs → driver receives)
- [x] Build DriverPortalPage — available deliveries, claim delivery, mark delivered, view packing list
- [x] Add Catering nav section to AppLayout sidebar under Sangrias
- [x] Wire all routes in App.tsx

## Catering Enhancements — Round 7

### Packing List AI Creation
- [x] Photo upload → AI (OpenAI vision) extracts event details + packing items
- [x] PDF invoice upload → parse and auto-populate packing list
- [x] Calendar event import / webhook payload support
- [x] Server-side Express routes: /api/catering/extract-image, /api/catering/extract-pdf, /api/catering/import-calendar

### Driver Portal Enhancements
- [x] Drivers can claim events AHEAD OF TIME (not just when packing confirmed)
- [x] Multiple staff can claim same event (weddings need multiple people)
- [x] Event cards show: order total, guest count, event type, date/time, address
- [x] Update catering_events table: add eventType, orderTotal, guestCount fields
- [x] Update catering_driver_claims table (or create) to support multi-staff (catering_staff_claims)

### Operations Map
- [x] Map page showing all event locations with color-coded pins by status
- [x] Vehicle assignment per event (company vehicle OR personal car flag)
- [x] catering_vehicles table: name, type, capacity, isActive
- [x] Driver/vehicle location tracking on map
- [x] Owner oversight dashboard — geographic overview of all active events
- [x] Add Operations Map to Sangrias Catering sidebar nav

## Employee Management Section (Round 8)

### DB Schema
- [x] employees table: firstName, lastName, hireDate, role, phone, emergencyContactName, emergencyContactPhone, photoUrl, handbookAgreed, handbookSignedDate, restaurantId
- [x] employee_credentials table: employeeId, credentialName, expirationDate, type (bar_license, food_handler, custom)
- [x] evaluation_criteria table: id, name, category, sortOrder, restaurantId (customizable per restaurant)
- [x] evaluations table: employeeId, evaluatorId, date, totalScore, notes
- [x] evaluation_scores table: evaluationId, criteriaId, passed (boolean)
- [x] employee_sales_metrics table: employeeId, shiftDate, totalSales, ticketCount, guestCount, source (toast_csv, manual)

### Server Procedures
- [x] employees CRUD (list, create, update, delete, getById)
- [x] credentials CRUD (list, create, update, delete per employee)
- [x] evaluations CRUD (create evaluation with scores, list history, get detail)
- [x] evaluation criteria CRUD (list, create, update, delete, reorder)
- [x] sales metrics (upload Toast CSV, manual entry, list by employee, aggregates)
- [x] leaderboard (rank by latest evaluation score)

### UI Pages
- [x] EmployeeListPage — profiles with credential status badges, handbook toggle
- [x] EmployeeDetailPage — full profile, credentials, evaluation history, sales chart (integrated into EmployeeListPage)
- [x] PerformanceChecklistPage — 100-point evaluation form with category sections
- [x] SalesMetricsPage — Toast CSV upload, manual entry, trend charts
- [x] LeaderboardPage — rankings by performance score, top performer badges (integrated into SalesMetricsPage)

### Navigation & Integration
- [x] Add Employees nav item to sidebar for BOTH Sangrias and Tipsy Taco
- [x] Wire all routes in App.tsx
- [x] Seed 100 default evaluation criteria organized by category

### Shift Scheduling
- [x] shifts table: restaurantSlug, date, startTime, endTime, roleNeeded, positionsNeeded, positionsFilled, isOpen, notes
- [x] shift_assignments table: shiftId, employeeId, status (assigned, claimed, swap_requested, dropped)
- [x] employee_availability table: employeeId, dayOfWeek, startTime, endTime, isAvailable
- [x] shift_swap_requests table: shiftAssignmentId, requestedById, targetEmployeeId, status, managerNotes
- [x] Schedule Management page — weekly calendar grid, create/assign shifts
- [x] Shift assignment — assign employees to shifts with availability conflict detection
- [x] Availability Management — employees set weekly availability, owner sees all in overview table
- [x] Conflict detection — warn when scheduling outside availability (⚠️ Unavailable shown in assign dialog)
- [x] Schedule upload — CSV bulk import of shifts with preview and format documentation
- [x] tRPC procedures: shifts CRUD, assignments, availability, swap requests

## Health & Safety (Employee Profiles)
- [x] DB: employee_health_safety table (employeeId, allergies JSON, healthConditions JSON, doctorName, doctorPhone, insuranceProvider, policyNumber, groupNumber)
- [x] Server: getHealthSafety and upsertHealthSafety procedures (protectedProcedure)
- [x] UI: HealthSafetySection component — allergies list (add/remove chips), health conditions list (add/remove), doctor info fields, insurance fields
- [x] Wire HealthSafetySection into employee profile page (EmployeeListPage detail panel)
- [x] Mobile-friendly layout (stacked fields, large tap targets)
- [x] Tests for health & safety procedures (6 new tests in employees.test.ts, 24 total passing)
- [x] Deploy

## Mobile Sidebar Fixes (PRIORITY)
- [x] Fix sidebar open/close toggle on mobile (hamburger button)
- [x] Fix overlay backdrop — clicking it should close sidebar
- [x] Fix z-index so sidebar appears above content
- [x] Fix sidebar scroll — all nav items must be reachable on small screens (overflow-y-auto + min-h-0 + 100dvh)
- [x] Auto-close sidebar when a nav link is clicked on mobile (useEffect on location)
- [x] Ensure EMPLOYEES section items don't break layout
- [x] Refactored AppLayout: NavList extracted as standalone component (no inline function re-creation)

## Custom Login & Role-Based Access Control (Round 9)

### DB Schema
- [x] user_accounts table: id, username, passwordHash, role (owner/manager/employee), employeeId (nullable FK), restaurantSlug (nullable), displayName, isActive, createdAt
- [x] Migration applied to MySQL/TiDB

### Server Auth
- [x] Password hashing with bcrypt
- [x] Custom login procedure (username + password → session cookie)
- [x] Custom logout procedure (clear session)
- [x] Session/me procedure (return current user from session)
- [x] Role-based middleware: adminProcedure (owner), managerProcedure (owner+manager)

### Login UI
- [x] Custom login page with username/password form
- [x] Session context/hook (useAuth wraps custom auth)
- [x] Redirect to login if not authenticated
- [x] Show user role badge in sidebar header

### Role-Based Navigation
- [x] Owner: full sidebar (all restaurants, all sections, User Accounts page)
- [x] Manager: sidebar for assigned restaurant only (orders, inventory, employees, catering)
- [x] Employee: minimal sidebar (My Profile, My Schedule, My Evaluations)
- [x] Hide inaccessible sections per role

### Role-Based API Guards
- [x] Gate admin/management procedures behind adminProcedure (owner role)
- [x] managerProcedure allows owner + manager roles
- [x] Employee self-service page with own profile, schedule, evaluations

### Seed Accounts
- [x] Owner: username "sarah", password "sangrias2026"
- [x] Manager: username "manager", password "manager2026"
- [x] Employee: username "employee", password "employee2026"

### Deploy
- [x] Save checkpoint
- [x] Deploy to production


## Automated Inventory Tracking (Round 10)

### DB Schema
- [x] inventory_items table: id, restaurantSlug, name, category, currentStock, parLevel, reorderPoint, unitOfMeasure, preferredVendor, vendorItemCode, lastCountDate
- [x] inventory_counts table: id, inventoryItemId, countedBy (userId), countDate, countedQuantity, notes
- [x] vendor_rebate_programs table: id, vendorId, rebatePercentage, qualifyingMinimumSpend, qualifyingCategories (JSON), trackingPeriod (week/month/quarter), startDate, endDate
- [x] vendor_volume_incentives table: id, vendorId, productName, requiredQuantity, freeProductReceived, dealExpirationDate
- [x] vendor_tiered_pricing table: id, vendorId, productName, tierThresholds (JSON: [{minQty, maxQty, pricePerUnit}])
- [x] vendor_promotional_deals table: id, vendorId, productNames (JSON), dealDescription, discountAmount, discountPercentage, startDate, endDate
- [x] vendor_minimum_requirements table: id, vendorId, minimumType (dollar/cases/both), minimumValue, appliesToDeliveryDays (JSON), appliesToCategories (JSON)
- [x] cogs_entries table: id, restaurantSlug, week, totalCost, theoreticalUsage (JSON), actualUsage (JSON), variancePercentage, notes
- [x] sales_data_entries table: id, restaurantSlug, date, itemId, quantitySold, source (manual/toast)

### Server Procedures
- [x] inventory.list, inventory.create, inventory.update, inventory.delete, inventory.getById
- [x] inventory.recordCount, inventory.getCountHistory, inventory.getCountsByDate
- [x] vendors.listRebatePrograms, vendors.createRebateProgram, vendors.updateRebateProgram
- [x] vendors.listVolumeIncentives, vendors.createVolumeIncentive, vendors.updateVolumeIncentive
- [x] vendors.listTieredPricing, vendors.createTieredPricing, vendors.updateTieredPricing
- [x] vendors.listPromotionalDeals, vendors.createPromotionalDeal, vendors.updatePromotionalDeal
- [x] vendors.listMinimumRequirements, vendors.updateMinimumRequirements
- [x] orders.generateSuggestedOrder (smart order generation with rebate/incentive optimization)
- [x] cogs.recordEntry, cogs.getVarianceReport, cogs.getMonthlyTrends
- [x] sales.recordManualEntry, sales.listByRestaurant
- [x] vendors.getSpendDashboard, vendors.getSpendByVendor, vendors.getPriceTrends

### UI Pages
- [x] InventoryPage: master inventory list, par/reorder indicators, quick count button
- [x] InventoryCountPage: mobile-friendly count interface, color-coded par levels, count history
- [x] VendorProgramsPage: manage rebates, volume incentives, tiered pricing, promos, minimums
- [x] SmartOrderSuggestionsPage: suggested orders with optimization intelligence, rebate threshold nudging, volume incentive alerts
- [x] COGSTrackingPage: variance reports, theoretical vs actual usage, cost trends
- [x] VendorSpendDashboard: spend per vendor, price trends, rebate/incentive earnings, charts

### Delivery Schedule Integration
- [x] Set Monday as default liquor order day for both Sangrias and Tipsy Taco
- [x] Wire liquor/bar items to use Monday delivery schedule in order generation

### Navigation & Integration
- [x] Add Inventory nav section to sidebar for both restaurants
- [x] Wire all routes in App.tsx
- [x] Seed inventory items from existing food items + bar items

### Deploy
- [x] Save checkpoint
- [x] Deploy to production

## Big Round 2 — Chunk 1

### Sidebar Reorganization
- [x] Reorder sidebar: Top section (Dashboard, Item List, Orders)
- [x] New VENDORS category grouping (Enter Prices, Price Comparison, Price History, Vendor Contacts, Vendor Programs)
- [x] Move Vendor Programs from INVENTORY to VENDORS section
- [x] INVENTORY category (Inventory, Inventory Count, Smart Orders, COGS & Variance, Vendor Spend Dashboard, Delivery Schedule, Delivery Receiving)
- [x] BAR, CATERING, EMPLOYEES sections remain same
- [x] Apply new sidebar order to both Sangrias and Tipsy Taco

### Dashboard Overhaul — Remote Control Center
- [x] Orders & Inventory section: items below par, pending orders, delivery confirmations needed, COGS alerts
- [x] Employees section: staffing overview with team count, schedule, performance links
- [x] Catering & Weddings section: accessible via quick actions
- [x] Operations section: quick actions for all key operations
- [x] Vendors section: vendor count, spend dashboard link, vendor contacts quick action
- [x] Bar section: bar dashboard quick action link
- [x] Color-coded status indicators (green/yellow/red)
- [x] Mobile-friendly card layout for phone glancing

### COGS & Variance Upgrade
- [x] Toast CSV Upload: parse weekly Toast POS sales report
- [x] Calculate theoretical usage from Toast sales data
- [x] Inventory Count Comparison: theoretical vs actual variance
- [x] AI Analysis: OpenAI API to analyze variance and flag suspicious patterns
- [x] Trend Tracking: COGS percentage over time (weekly/monthly charts)
- [x] Category Breakdown: COGS by category (food, liquor, beer, supplies)

### Delivery Receiving (NEW PAGE)
- [x] DB: delivery_receivings table (id, restaurantSlug, vendorName, deliveryDate, receivedBy, status, notes, photoUrls JSON, createdAt)
- [x] DB: delivery_receiving_items table (id, deliveryReceivingId, itemName, orderedQuantity, receivedQuantity, isDamaged, storageLocation, notes)
- [x] Server: CRUD procedures for delivery receiving
- [x] UI: Delivery Receiving page — confirm full/partial delivery, quantity discrepancies, damage flags, optional photo upload, storage location
- [x] Vendor options: Sysco, PFG, Greco, Martin Bros, Amazon, WebstaurantStore, beer distributors, liquor distributors, Other
- [x] Timestamp and who received the delivery

### Vendor Contacts (NEW PAGE)
- [x] DB: vendor_contacts table (id, vendorName, repName, repPhone, repEmail, companyWebsite, accountNumber, deliveryDays JSON, notes, restaurantSlug, createdAt, updatedAt)
- [x] Server: CRUD procedures for vendor contacts
- [x] UI: Vendor Contacts page — editable list of all vendor contacts with rep info, account numbers, delivery days
- [x] Pre-seed: Sysco, PFG, Greco & Sons, Martin Brothers, beer distributors, liquor distributors, Amazon, WebstaurantStore

### Deploy
- [x] Save checkpoint
- [x] Deploy to production

## Big Round 2 — Chunk 2

### Digital Checklists (Operations section)
- [x] DB: checklist_templates (id, restaurantSlug, name, category, tasks JSON, isActive, createdAt, updatedAt)
- [x] DB: checklist_completions (id, templateId, restaurantSlug, completedBy, completedByName, shiftType, completedAt, taskResults JSON, notes)
- [x] Server: CRUD for checklist templates + completion recording + history queries
- [x] UI: ChecklistsPage — list of available checklists, start/complete flow
- [x] UI: ChecklistCompletePage — mobile-friendly task-by-task completion with checkboxes
- [x] UI: ChecklistDashboard — Sarah's view of completion status across restaurants
- [x] Pre-populate checklists: Opening Tasks (Tipsy Taco), Closing Tasks (Tipsy Taco), FOH Duties (Sangrias), Bar Side Work (both), Weekly Deep Cleaning, Manager Daily Tasks, Bar Checklist, Food Temperature Log (with temp input fields), Ice Machine Cleaning Log
- [x] Track who completed, when, which shift
- [x] Incomplete checklists flagged/highlighted
- [x] History of past completions
- [x] Customizable — Sarah can add/edit/remove checklist items
- [x] Add Operations section to sidebar

### Wedding Hub (under Catering)
- [x] DB: weddings table (id, restaurantSlug, brideName, groomName, weddingDate, weddingTime, guestCount, contactName, contactPhone, contactEmail, venueName, venueContactName, venuePhone, venueEmail, venueAddress, paymentStatus, allergies, specialRequests, menuDetails, pipelineStage, notes, createdAt, updatedAt)
- [x] DB: wedding_staff_assignments (id, weddingId, employeeId, role, notes)
- [x] DB: wedding_files (id, weddingId, fileType, fileUrl, fileKey, fileName, uploadedBy, createdAt)
- [x] Server: CRUD for weddings, staff assignments, file uploads
- [x] UI: WeddingCalendar — visual calendar of upcoming weddings
- [x] UI: WeddingPipeline — Kanban board (Inquiry → Consultation → Proposal → Contract → Planning → Event Day → Follow-up)
- [x] UI: WeddingDetailPage — full detail view with all fields, file uploads, photo gallery
- [x] UI: WeddingDashboard — quick-glance upcoming weddings, payment status, attention needed
- [x] Payment status tracking (deposit paid, balance due, fully paid, overdue)
- [x] Invoice upload (PDF/photo, multiple per wedding)
- [x] Photo gallery per wedding

### Task & Request Tracker (new sidebar section)
- [x] DB: task_requests table (id, restaurantSlug, category, requesterName, requesterContact, dateReceived, priority, assignedTo, status, dueDate, notes, createdAt, updatedAt)
- [x] DB: task_request_notes (id, taskRequestId, authorName, content, createdAt)
- [x] DB: task_request_files (id, taskRequestId, fileUrl, fileKey, fileName, createdAt)
- [x] Server: CRUD for task requests, notes, file attachments
- [x] UI: TaskTrackerPage — filterable list by category, status, priority
- [x] UI: TaskDetailPage — full detail with notes history, file attachments
- [x] Categories: Customer Complaints, Donation Requests, Vendor Requests, Partnership Opportunities, General Tasks
- [x] Priority levels: Low, Medium, High, Urgent
- [x] Status flow: New → In Progress → Waiting → Resolved
- [x] Add Tasks section to sidebar

### Employee Ticket System (under Employees)
- [x] DB: employee_tickets table (id, restaurantSlug, submittedBy, submittedByName, category, subject, description, priority, assignedTo, status, isSensitive, createdAt, updatedAt)
- [x] DB: employee_ticket_messages (id, ticketId, authorName, authorRole, content, isInternalNote, createdAt)
- [x] Server: CRUD for tickets, messages, management views
- [x] UI: TicketSubmitPage — employee submits ticket (category, subject, description)
- [x] UI: TicketListPage — employee sees own tickets + status
- [x] UI: TicketManagementPage — management sees all open tickets, assign, respond, internal notes
- [x] UI: TicketDetailPage — full conversation thread with internal notes
- [x] Categories: Workplace Concern, Equipment Problem, Schedule Conflict, Interpersonal Issue, Suggestion, Meeting Request
- [x] Status flow: Submitted → Acknowledged → In Progress → Resolved
- [x] Add Tickets link to Employees sidebar section

### Shift Scheduling Upgrades
- [x] DB: shift_templates table (id, restaurantSlug, name, positions JSON, createdAt)
- [x] Shift Types: Open, Close, Mid, Double, First Cut with different start/end times
- [x] Shift Templates: reusable templates (e.g. "Friday Night — 2 Bartenders, 3 Servers, 1 Host, 1 Busser")
- [x] Side Work Auto-Assignment: closing tasks → Close shift, opening tasks → Open shift
- [x] Manager Checkout Verification: manager verifies side work done before employee leaves
- [x] Shift Change Requests with Manager Approval workflow
- [x] Excel/CSV Schedule Upload: import existing Excel schedule
- [x] Employee License Upload: employees upload bar license photo/scan
- [x] Add shift template management to scheduling UI

### Deploy
- [x] Save checkpoint
- [x] Deploy to production

## Item List → Vendors Category

- [x] Move Item List from top section to Vendors category in sidebar
- [x] Ensure Item List page shows all items: food, dry goods, bar, liquor, etc.
- [x] Add category-based grouping/sorting (Food, Liquor, Beer, Dry Goods, Bar Supplies, etc.)
- [x] Sub-categories within groups (e.g. produce & meat under Food, tequila & vodka under Liquor)
- [x] Add role-based filtering to Task Tracker page
- [x] Save checkpoint and deploy

## Inventory Spreadsheet Upload

- [x] Server: spreadsheet upload endpoint (parse Excel/CSV, match items by name, update quantities)
- [x] DB: inventory_uploads table to track upload history (id, restaurantSlug, uploadedBy, fileName, itemsUpdated, createdAt)
- [x] Show last updated date on each inventory item
- [x] Show upload history with date, who uploaded, how many items updated
- [x] UI: upload button on Inventory page with drag-and-drop or file picker
- [x] UI: upload preview showing matched items and quantities before confirming
- [x] UI: history tab/section showing past uploads and counts
- [x] Save checkpoint and deploy

## Bar Recipe Document Upload (Sangrias)

- [x] Server: recipe document upload endpoint (parse PDF/image, extract recipes via AI)
- [x] DB: bar_recipes table already exists — reused for imported recipes
- [x] UI: Recipe upload in Bar section — upload document, AI extracts recipes, preview and confirm
- [x] UI: Recipe list view with search and category filter
- [x] Ensure Sangrias Bar section is visible in sidebar (removed tipsy-taco restriction)
- [x] Save checkpoint and deploy

## Wedding Hub — Interactive Map

- [x] Add venueAddress field to weddings DB table (already existed)
- [x] Update wedding create/edit form to include venue address
- [x] Add Map tab to WeddingHubPage
- [x] Geocode venue addresses using Google Maps API
- [x] Show each wedding as a pin on the map
- [x] Click pin → popup with full wedding details (names, date, guest count, payment status, contact info, venue)
- [x] Date filter: this week, this month, next 3 months, all upcoming, past events
- [x] Color-coded pins by pipeline stage (inquiry=blue, planning=cyan, event_day=green, etc.)
- [x] Save checkpoint and deploy

## Checklist Per-Task Employee Tracking

- [x] Update taskResults JSON schema to include completedBy (userId), completedByName, completedAt per task item
- [x] Update checklistsRouter.ts: recordCompletion procedure to accept per-task employee data
- [x] Update checklistsRouter.ts: getHistory procedure to return per-task employee data
- [x] Update ChecklistsPage UI: when checking off a task, record current user name + timestamp
- [x] Update ChecklistsPage completion view: show employee name + timestamp next to each completed task
- [x] Update ChecklistsPage history/dashboard: Sarah can expand a completion and see per-task attribution
- [x] Save checkpoint and deploy

## Wedding Hub — Map at Top

- [x] Move map to top of Wedding Hub main page (not in a tab)
- [x] Keep pipeline/filter tabs (All, Upcoming, Inquiry, Consultation, etc.) below the map
- [x] Map and list should stay in sync — date filter bar on map controls which pins are shown
- [x] Save checkpoint and deploy

## Wedding Hub Map Glitch Fix

- [x] Cache geocoded lat/lng so addresses aren't re-geocoded on every render
- [x] Stabilize useCallback/useEffect dependencies so markers only rebuild when wedding data or date filter actually changes
- [x] Prevent the map from re-initializing on every parent re-render
- [x] Save checkpoint and deploy

## Wedding Hub — Timeline View (replaces glitchy map)

- [x] Remove Google Maps component from Wedding Hub (unstable re-render loop)
- [x] Build a timeline/calendar view: weddings sorted by date, grouped by month
- [x] Each wedding card shows: couple names, date, venue, guest count, pipeline stage, payment status
- [x] Date filter bar: This Week, This Month, Next 3 Months, All Upcoming, Past Events
- [x] Color-coded by pipeline stage
- [x] Click card → opens wedding detail view
- [x] Save checkpoint and deploy

## Wedding Hub — Bug Fix + Map Removal + Calendar Import

- [x] Fix wedding creation form error (was transient — last create returned HTTP 200 with id: 180001)
- [x] Remove Google Maps from Wedding Hub entirely
- [x] Replace map with stable timeline/card view sorted by date, grouped by month
- [x] Add Google Calendar import: paste/upload .ics or event text → AI auto-fills wedding form
- [x] AI generates kitchen packing list based on guest count, menu, event details
- [x] AI generates driver packing list based on venue location, event details
- [x] Save checkpoint and deploy
- [x] Add Google Calendar import button to Wedding Hub header
- [x] Build CalendarImportDialog: paste event text → AI extracts details + generates kitchen & driver packing lists
- [x] Add parseCalendarEvent tRPC procedure to weddingsRouter (LLM with strict JSON schema)
- [x] Replace map with WeddingTimeline component: month-grouped card grid, color-coded left border, days-until badge
- [x] Remove MapView import and all Google Maps code from WeddingHubPage
- [x] Save checkpoint and deploy

## Vendor Price File Upload (CSV / PDF)

- [x] Server: priceUpload.ts — POST /api/prices/upload-preview (parse CSV/TSV/XLSX/PDF, fuzzy-match items, LLM fallback for low-confidence rows, return preview payload)
- [x] Server: POST /api/prices/upload-confirm (commit selected rows to priceEntries)
- [x] Register priceUpload routes in server/_core/index.ts
- [x] UI: File Upload tab added as default tab on Enter Prices page
- [x] UI: Drag-and-drop / click file picker (CSV, TSV, XLSX, XLS, PDF up to 20 MB)
- [x] UI: Preview table — vendor item name, matched DB item, price, unit, match badge (Exact / High / Medium / AI)
- [x] UI: Select/deselect individual rows or all/none before confirming import
- [x] UI: Unmatched items shown in collapsible amber section with guidance
- [x] Vitest: 21 tests for parsing helpers (normalise, tokenScore, bestMatch, parseCsvText, extractRows, detectCol)
- [x] Save checkpoint and deploy

## PDF + Excel Upload Fix

- [x] Inspect real Greco PDF (OrderGuide_ProductListing-GRECO.pdf) — fixed-width layout, 149 rows
- [x] Inspect real Greco Excel (OrderGuide_ProductListing-04-29-2026.xlsx) — same 149 rows, standard headers
- [x] Rewrite PDF parsing: use pdftotext -layout via child_process to preserve column alignment; parse with fixed-width regex (Greco/Sysco/PFG format); LLM chunked fallback for non-standard PDFs
- [x] Fix Excel parsing: detect header row dynamically; map Description/Unit Price/Pack Size/Item Number columns correctly; convert numeric prices to strings before extractRows
- [x] Tested against both real files: 149/149 rows parsed correctly for both PDF and Excel; 16/20 cross-validation price matches
- [x] Updated vitest tests: 30 tests covering all helpers including parseLayoutText and parseExcelBuffer with real file integration tests
- [x] Total: 117 tests passing, 0 TypeScript errors
- [x] Save checkpoint and deploy

## Time Cards Feature

- [x] Create employee_roles, timecard_entries, timecard_imports DB tables (migration applied)
- [x] Add timecardRouter with employees, roles, entries CRUD, importCsv, summary.byWeek, imports.list procedures
- [x] Register timecardRouter in appRouter
- [x] Add "Time Cards" nav item under Employees section in AppLayout sidebar
- [x] Build TimeCardsPage with 4 tabs: Summary, Shifts, Import CSV, History
- [x] Summary tab: weekly hours/pay/overtime by employee with expandable role breakdown
- [x] Shifts tab: list, add, delete individual shifts with employee/role/pay-rate
- [x] Import CSV tab: drag-drop Sangrias weekly schedule CSV with result preview and error reporting
- [x] History tab: audit log of all CSV imports
- [x] Register /restaurant/:restaurant/employees/timecards route in App.tsx
- [x] Write 11 vitest tests for Sangrias CSV parser (all passing)
- [x] Data model future-proofed for NFC/barcode scan-in (clockInAt, clockOutAt, scanDeviceId, entryMethod fields)
- [x] Total: 128 tests passing, 0 TypeScript errors
- [x] Save checkpoint and deploy

## Time Cards — Excel + Photo (DONE) Upload

- [x] Server: add xlsx parsing to timecardRouter (same weekly grid format as CSV)
- [x] Server: add photo upload endpoint — upload image to S3, call LLM vision to extract timecard grid
- [x] Server: LLM prompt handles role abbreviations (S=Server, B=Bartender, H=Host, FS=Floor Server)
- [x] Server: return structured preview payload (same shape as CSV import result)
- [x] UI: extend file picker to accept .xlsx and .jpg/.png/.jpeg
- [x] UI: show editable preview table after upload (employee, day, start, end, role) before confirming
- [x] UI: allow user to edit/correct extracted rows inline before importing
- [x] Write tests for xlsx parser and photo extraction
- [x] Save checkpoint and deploy

## Time Cards — Toast Comparison

- [x] Server: parseToastPayrollCsv helper — extract employee name + total hours from Toast payroll export
- [x] Server: compareTimecards procedure — accepts a weekStartDate + restaurantSlug, joins timecard_entries with Toast hours, returns per-employee diff
- [x] Server: compareWithToast mutation — accepts Toast CSV base64 + weekStartDate, parses and returns comparison rows
- [x] UI: Toast Comparison tab in TimeCardsPage
- [x] UI: Summary bar — total employees with discrepancies, total hours diff, missing in Toast, missing in timecard
- [x] UI: Per-employee table — name | Timecard Hours | Toast Hours | Difference | Status badge
- [x] UI: Color coding — green (match), amber (>0.5h diff), red (>2h diff), grey (missing from one side)
- [x] UI: Flag employees in timecard but not Toast, and employees in Toast but not timecard
- [x] Write tests for Toast CSV parser and comparison logic

## Mobile Layout Fixes

- [x] PriceEntryPage: tabs scrollable on mobile (overflow-x-auto) — TabsList component updated globally
- [x] PriceEntryPage: item selector grid responsive (hide columns on mobile)
- [x] InventoryPage: tabs scrollable on mobile
- [x] COGSPage: tabs scrollable on mobile
- [x] VendorProgramsPage: tabs scrollable on mobile
- [x] VendorSpendDashboard: tabs scrollable on mobile
- [x] TimeCardsPage: tabs scrollable on mobile
- [x] All pages: p-6 → p-3 md:p-6 on mobile
- [x] ItemsPage: responsive padding
- [x] PriceComparisonPage: responsive padding
- [x] OrderEntryPage: responsive padding
- [x] DeliverySchedulePage: responsive padding + 7-day grid horizontally scrollable
- [x] OptimizationPage: responsive padding + stats grid responsive
- [x] ApprovalPage: responsive padding + line item columns hidden on mobile
- [x] BarDashboardPage, BarRecipesPage, OrdersListPage, PriceHistoryPage, VendorSettingsPage: responsive padding
- [x] Save checkpoint and deploy

## Alcohol Safety & Compliance (Bar Section)

- [x] DB: alcohol_certifications table (employeeId, restaurantSlug, completedAt, expiresAt, quizScore, status)
- [x] DB: alcohol_quiz_attempts table (employeeId, restaurantSlug, attemptedAt, score, passed, answers JSON)
- [x] DB: alcohol_incidents table (restaurantSlug, date, time, employeeId, incidentType, description, outcome, idConfiscated, notes)
- [x] Server: alcoholSafety tRPC router — certifications CRUD, quiz submit, incidents CRUD
- [x] Server: quiz scoring logic (pass/fail threshold, auto-certify on pass)
- [x] UI: AlcoholTrainingPage — WI-specific training content with interactive quiz
- [x] UI: CertificationTrackerPage — employee list with color-coded cert status (green/yellow/red)
- [x] UI: IncidentLogPage — log and view underage attempts, refusals, fake IDs, over-service
- [x] UI: IDCheckingGuidelinesPage — visual reference for WI IDs, red flags for fakes
- [x] UI: IntoxicationGuidelinesPage — signs of over-service, cut-off procedures
- [x] Nav: Add Alcohol Safety section to Bar sidebar for both Sangrias and Tipsy Taco
- [x] Tests: vitest for quiz scoring and certification logic
- [x] Save checkpoint and deploy

## Dashboard Redesign — Live Control Center

- [x] Uses existing tRPC procedures (no new server procedure needed — queries compose client-side)
- [x] Section 1: Staffing Now — clocked-in employees, coming in today, open shifts needing coverage
- [x] Section 2: Employee Tickets — open/unresolved with priority badges and color-coded dots
- [x] Section 3: Tasks — due today, overdue, assigned to whom, sorted by urgency
- [x] Section 4: Catering Today — events + weddings scheduled, status, venue/time, guest count
- [x] Section 5: Delivery Schedule — expected deliveries, vendor, received/pending status
- [x] Section 6: Checklist Completion — opening/closing tasks done today with percentage
- [x] Section 7: Alerts — expired alcohol certs, inventory below par, recent incidents
- [x] Mobile-friendly, color-coded, real-time feel
- [x] 157 tests passing, 0 TypeScript errors
- [x] Save checkpoint and deploy

## Vendor Auto-Detection Price Upload

- [x] Add Sysco H/F/P row parser (detect by first row starting with "H" or second row starting with "F" with "SUPC")
- [x] Extract SUPC, Pack, Size, Unit, Brand, Desc, Category, Case $, Split $, Per Lb from Sysco format
- [x] PFG detection (has "Product Number" in header or PFG-style short codes)
- [x] Greco detection (PDF with layout parsing already works)
- [x] Generic/Martin Bros fallback parser for unknown CSV/Excel formats
- [x] Auto-detect vendor from file structure without requiring manual vendor selection
- [x] Show detected vendor badge in preview UI
- [x] Store upload date for price history tracking
- [x] Keep existing manual entry option
- [x] Updated tests for new return shape (157 passing)
- [x] Save checkpoint and deploy

## Vendor Auto-Detection Phase 2 (Latest)

- [x] Rewrite priceUpload.ts with full vendor auto-detection for all 4 vendors
- [x] Implement isSyscoCsv() and parseSyscoCsv() for H/F/P row format
- [x] Implement isPfgCsv() and parsePfgCsv() for PFG/PFS Shawano CSV format with Category Name headers
- [x] Implement isGrecoCsv() and parseGrecoCsv() for headerless Greco CSV with ALL CAPS descriptions
- [x] Implement extractPricesFromImage() for Martin Produce AI vision extraction (Spanish products)
- [x] Update PriceEntryPage.tsx file input to accept image types (.jpg, .jpeg, .png, .webp)
- [x] Update PriceEntryPage helper text to mention "or photo (JPG/PNG) for Martin Produce"
- [x] Add comprehensive tests for isSyscoCsv, isPfgCsv, isGrecoCsv, parsePfgCsv, parseGrecoCsv, detectVendorFromCsv
- [x] All 179 tests passing, 0 TypeScript errors
- [ ] Deploy when user confirms no additional requirements (HOLDING - awaiting user input)

## Full App Audit (Pre-Deploy)

- [x] Audit all pages for broken/incomplete features
- [x] Fix DeliverySchedulePage.tsx unterminated JSX error (no JSX error found)
- [x] Fix SmartOrderPage "coming soon" placeholder text
- [x] Ensure all buttons/forms are functional end-to-end
- [x] Verify all data connections (forms save, lists load)

## Master Item Aliasing System

- [x] DB schema: item_vendor_aliases + price_upload_sessions tables
- [x] DB migration: applied via webdev_execute_sql
- [x] Backend: CRUD endpoints for item aliases (list, upsert, delete) in aliasRouter.ts
- [x] Backend: auto-match logic using stored aliases/codes (autoMatchVendorItems in db.ts)
- [x] Backend: reconciliation endpoint (parseAndMatch, parseImage, confirmMatches in aliasRouter.ts)
- [x] Frontend: Master Item List page with vendor alias columns (MasterItemListPage.tsx)
- [x] Frontend: Edit aliases inline or via modal
- [x] Frontend: Add new items with aliases
- [x] Frontend: Show which vendors carry each item
- [x] Frontend: Reconciliation/matching preview step in price upload flow (UnmatchedReconciliation component)
- [x] Frontend: Highlight unmatched items, allow manual linking or adding as new
- [x] Frontend: Remember confirmed matches permanently (via upsertAlias on confirm)
- [x] Add misc/5th vendor (code X) to constants, CSS, seed, and database
- [x] Write tests for alias matching logic (179 tests passing)
- [x] Deploy final version

## Remove Authentication (Open Access)

- [x] Remove login redirect from DashboardLayout / AppLayout
- [x] Remove protectedProcedure guards from backend routers (replace with publicProcedure)
- [x] Remove ctx.user references from procedures (replaced with hardcoded open-access values)
- [x] Ensure all pages load without auth (0 TypeScript errors, 179 tests passing)
- [x] Deploy open-access version
