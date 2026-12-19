const model = require("../model/model");

const serviceCategories = [
    "engine",
    "electronics",
    "diagnostics",
    "general_service",
    "brakes",
    "suspension",
    "other"
];

function validId(value) {
    return Number.isInteger(Number(value)) && Number(value) > 0;
}

exports.getFelhasznalok = async (req, res) => {
    try {
        const felhasznalok = await model.felhasznalok();
        return res.status(200).json(felhasznalok);
    } catch (e) {
        console.error("Get users error:", e);
        return res.status(500).json({ error: "Unable to retrieve users." });
    }
};

exports.registerUser = async (req, res) => {
    try {
        const { full_name, email, phone, password } = req.body;

        if (!full_name || !email || !password) {
            return res.status(400).json({
                error: "Full name, email and password are required."
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email.trim())) {
            return res.status(400).json({ error: "Invalid email address." });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: "Password must be at least 8 characters long."
            });
        }

        const registration = await model.registration(
            full_name.trim(),
            email.trim().toLowerCase(),
            phone,
            password
        );

        return res.status(201).json({
            message: "Registration successful.",
            user: {
                id: registration.insertId,
                full_name: full_name.trim(),
                email: email.trim().toLowerCase(),
                phone: phone || null,
                role: "customer"
            }
        });
    } catch (e) {
        console.error("Registration error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "An internal server error occurred."
        });
    }
};

exports.LoginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: "Email and password are required."
            });
        }

        const user = await model.loginUser(email.trim().toLowerCase(), password);

        //generate session
        req.session.regenerate((error) => {
            if (error) {
                console.error("Session regeneration error:", error);
        
                return res.status(500).json({
                    error: "Unable to create session."
                });
            }
        
            req.session.user = {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                phone: user.phone,
                role: user.role
            };
        
            return req.session.save((saveError) => {
                if (saveError) {
                    console.error("Session save error:", saveError);
        
                    return res.status(500).json({
                        error: "Unable to save session."
                    });
                }
        
                return res.status(200).json({
                    message: "Login successful!",
                    user: req.session.user
                });
            });
        });
    } catch (e) {
        console.error("Login error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "An internal server error occurred."
        });
    }
};

exports.getCustomerVehicles = async (req, res) => {
    try {
        const customerId = req.session.user.id;

        if (!validId(customerId)) {
            return res.status(400).json({ error: "Invalid customer session." });
        }

        const vehicles = await model.getCustomerVehicles(customerId);
        return res.status(200).json({ vehicles });
    } catch (e) {
        console.error("Get customer vehicles error:", e);
        return res.status(500).json({ error: "Unable to retrieve vehicles." });
    }
};

exports.createVehicle = async (req, res) => {
    try {
        const {
            brand,
            model: vehicleModel,
            year,
            vin,
            registration_number,
            engine_type,
            mileage
        } = req.body;

        const customerId = req.session.user.id;

        if (!validId(customerId)) {
            return res.status(400).json({ error: "Invalid customer session." });
        }

        if (!brand || !vehicleModel || !vin) {
            return res.status(400).json({
                error: "Vehicle make, model and VIN are required."
            });
        }

        const normalizedVin = vin.trim().toUpperCase();

        if (normalizedVin.length !== 17) {
            return res.status(400).json({
                error: "VIN must contain exactly 17 characters."
            });
        }

        const parsedYear = year === "" || year === undefined || year === null
            ? null
            : Number(year);
        const parsedMileage = mileage === "" || mileage === undefined || mileage === null
            ? 0
            : Number(mileage);

        if (parsedYear !== null &&
            (!Number.isInteger(parsedYear) || parsedYear < 1886 || parsedYear > 2100)) {
            return res.status(400).json({ error: "Invalid vehicle year." });
        }

        if (!Number.isInteger(parsedMileage) || parsedMileage < 0) {
            return res.status(400).json({ error: "Mileage must be a non-negative whole number." });
        }

        const vehicleId = await model.createVehicle(customerId, {
            brand: brand.trim(),
            model: vehicleModel.trim(),
            year: parsedYear,
            vin: normalizedVin,
            registration_number: registration_number?.trim() || null,
            engine_type: engine_type?.trim() || null,
            mileage: parsedMileage
        });

        return res.status(201).json({
            message: "Vehicle saved successfully.",
            vehicle: {
                id: vehicleId,
                customer_id: customerId,
                brand: brand.trim(),
                model: vehicleModel.trim(),
                year: parsedYear,
                vin: normalizedVin,
                registration_number: registration_number?.trim() || null,
                engine_type: engine_type?.trim() || null,
                mileage: parsedMileage
            }
        });
    } catch (e) {
        console.error("Create vehicle error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to save vehicle."
        });
    }
};

