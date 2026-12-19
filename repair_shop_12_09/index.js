require("dotenv").config();

const express = require("express");
const session = require("express-session");
const routes = require("./routes/routes");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be set and contain at least 32 characters.");
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

app.use(session({
    name: process.env.SESSION_COOKIE_NAME || "wrenchdesk.sid",
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.SESSION_COOKIE_SECURE === "true",
        sameSite: process.env.SESSION_COOKIE_SAME_SITE || "lax",
        maxAge: Number(process.env.SESSION_MAX_AGE_MS || 7200000)
    }
}));

app.use("/api", routes);

app.listen(PORT, () => {
    console.log(`WrenchDesk server running at http://localhost:${PORT}`);
});
