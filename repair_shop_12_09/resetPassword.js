const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");

async function resetPasswords() {
    const db = await mysql.createConnection({
        host: "localhost",
        user: "root",
        password: "",
        database: "repair_shop"
    });

    const hash = await bcrypt.hash("password", 12);

    await db.execute(
        `UPDATE users
         SET password_hash = ?
         WHERE email IN (
            'alex.customer@example.com',
            'emma.customer@example.com',
            'daniel.customer@example.com',
            'peter.mechanic@example.com',
            'mark.mechanic@example.com',
            'adam.toth@example.com',
            'admin@repairshop.local'
         )`,
        [hash]
    );

    console.log("Demo passwords have been reset!");

    await db.end();
}

resetPasswords();