exports.createRepair = async (req, res) => {
    try {
        const {
            vehicle_id,
            service_category,
            customer_description,
            scheduled_at
        } = req.body;

        const customerId = req.session.user.id;
        const vehicleId = Number(vehicle_id);

        if (!validId(customerId) || !validId(vehicleId)) {
            return res.status(400).json({
                error: "A valid session and vehicle_id are required."
            });
        }

        if (!serviceCategories.includes(service_category)) {
            return res.status(400).json({
                error: "Please select a valid service category."
            });
        }

        if (typeof customer_description !== "string" ||
            customer_description.trim().length < 5) {
            return res.status(400).json({
                error: "Please provide a description of at least 5 characters."
            });
        }

        let scheduledAt = null;

        if (scheduled_at) {
            if (typeof scheduled_at !== "string") {
                return res.status(400).json({
                    error: "Invalid requested appointment date."
                });
            }

            const normalizedDate = scheduled_at.replace("T", " ");
            const parsedDate = new Date(scheduled_at);

            if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
                return res.status(400).json({
                    error: "The requested appointment must be a valid future date."
                });
            }

            scheduledAt = normalizedDate.length === 16
                ? `${normalizedDate}:00`
                : normalizedDate;
        }

        const repairId = await model.createRepair(
            customerId,
            vehicleId,
            service_category,
            customer_description.trim(),
            scheduledAt
        );

        const repair = await model.getCustomerRepairById(repairId, customerId);

        return res.status(201).json({
            message: "Repair request submitted successfully. It is waiting for approval.",
            repair
        });
    } catch (e) {
        console.error("Create repair error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to create repair request."
        });
    }
};

exports.getCustomerRepairs = async (req, res) => {
    try {
        const customerId = req.session.user.id;

        if (!validId(customerId)) {
            return res.status(400).json({ error: "Invalid customer session." });
        }

        const repairs = await model.getCustomerRepairs(customerId);
        return res.status(200).json({ repairs });
    } catch (e) {
        console.error("Get repairs error:", e);
        return res.status(500).json({
            error: "Unable to retrieve repair requests."
        });
    }
};

exports.getCustomerRepairById = async (req, res) => {
    try {
        const repairId = Number(req.params.id);
        const customerId = req.session.user.id;

        if (!validId(repairId) || !validId(customerId)) {
            return res.status(400).json({
                error: "Invalid repair ID or customer session."
            });
        }

        const repair = await model.getCustomerRepairById(repairId, customerId);

        if (!repair) {
            return res.status(404).json({ error: "Repair request not found." });
        }

        return res.status(200).json({ repair });
    } catch (e) {
        console.error("Get repair error:", e);
        return res.status(500).json({ error: "Unable to retrieve repair request." });
    }
};

exports.cancelRepair = async (req, res) => {
    try {
        const repairId = Number(req.params.id);
        const customerId = req.session.user.id;

        if (!validId(repairId) || !validId(customerId)) {
            return res.status(400).json({
                error: "Invalid repair ID or customer session."
            });
        }

        const result = await model.cancelRepair(repairId, customerId);

        if (result.notFound) {
            return res.status(404).json({ error: "Repair request not found." });
        }

        if (!result.cancelled) {
            return res.status(409).json({
                error: `This repair cannot be cancelled while its status is '${result.status}'.`
            });
        }

        return res.status(200).json({
            message: "Repair request cancelled successfully."
        });
    } catch (e) {
        console.error("Cancel repair error:", e);
        return res.status(500).json({ error: "Unable to cancel repair request." });
    }
};

