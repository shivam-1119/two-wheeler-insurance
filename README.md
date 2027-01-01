# RideShield — Two-Wheeler Insurance Management System

**Course & Year:** Bachelor of Computer Applications (BCA) – Second Year  
**Academic Year:** 2026–2027  
**Submitted By:**
1. Raviraj Gavade
2. Parth Patil
3. Gautam Redekar

---

## Key Highlights

- **User-Friendly & Clean UI:** Built around a disciplined **2-color combination**:
  - **Primary:** Deep Navy (`#0F2942`)
  - **Accent:** Warm Amber (`#D97706`)
  - Neutral white & soft navy-tinted canvas (`#FFFFFF` / `#F4F7FA`)
- **Responsive Across All Screens:** Dedicated `css/responsive.css` covering 11 breakpoints:
  - Ultra-wide / 4K (`≥ 1600px`), Standard Desktop (`1200–1599px`), Small Laptop (`≤ 1199px`), Tablet (`≤ 991px`), Large Phone (`≤ 767px` with thumb-friendly bottom navigation), Standard Mobile (`≤ 575px`), Small Phone (`≤ 400px`), Landscape Phone, Touch Devices, `prefers-reduced-motion`, and A4 Print.
- **Smooth JS Animations (`js/animations.js`):**
  - Animated login canvas network (Navy & Amber particles)
  - Easing KPI count-up animations
  - Staggered scroll reveals (`IntersectionObserver`)
  - Interactive ripple button feedback
  - Sliding active sidebar indicator
  - Animated SVG bar & donut charts
  - Live premium calculator breakdown bar & toast notifications
- **All 6 Synopsis Modules Included:**
  1. **Login & Dashboard** (stats, SVG charts, upcoming renewals & claims preview)
  2. **Customer & Vehicle Management** (full CRUD, linked bikes, instant search, profile view)
  3. **Policy & Premium Calculator** (Third-Party & Comprehensive, IDV, NCB, Add-ons, 18% GST, renew flow, printable A4 receipt)
  4. **Renewal Alerts** (7 / 15 / 30 days, upcoming & expired filters, urgency bar, one-click SMS/WhatsApp message copy)
  5. **Claim Tracker** (`Pending` → `Under Review` → `Approved` / `Rejected` workflow + visual stepper)
  6. **Reports & Export** (Active Policies, Expiring Policies, Claim History + Print & CSV download)

---

## Two Ways to Run

### Option 1 — Instant Run (No Setup Needed!)
Simply double-click **`index.html`** in your browser.  
The app automatically runs in **Local Demo Mode** using `localStorage`, pre-seeded with realistic sample data so every feature works immediately and saves across page refreshes.

- **Demo Username:** `admin`
- **Demo Password:** `admin123`

### Option 2 — Full PHP + MySQL Stack (XAMPP / WAMP)
1. Copy the entire `two_willer` folder to `C:\xampp\htdocs\two_willer\`.
2. Start **Apache** and **MySQL** in the XAMPP Control Panel.
3. Open **phpMyAdmin** (`http://localhost/phpmyadmin`) and import **`database/schema.sql`**.
   - Creates database `two_wheeler_insurance` with all 5 tables from the synopsis (`admin`, `customer`, `vehicle`, `policy`, `claim`) plus sample data.
4. Visit **`http://localhost/two_willer/`** in your browser.
   - The app automatically detects `backend/api.php` and switches to **MySQL Connected** mode!
5. Log in with `admin` / `admin123`.

> Database credentials can be customized in `backend/config.php` (default XAMPP values: host `127.0.0.1`, user `root`, empty password).

---

## Folder Structure

```text
c:\two_willer\
├── index.html              # App shell (Login, Dashboard, Modals, Print Area)
├── css/
│   ├── style.css           # 2-color design system & animations
│   └── responsive.css      # All-screen media queries & A4 print stylesheet
├── js/
│   ├── data.js             # Seed dataset, formatters & premium calculator logic
│   ├── api.js              # Dual-mode API (PHP+MySQL auto-detect + localStorage)
│   ├── animations.js       # Canvas particles, counters, SVG charts, reveals, ripples
│   └── app.js              # Complete SPA controller for all 6 modules
├── backend/
│   ├── config.php          # PDO MySQL connection & server-side premium calculator
│   └── api.php             # REST-style JSON API endpoint
├── database/
│   └── schema.sql          # Exact ER schema + foreign keys + sample data
└── README.md
```
