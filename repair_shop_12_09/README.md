# WrenchDesk – integrated frontend and backend

This package combines the supplied WrenchDesk HTML/CSS views with a MySQL/Express backend.

## Project structure

```text
wrenchdesk_integrated/
├── controller/controller.js
├── model/model.js
├── routes/routes.js
├── public/
│   ├── login.html
│   ├── customer.html
│   ├── mechanic.html
│   ├── admin.html
│   ├── css/style.css
│   └── js/
│       ├── login.js
│       ├── customer.js
│       └── mechanic.js
├── index.js
├── package.json
└── .env.example
```

## Setup

1. Use the existing MySQL database `repair_shop` and its `users`, `vehicles`, and `repairs` tables.
2. Copy `.env.example` to `.env` and set your MySQL credentials.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:3000`. Do not use Live Server on port 5500; Express serves both the pages and API.

The frontend and API share one origin, so no CORS configuration is needed.

## Login

The login endpoint is `POST /api/login`. On success, the frontend stores only the returned public user object in localStorage and redirects customers to `customer.html` and mechanics to `mechanic.html`.

Authentication uses server-side Express sessions. See `README-ENV-SETUP.md` for environment and security configuration.

## Customer endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/vehicles?customer_id=1` | List a customer's vehicles |
| POST | `/api/vehicles` | Add a vehicle |
| POST | `/api/repairs` | Create a pending repair request |
| GET | `/api/repairs?customer_id=1` | List customer reservations |
| GET | `/api/repairs/:id?customer_id=1` | Retrieve one reservation |
| PATCH | `/api/repairs/:id/cancel` | Cancel a pending or confirmed request |

### Add vehicle JSON

```json
{
  "customer_id": 1,
  "brand": "BMW",
  "model": "320d E90",
  "year": 2006,
  "vin": "WBA00000000000001",
  "registration_number": "ABC-123",
  "engine_type": "2.0 Diesel",
  "mileage": 248500
}
```

### Create repair JSON

```json
{
  "customer_id": 1,
  "vehicle_id": 1,
  "service_category": "engine",
  "customer_description": "The engine makes an unusual noise.",
  "scheduled_at": "2026-12-20T10:00"
}
```

The customer page saves a new vehicle first if the customer enters one, then submits the repair request using its returned vehicle ID. The repair remains `pending` until an administrator approves and assigns it.

## Mechanic endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/mechanic/repairs?mechanic_id=4` | Assigned active repairs and completed repairs from the last 14 days |
| GET | `/api/mechanic/repairs/:id?mechanic_id=4` | Retrieve one assigned repair |
| PATCH | `/api/mechanic/repairs/:id` | Update diagnosis, work, parts, status and final cost |

### Mechanic update JSON

```json
{
  "mechanic_id": 4,
  "diagnosis": "Worn front stabilizer link identified.",
  "work_performed": "Replaced both front stabilizer links.",
  "parts_used": [
    {
      "name": "Front stabilizer link",
      "part_number": "STAB-001",
      "quantity": 2,
      "unit_price": 8500
    }
  ],
  "status": "in_progress"
}
```

To complete a repair, set `status` to `completed`, provide non-empty `work_performed`, and include `final_cost` (zero is allowed).

Allowed mechanic status transitions:

- `confirmed` → `in_progress`
- `in_progress` → `waiting_for_parts` or `completed`
- `waiting_for_parts` → `in_progress`

The model uses a transaction and checks that the repair is assigned to the mechanic ID supplied by the frontend.

## Admin endpoints

The `admin.html` view uses these endpoints to create mechanic accounts, list the active team, approve or reject pending requests, and assign a mechanic directly from the browser.

### Create mechanic JSON

```json
{
  "admin_id": 7,
  "full_name": "New Mechanic",
  "email": "new.mechanic@example.com",
  "phone": "+36 30 123 4567",
  "password": "temporary-password"
}
```

The password must contain at least 8 characters and is stored as a bcrypt hash. The new account is created with the `mechanic` role and can log in immediately. Email addresses must be unique.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/admin/repairs?admin_id=7` | List pending requests |
| GET | `/api/admin/mechanics?admin_id=7` | List active mechanics |
| POST | `/api/admin/mechanics` | Create a mechanic account |
| PATCH | `/api/admin/repairs/:id/assign` | Approve and assign a mechanic |
| PATCH | `/api/admin/repairs/:id/reject` | Reject a pending request |

### Approve and assign JSON

```json
{
  "admin_id": 7,
  "mechanic_id": 4,
  "scheduled_at": "2026-12-20 10:00:00"
}
```

The assignment endpoint changes the status from `pending` to `confirmed`. After approval, the repair appears in the selected mechanic's active repair list.

### Reject JSON

```json
{
  "admin_id": 7
}
```

## Seed data for testing

The SQL seed data previously created includes:
- Customer IDs: 1, 2, 3
- Mechanic IDs: 4, 5, 6
- Administrator ID: 7

Mechanic 4 (Peter Kovacs) has assigned repairs in the seed data, including a recent completed repair. Mechanic 5 and 6 have other assigned examples.

## Important security limitation

The current version uses server-side Express sessions. Dashboard scripts retrieve the authenticated user from `/api/me`; the backend derives the acting user ID from the session rather than trusting IDs supplied by the browser. See `README-ENV-SETUP.md` for setup and remaining production hardening.

This is a development/demo implementation only. Do not expose it to the public or use it with real customer data until proper server-side authentication and authorization are added.
