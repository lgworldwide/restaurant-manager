# Restaurant Order Manager

A full-stack restaurant operations management platform built for **Sangrias Mexican Grill** and **Tipsy Taco**. It centralizes vendor pricing, inventory tracking, order management, catering/wedding coordination, employee scheduling, and more — all in one place.

**Live App:** https://manage.sangriasmexicangrill.com

---

## What This App Does

This platform is Sarah's daily operations hub. It replaces spreadsheets, paper price sheets, and disconnected tools with a single, always-available web app.

### Core Features

| Feature | Description |
|---|---|
| **Enter Prices** | Upload vendor price sheets (CSV, Excel, or photo) and auto-parse them. Supports Sysco, PFG/PFS Shawano, Greco & Sons, and Martin Produce (AI photo extraction). |
| **Price Comparison** | Side-by-side comparison of prices across all vendors for every item. Highlights the best price. |
| **Price History** | Track how prices have changed over time per item and vendor. |
| **Master Item List** | Central product catalog with vendor-specific aliases (names + codes) for each of the 4 vendors plus a misc vendor slot. |
| **Inventory** | Track on-hand quantities, run counts, and calculate COGS. |
| **Smart Orders** | AI-assisted order generation based on inventory levels and par targets. |
| **Orders** | Create and manage purchase orders per vendor. |
| **Delivery Schedule** | Track expected deliveries and receiving. |
| **Vendor Contacts** | Store contact info for all vendor reps. |
| **Vendor Programs** | Track rebate programs and vendor incentives. |
| **Catering & Weddings** | Full event management: packing lists, kitchen/driver confirmation, vehicle assignment, staff claiming. |
| **Employee Tickets** | Submit and track maintenance requests, HR issues, and operational notes. |
| **Checklists** | Opening/closing and operational checklists. |
| **Timecard** | Employee time tracking. |
| **Alcohol Safety** | Quiz-based alcohol safety certification tracking. |
| **Live Control Center** | Real-time dashboard showing staffing, open tickets, active tasks, and today's catering events. |

---

## Vendor Auto-Detection

When a price file is uploaded, the system automatically detects which vendor it came from based on file structure:

| Vendor | Detection Method |
|---|---|
| **Sysco** | H/F/P row format; first data row starts with `"H"`, field row has `"SUPC"` |
| **PFG / PFS Shawano** | Header contains `Category Name`, `Product Number`, `Pack Size`; or metadata rows contain `PFS Shawano` |
| **Greco & Sons** | Headerless CSV; ALL CAPS descriptions, numeric category codes, `Y/N` weight flag |
| **Martin Produce** | Image/photo upload (JPG, PNG, WebP) — AI vision extracts Spanish product names and prices |

---

## Master Item Aliasing System

Each product in the system has a single internal name (what Sarah calls it) plus vendor-specific aliases:

- **Sysco alias** — Sysco product name + SUPC code
- **PFG alias** — PFG product description + Product Number
- **Greco alias** — Greco description + Item Number
- **Martin alias** — Spanish name from the Martin Produce price sheet
- **Misc alias** — 5th vendor slot for any additional supplier

When a vendor file is uploaded, the system auto-matches items against stored aliases. Unmatched items go through a reconciliation step where Sarah can link them to existing items or add them as new. Confirmed matches are remembered permanently for future uploads.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Tailwind CSS 4, shadcn/ui, Wouter (routing) |
| **Backend** | Node.js, Express 4, tRPC 11 |
| **Database** | MySQL (TiDB-compatible), Drizzle ORM |
| **File Storage** | S3-compatible object storage |
| **AI / LLM** | OpenAI-compatible API for image extraction and smart order generation |
| **Auth** | Open access (no login required) |
| **Deployment** | Manus WebDev (Cloud Run) |

---

## Project Structure

```
client/
  src/
    pages/          ← All page-level components
    components/     ← Reusable UI (AppLayout, DashboardLayout, etc.)
    contexts/       ← React contexts
    hooks/          ← Custom hooks
    lib/trpc.ts     ← tRPC client binding
    App.tsx         ← Routes & layout
drizzle/
  schema.ts         ← Database tables & types
  *.sql             ← Migration files
server/
  routers.ts        ← Main tRPC router
  *Router.ts        ← Feature-specific routers
  db.ts             ← Query helpers
  priceUpload.ts    ← Vendor CSV/image parsing & alias matching
  aliasRouter.ts    ← Master item alias CRUD & reconciliation
  seed.ts           ← Database seed data
shared/             ← Shared constants & types
```

---

## Running Locally

```bash
# Install dependencies
pnpm install

# Set up environment variables (copy from .env.example)
cp .env.example .env

# Run database migrations
pnpm drizzle-kit generate
# Apply the generated SQL to your database

# Start development server
pnpm dev
```

The app runs on `http://localhost:3000`.

---

## Testing

```bash
pnpm test
```

179 tests covering vendor CSV parsing, alias matching, router procedures, and core business logic.

---

## Restaurants Supported

- **Sangrias Mexican Grill** — Appleton, WI
- **Tipsy Taco** — (second location)

---

*Built with [Manus AI](https://manus.im)*
