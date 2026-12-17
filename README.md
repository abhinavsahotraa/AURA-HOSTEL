# AURA Hostel & Mess SQL OS (PWA + 3D Twin)

Interactive, animated 3D web application and installable Progressive Web App (PWA) wired directly to `Hostel_Room_Allocation_Mess_Management_00_run_all.sql`.

## Features

- **Dual-Engine SQL Backend**:
  - **Embedded SQLite Engine (`node:sqlite`)** auto-seeded from the master `.sql` schema (9 tables, CHECK/FK constraints, 6 triggers, 4 views, 30 students, 3 hostels, 20 rooms, 22 allocations, 3 mess plans, 15 subscriptions, 20 payments, 10 complaints, 2 admins).
  - **Live MySQL 8/9 Bridge (`mysql2`)**: Connect to your local MySQL server in the **SQL Lab & ER** tab or bootstrap `Hostel_Room_Allocation_Mess_Management_00_run_all.sql` directly into MySQL in one click.
- **Interactive 3D Campus Twin (Three.js)**: Orbit, explode floors, inspect room occupancy in real time, and trigger `allocate_room`, `SAVEPOINT` room transfers, and check-outs.
- **Animated SQL Execution Pipeline**: Watch `BEGIN` → `LOCK` → `BEFORE TRIGGER` → `MUTATION` → `AFTER TRIGGER` → `COMMIT` / `ROLLBACK` steps execute live.
- **Mobile PWA**: Installable via `manifest.webmanifest` + Service Worker (`sw.js`), bottom mobile dock navigation, and built-in **QR Code Phone Launcher**.

## Run Locally

```bash
npm install
npm run build
npm start
```

Open `http://localhost:3000` on desktop or scan the **Run on Phone (PWA)** QR code on the same Wi-Fi network.