// Mechanic endpoints.
exports.getMechanicRepairs = async (req, res) => {
    try {
        const mechanicId = req.session.user.id;

        if (!validId(mechanicId)) {
            return res.status(400).json({ error: "Invalid mechanic session." });
        }

        const result = await model.getMechanicRepairs(mechanicId);
        return res.status(200).json(result);
    } catch (e) {
        console.error("Get mechanic repairs error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to retrieve mechanic repairs."
        });
    }
};

exports.getMechanicRepairById = async (req, res) => {
    try {
        const repairId = Number(req.params.id);
        const mechanicId = req.session.user.id;

        if (!validId(repairId) || !validId(mechanicId)) {
            return res.status(400).json({
                error: "Invalid repair ID or mechanic session."
            });
        }

        const repair = await model.getMechanicRepairById(repairId, mechanicId);

        if (!repair) {
            return res.status(404).json({ error: "Assigned repair not found." });
        }

        return res.status(200).json({ repair });
    } catch (e) {
        console.error("Get mechanic repair error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to retrieve repair."
        });
    }
};

exports.updateMechanicRepair = async (req, res) => {
    try {
        const repairId = Number(req.params.id);
        const mechanicId = req.session.user.id;
        const {
            diagnosis,
            work_performed,
            parts_used,
            status,
            final_cost
        } = req.body;

        if (!validId(repairId) || !validId(mechanicId)) {
            return res.status(400).json({
                error: "Invalid repair ID or mechanic session."
            });
        }

        if (status && ![
            "confirmed",
            "in_progress",
            "waiting_for_parts",
            "completed"
        ].includes(status)) {
            return res.status(400).json({ error: "Invalid repair status." });
        }

        if (diagnosis !== undefined && diagnosis !== null &&
            typeof diagnosis !== "string") {
            return res.status(400).json({ error: "Diagnosis must be text." });
        }

        if (work_performed !== undefined && work_performed !== null &&
            typeof work_performed !== "string") {
            return res.status(400).json({ error: "Work performed must be text." });
        }

        const parts = parts_used === undefined ? [] : parts_used;

        if (!Array.isArray(parts)) {
            return res.status(400).json({ error: "parts_used must be an array." });
        }

        for (const part of parts) {
            if (
                !part ||
                typeof part.name !== "string" ||
                !part.name.trim() ||
                !Number.isInteger(Number(part.quantity)) ||
                Number(part.quantity) < 1 ||
                !Number.isFinite(Number(part.unit_price ?? 0)) ||
                Number(part.unit_price ?? 0) < 0
            ) {
                return res.status(400).json({
                    error: "Each part needs a name, positive whole-number quantity and non-negative unit price."
                });
            }
        }

        let parsedFinalCost;

        if (final_cost !== undefined && final_cost !== null && final_cost !== "") {
            parsedFinalCost = Number(final_cost);

            if (!Number.isFinite(parsedFinalCost) || parsedFinalCost < 0) {
                return res.status(400).json({
                    error: "Final cost must be a non-negative number."
                });
            }
        }

        const nextStatus = await model.updateMechanicRepair(
            repairId,
            mechanicId,
            {
                diagnosis: diagnosis ?? "",
                work_performed: work_performed ?? "",
                parts_used: parts.map(part => ({
                    name: part.name.trim(),
                    part_number: part.part_number || "",
                    quantity: Number(part.quantity),
                    unit_price: Number(part.unit_price ?? 0)
                })),
                status,
                final_cost: parsedFinalCost
            }
        );

        const repair = await model.getMechanicRepairById(repairId, mechanicId);

        return res.status(200).json({
            message: "Repair updated successfully.",
            status: nextStatus,
            repair
        });
    } catch (e) {
        console.error("Update mechanic repair error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to update repair."
        });
    }
};

