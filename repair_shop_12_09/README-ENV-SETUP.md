# WrenchDesk environment configuration

## 1. Install dependencies

```bash
npm install
```

This installs `express-session` and updates `package-lock.json` when you run it in this project folder.

## 2. Create your local environment file

Copy `.env.example` to `.env` and set the values for your machine. Never commit `.env`.

PowerShell:

```powershell
Copy-Item .env.example .env
```

Generate a session secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste the generated value into `SESSION_SECRET` in `.env`.

## 3. Create a dedicated MySQL application user

Do not use the MySQL `root` account from the application. In MySQL, run the following after choosing a strong password:

```sql
CREATE USER 'repair_shop_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_A_STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON repair_shop.* TO 'repair_shop_app'@'localhost';
FLUSH PRIVILEGES;
```

Then set `DB_USER` and `DB_PASSWORD` in `.env`. Import `repair_shop_database.sql` into the `repair_shop` database if you have not already done so.

## 4. Start the server

```bash
npm run dev
```

Open `http://localhost:3000`. The frontend is served by Express, so use the same origin rather than a separate Live Server port.

## Important security notes

- `.env.example` contains placeholders only. It is not a working credential file.
- `SESSION_SECRET` must be unique and private. Do not share it or commit it.
- The current session setup uses Express's default MemoryStore, which is for development only. Use a persistent session store before production deployment.
- `SESSION_COOKIE_SECURE=false` is for local HTTP development. Set it to `true` behind HTTPS in production.
- Cookie-based sessions need CSRF protection before public production deployment.
- The SQL seed data includes demo accounts with a known test password (documented in the SQL file). Change those passwords before using real data or deploying.
- SMTP/email credentials are not added because this project does not currently implement an email transport. If email notifications are added, their host, port, username, and password should be environment variables too.
- Never put database credentials, session secrets, SMTP credentials, or private API keys in `public/` or frontend JavaScript. Browser code is visible to users.
