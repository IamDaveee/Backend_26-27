# WrenchDesk frontend — UI-only version

This version deliberately contains **no backend responsibilities**.

## Files
- `login.html` — login page layout and client-side form feedback.
- `mechanic.html` — mechanic dashboard layout.
- `admin.html` — administrator page for accepting/rejecting requests and assigning mechanics.
- `customer.html` — customer booking layout.
- `css/style.css` — shared responsive styling.
- `js/login.js` — login-page presentation and basic browser validation only.
- `js/mechanic.js` — mechanic page connected to the repairs API.
- `js/admin.js` — administrator request approval and mechanic assignment.
- `js/customer.js` — customer form validation and in-memory demo reservations.

This integrated version uses `fetch()` to call the Express API. Open the pages through Express at `http://localhost:3000`, not Live Server.

## Run
Open the folder with VS Code Live Server and load `login.html`, `mechanic.html` or `customer.html`.

## Important
Login and page data are connected to the backend. Authentication uses an HTTP-only session cookie managed by Express. The browser does not store the user identity in localStorage.

When the backend is ready, connect the pages to it in a separate integration layer or replace the demo data handlers. Keep backend authentication, authorization, validation and database operations on the server.