// Admin endpoints for approving and assigning customer requests.
exports.getAdminRepairs = async (req, res) => {
    try {
        const adminId = req.session.user.id;

        if (!validId(adminId)) {
            return res.status(400).json({ error: "Invalid administrator session." });
        }

        const repairs = await model.getAdminRepairs(adminId);
        return res.status(200).json({ repairs });
    } catch (e) {
        console.error("Get admin repairs error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to retrieve pending requests."
        });
    }
};

exports.createMechanic = async (req, res) => {
    try {
        const { full_name, email, phone, password } = req.body;
        const adminId = req.session.user.id;

        if (!validId(adminId)) {
            return res.status(400).json({
                error: "Invalid administrator session."
            });
        }

        if (
            typeof full_name !== "string" ||
            !full_name.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                error: "Full name, email and password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({ error: "Invalid email address." });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: "Password must be at least 8 characters long."
            });
        }

        const mechanicId = await model.createMechanic(adminId, {
            full_name: full_name.trim(),
            email: normalizedEmail,
            phone: typeof phone === "string" ? phone.trim() : null,
            password
        });

        return res.status(201).json({
            message: "Mechanic account created successfully.",
            mechanic: {
                id: mechanicId,
                full_name: full_name.trim(),
                email: normalizedEmail,
                phone: typeof phone === "string" && phone.trim() ? phone.trim() : null,
                role: "mechanic",
                is_active: 1
            }
        });
    } catch (e) {
        console.error("Create mechanic error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.code === "ER_DUP_ENTRY"
                ? "An account with this email already exists."
                : e.message || "Unable to create mechanic account."
        });
    }
};

exports.getAdminMechanics = async (req, res) => {
    try {
        const adminId = req.session.user.id;

        if (!validId(adminId)) {
            return res.status(400).json({ error: "Invalid administrator session." });
        }

        const mechanics = await model.getAdminMechanics(adminId);
        return res.status(200).json({ mechanics });
    } catch (e) {
        console.error("Get admin mechanics error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to retrieve mechanics."
        });
    }
};

exports.assignRepair = async (req, res) => {
    try {
        const repairId = Number(req.params.id);
        const adminId = req.session.user.id;
        const mechanicId = Number(req.body.mechanic_id);
        let scheduledAt = req.body.scheduled_at || null;

        if (scheduledAt) {
            scheduledAt = String(scheduledAt).replace("T", " ");
            if (scheduledAt.length === 16) {
                scheduledAt += ":00";
            }
        }

        if (!validId(repairId) || !validId(adminId) || !validId(mechanicId)) {
            return res.status(400).json({
                error: "Valid repair ID and mechanic ID are required."
            });
        }

        await model.assignRepair(repairId, adminId, mechanicId, scheduledAt);

        return res.status(200).json({
            message: "Repair approved and assigned successfully."
        });
    } catch (e) {
        console.error("Assign repair error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to assign repair."
        });
    }
};

exports.rejectRepair = async (req, res) => {
    try {
        const repairId = Number(req.params.id);
        const adminId = req.session.user.id;

        if (!validId(repairId) || !validId(adminId)) {
            return res.status(400).json({
                error: "Invalid repair ID or administrator session."
            });
        }

        const rejected = await model.rejectRepair(repairId, adminId);

        if (!rejected) {
            return res.status(409).json({
                error: "Only pending requests can be rejected."
            });
        }

        return res.status(200).json({
            message: "Repair request rejected."
        });
    } catch (e) {
        console.error("Reject repair error:", e);
        return res.status(e.statusCode || 500).json({
            error: e.message || "Unable to reject repair."
        });
    }
};
exports.getCurrentUser = async (req, res) => {
    if (!req.session.user) {
        return res.status(401).json({
            error: "You are not logged in."
        });
    }

    return res.status(200).json({
        user: req.session.user
    });
};
exports.logoutUser = (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error("Logout error:", error);

            return res.status(500).json({
                error: "Unable to log out."
            });
        }

        res.clearCookie("wrenchdesk.sid");

        return res.status(200).json({
            message: "Logged out successfully."
        });
    });
};