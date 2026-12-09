const mysql = require("mysql2/promise");
const bcrypt = require("bcrypt");

const kapcsolat = mysql.createPool({
    host: "localhost",
    user: "root",
    password: "",
    database: "repair_shop"
});

const serviceCategories = [
    "engine",
    "electronics",
    "diagnostics",
    "general_service",
    "brakes",
    "suspension",
    "other"
];

const activeRepairStatuses = [
    "confirmed",
    "in_progress",
    "waiting_for_parts"
];

module.exports = {
    felhasznalok: async () => {
        const [rows] = await kapcsolat.query(`
            SELECT id, full_name, email, phone, role, is_active, created_at
            FROM users
        `);

        return rows;
    },

    registration: async (full_name, email, phone, password) => {
        const [existingUsers] = await kapcsolat.query(
            "SELECT id FROM users WHERE email = ?",
            [email]
        );

        if (existingUsers.length > 0) {
            const error = new Error("An account with this email already exists.");
            error.statusCode = 409;
            throw error;
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [result] = await kapcsolat.query(
            `INSERT INTO users
                (full_name, email, phone, password_hash, role, is_active)
             VALUES (?, ?, ?, ?, 'customer', 1)`,
            [full_name, email, phone || null, passwordHash]
        );

        if (result.affectedRows !== 1) {
            throw new Error("Unable to register user.");
        }

        return result;
    },

    loginUser: async (email, password) => {
        const [rows] = await kapcsolat.query(
            `SELECT id, full_name, email, phone, password_hash, role, is_active
             FROM users
             WHERE email = ?`,
            [email]
        );

        if (rows.length === 0 || !rows[0].password_hash) {
            const error = new Error("Incorrect email or password.");
            error.statusCode = 401;
            throw error;
        }

        const user = rows[0];

        if (!user.is_active) {
            const error = new Error("This account is inactive.");
            error.statusCode = 403;
            throw error;
        }

        const compare = await bcrypt.compare(password, user.password_hash);

        if (!compare) {
            const error = new Error("Incorrect email or password.");
            error.statusCode = 401;
            throw error;
        }

        return user;
    },

    getCustomerVehicles: async (customerId) => {
        const [rows] = await kapcsolat.query(
            `SELECT
                id, customer_id, brand, model, year, vin,
                registration_number, engine_type, mileage
             FROM vehicles
             WHERE customer_id = ?
             ORDER BY brand, model`,
            [customerId]
        );

        return rows;
    },

    createVehicle: async (customerId, vehicle) => {
        const [customers] = await kapcsolat.query(
            `SELECT id
             FROM users
             WHERE id = ? AND role = 'customer' AND is_active = 1`,
            [customerId]
        );

        if (customers.length === 0) {
            const error = new Error("Customer account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [existingVin] = await kapcsolat.query(
            "SELECT id FROM vehicles WHERE vin = ?",
            [vehicle.vin]
        );

        if (existingVin.length > 0) {
            const error = new Error("A vehicle with this VIN already exists.");
            error.statusCode = 409;
            throw error;
        }

        const [result] = await kapcsolat.query(
            `INSERT INTO vehicles
                (customer_id, brand, model, year, vin, registration_number, engine_type, mileage)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                customerId,
                vehicle.brand,
                vehicle.model,
                vehicle.year,
                vehicle.vin,
                vehicle.registration_number,
                vehicle.engine_type,
                vehicle.mileage
            ]
        );

        return result.insertId;
    },

    createRepair: async (
        customerId,
        vehicleId,
        serviceCategory,
        customerDescription,
        scheduledAt
    ) => {
        if (!serviceCategories.includes(serviceCategory)) {
            const error = new Error("Invalid service category.");
            error.statusCode = 400;
            throw error;
        }

        const [customers] = await kapcsolat.query(
            `SELECT id
             FROM users
             WHERE id = ? AND role = 'customer' AND is_active = 1`,
            [customerId]
        );

        if (customers.length === 0) {
            const error = new Error("Customer account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [vehicles] = await kapcsolat.query(
            `SELECT id
             FROM vehicles
             WHERE id = ? AND customer_id = ?`,
            [vehicleId, customerId]
        );

        if (vehicles.length === 0) {
            const error = new Error("The selected vehicle does not belong to this customer.");
            error.statusCode = 400;
            throw error;
        }

        const [result] = await kapcsolat.query(
            `INSERT INTO repairs
                (
                    customer_id, vehicle_id, mechanic_id,
                    service_category, customer_description,
                    diagnosis, work_performed, parts_used, status,
                    requested_at, scheduled_at, started_at, completed_at,
                    estimated_cost, final_cost
                )
             VALUES (?, ?, NULL, ?, ?, NULL, NULL, JSON_ARRAY(),
                     'pending', NOW(), ?, NULL, NULL, NULL, NULL)`,
            [
                customerId,
                vehicleId,
                serviceCategory,
                customerDescription,
                scheduledAt
            ]
        );

        return result.insertId;
    },

    getCustomerRepairs: async (customerId) => {
        const [rows] = await kapcsolat.query(
            `SELECT
                r.id, r.customer_id, r.vehicle_id, r.mechanic_id,
                r.service_category, r.customer_description,
                r.diagnosis, r.work_performed, r.parts_used, r.status,
                r.requested_at, r.scheduled_at, r.started_at, r.completed_at,
                r.estimated_cost, r.final_cost,
                v.brand AS vehicle_brand,
                v.model AS vehicle_model,
                v.registration_number
             FROM repairs r
             INNER JOIN vehicles v ON v.id = r.vehicle_id
             WHERE r.customer_id = ?
             ORDER BY r.requested_at DESC`,
            [customerId]
        );

        return rows;
    },

    getCustomerRepairById: async (repairId, customerId) => {
        const [rows] = await kapcsolat.query(
            `SELECT
                r.*,
                v.brand AS vehicle_brand,
                v.model AS vehicle_model,
                v.registration_number
             FROM repairs r
             INNER JOIN vehicles v ON v.id = r.vehicle_id
             WHERE r.id = ? AND r.customer_id = ?`,
            [repairId, customerId]
        );

        return rows[0] || null;
    },

    cancelRepair: async (repairId, customerId) => {
        const [rows] = await kapcsolat.query(
            `SELECT id, status
             FROM repairs
             WHERE id = ? AND customer_id = ?`,
            [repairId, customerId]
        );

        if (rows.length === 0) {
            return { notFound: true };
        }

        if (!["pending", "confirmed"].includes(rows[0].status)) {
            return {
                notFound: false,
                cancelled: false,
                status: rows[0].status
            };
        }

        const [result] = await kapcsolat.query(
            `UPDATE repairs
             SET status = 'cancelled'
             WHERE id = ?
               AND customer_id = ?
               AND status IN ('pending', 'confirmed')`,
            [repairId, customerId]
        );

        return {
            notFound: false,
            cancelled: result.affectedRows === 1
        };
    },

    // Mechanic dashboard: active assignments plus completed repairs from the last 14 days.
    getMechanicRepairs: async (mechanicId) => {
        const [mechanics] = await kapcsolat.query(
            `SELECT id
             FROM users
             WHERE id = ? AND role = 'mechanic' AND is_active = 1`,
            [mechanicId]
        );

        if (mechanics.length === 0) {
            const error = new Error("Mechanic account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [repairs] = await kapcsolat.query(
            `SELECT
                r.*,
                v.brand AS vehicle_brand,
                v.model AS vehicle_model,
                v.year AS vehicle_year,
                v.vin AS vehicle_vin,
                v.registration_number,
                c.full_name AS customer_name,
                c.email AS customer_email,
                c.phone AS customer_phone
             FROM repairs r
             INNER JOIN vehicles v ON v.id = r.vehicle_id
             INNER JOIN users c ON c.id = r.customer_id
             WHERE r.mechanic_id = ?
               AND r.status IN ('confirmed', 'in_progress', 'waiting_for_parts')
             ORDER BY COALESCE(r.scheduled_at, r.requested_at) ASC`,
            [mechanicId]
        );

        const [completed] = await kapcsolat.query(
            `SELECT
                r.id, r.service_category, r.work_performed, r.final_cost,
                r.completed_at, v.brand AS vehicle_brand,
                v.model AS vehicle_model, v.registration_number,
                c.full_name AS customer_name
             FROM repairs r
             INNER JOIN vehicles v ON v.id = r.vehicle_id
             INNER JOIN users c ON c.id = r.customer_id
             WHERE r.mechanic_id = ?
               AND r.status = 'completed'
               AND r.completed_at >= NOW() - INTERVAL 14 DAY
             ORDER BY r.completed_at DESC`,
            [mechanicId]
        );

        return { repairs, completed };
    },

    getMechanicRepairById: async (repairId, mechanicId) => {
        const [rows] = await kapcsolat.query(
            `SELECT
                r.*,
                v.brand AS vehicle_brand,
                v.model AS vehicle_model,
                v.year AS vehicle_year,
                v.vin AS vehicle_vin,
                v.registration_number,
                c.full_name AS customer_name,
                c.email AS customer_email,
                c.phone AS customer_phone
             FROM repairs r
             INNER JOIN vehicles v ON v.id = r.vehicle_id
             INNER JOIN users c ON c.id = r.customer_id
             WHERE r.id = ? AND r.mechanic_id = ?`,
            [repairId, mechanicId]
        );

        return rows[0] || null;
    },

    updateMechanicRepair: async (repairId, mechanicId, update) => {
        const connection = await kapcsolat.getConnection();

        try {
            await connection.beginTransaction();

            const [mechanics] = await connection.query(
                `SELECT id
                 FROM users
                 WHERE id = ? AND role = 'mechanic' AND is_active = 1`,
                [mechanicId]
            );

            if (mechanics.length === 0) {
                const error = new Error("Mechanic account was not found or is inactive.");
                error.statusCode = 404;
                throw error;
            }

            const [rows] = await connection.query(
                `SELECT id, status, started_at, final_cost
                 FROM repairs
                 WHERE id = ? AND mechanic_id = ?
                 FOR UPDATE`,
                [repairId, mechanicId]
            );

            if (rows.length === 0) {
                const error = new Error("Assigned repair was not found.");
                error.statusCode = 404;
                throw error;
            }

            const repair = rows[0];
            const nextStatus = update.status || repair.status;

            const transitions = {
                confirmed: ["in_progress"],
                in_progress: ["waiting_for_parts", "completed"],
                waiting_for_parts: ["in_progress"]
            };

            if (
                nextStatus !== repair.status &&
                !(transitions[repair.status] || []).includes(nextStatus)
            ) {
                const error = new Error(
                    `Status cannot be changed from '${repair.status}' to '${nextStatus}'.`
                );
                error.statusCode = 409;
                throw error;
            }

            if (nextStatus === "completed") {
                if (!update.work_performed || !update.work_performed.trim()) {
                    const error = new Error("Work performed is required to complete a repair.");
                    error.statusCode = 400;
                    throw error;
                }

                if (update.final_cost === undefined || update.final_cost === null ||
                    !Number.isFinite(Number(update.final_cost)) || Number(update.final_cost) < 0) {
                    const error = new Error("A valid final cost is required to complete a repair.");
                    error.statusCode = 400;
                    throw error;
                }
            }

            const partsJson = JSON.stringify(update.parts_used || []);
            const finalCost = update.final_cost === undefined
                ? repair.final_cost
                : update.final_cost;

            await connection.query(
                `UPDATE repairs
                 SET diagnosis = ?,
                     work_performed = ?,
                     parts_used = ?,
                     status = ?,
                     final_cost = ?,
                     started_at = CASE
                         WHEN ? = 'in_progress' AND started_at IS NULL THEN NOW()
                         ELSE started_at
                     END,
                     completed_at = CASE
                         WHEN ? = 'completed' THEN NOW()
                         ELSE completed_at
                     END
                 WHERE id = ? AND mechanic_id = ?`,
                [
                    update.diagnosis ?? null,
                    update.work_performed ?? null,
                    partsJson,
                    nextStatus,
                    finalCost,
                    nextStatus,
                    nextStatus,
                    repairId,
                    mechanicId
                ]
            );

            await connection.commit();

            return nextStatus;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    // Admin helper endpoints let the workshop manage mechanics and repair requests.
    createMechanic: async (adminId, mechanic) => {
        const [admins] = await kapcsolat.query(
            `SELECT id
             FROM users
             WHERE id = ? AND role = 'admin' AND is_active = 1`,
            [adminId]
        );

        if (admins.length === 0) {
            const error = new Error("Administrator account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [existingUsers] = await kapcsolat.query(
            "SELECT id FROM users WHERE email = ?",
            [mechanic.email]
        );

        if (existingUsers.length > 0) {
            const error = new Error("An account with this email already exists.");
            error.statusCode = 409;
            throw error;
        }

        const passwordHash = await bcrypt.hash(mechanic.password, 12);

        const [result] = await kapcsolat.query(
            `INSERT INTO users
                (full_name, email, phone, password_hash, role, is_active)
             VALUES (?, ?, ?, ?, 'mechanic', 1)`,
            [
                mechanic.full_name,
                mechanic.email,
                mechanic.phone || null,
                passwordHash
            ]
        );

        return result.insertId;
    },

    getAdminMechanics: async (adminId) => {
        const [admins] = await kapcsolat.query(
            `SELECT id FROM users
             WHERE id = ? AND role = 'admin' AND is_active = 1`,
            [adminId]
        );

        if (admins.length === 0) {
            const error = new Error("Administrator account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [rows] = await kapcsolat.query(
            `SELECT id, full_name, email
             FROM users
             WHERE role = 'mechanic' AND is_active = 1
             ORDER BY full_name`
        );

        return rows;
    },

    getAdminRepairs: async (adminId) => {
        const [admins] = await kapcsolat.query(
            `SELECT id FROM users
             WHERE id = ? AND role = 'admin' AND is_active = 1`,
            [adminId]
        );

        if (admins.length === 0) {
            const error = new Error("Administrator account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [rows] = await kapcsolat.query(
            `SELECT
                r.id, r.customer_id, r.vehicle_id, r.mechanic_id,
                r.service_category, r.customer_description, r.status,
                r.requested_at, r.scheduled_at,
                v.brand AS vehicle_brand, v.model AS vehicle_model,
                v.registration_number, c.full_name AS customer_name
             FROM repairs r
             INNER JOIN vehicles v ON v.id = r.vehicle_id
             INNER JOIN users c ON c.id = r.customer_id
             WHERE r.status = 'pending'
             ORDER BY r.requested_at ASC`
        );

        return rows;
    },

    assignRepair: async (repairId, adminId, mechanicId, scheduledAt) => {
        const connection = await kapcsolat.getConnection();

        try {
            await connection.beginTransaction();

            const [admins] = await connection.query(
                `SELECT id FROM users
                 WHERE id = ? AND role = 'admin' AND is_active = 1`,
                [adminId]
            );

            if (admins.length === 0) {
                const error = new Error("Administrator account was not found or is inactive.");
                error.statusCode = 404;
                throw error;
            }

            const [mechanics] = await connection.query(
                `SELECT id FROM users
                 WHERE id = ? AND role = 'mechanic' AND is_active = 1`,
                [mechanicId]
            );

            if (mechanics.length === 0) {
                const error = new Error("Selected mechanic was not found or is inactive.");
                error.statusCode = 400;
                throw error;
            }

            const [repairs] = await connection.query(
                `SELECT id, status, scheduled_at
                 FROM repairs
                 WHERE id = ?
                 FOR UPDATE`,
                [repairId]
            );

            if (repairs.length === 0) {
                const error = new Error("Repair request not found.");
                error.statusCode = 404;
                throw error;
            }

            if (repairs[0].status !== "pending") {
                const error = new Error("Only pending requests can be approved and assigned.");
                error.statusCode = 409;
                throw error;
            }

            await connection.query(
                `UPDATE repairs
                 SET mechanic_id = ?,
                     scheduled_at = COALESCE(?, scheduled_at),
                     status = 'confirmed'
                 WHERE id = ?`,
                [mechanicId, scheduledAt, repairId]
            );

            await connection.commit();
            return true;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    rejectRepair: async (repairId, adminId) => {
        const [admins] = await kapcsolat.query(
            `SELECT id FROM users
             WHERE id = ? AND role = 'admin' AND is_active = 1`,
            [adminId]
        );

        if (admins.length === 0) {
            const error = new Error("Administrator account was not found or is inactive.");
            error.statusCode = 404;
            throw error;
        }

        const [result] = await kapcsolat.query(
            `UPDATE repairs
             SET status = 'rejected'
             WHERE id = ? AND status = 'pending'`,
            [repairId]
        );

        return result.affectedRows === 1;
    }
};
