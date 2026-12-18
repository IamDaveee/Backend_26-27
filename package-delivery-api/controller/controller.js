const model=require("../model/model")

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^\+?[0-9\s()-]{7,20}$/;

function validateCustomer(full_name, email, phone) {
    if (!full_name || !email) {
        return "Name and email are required.";
    }

    if (!emailRegex.test(email)) {
        return "Invalid email format.";
    }

    if (phone && !phoneRegex.test(phone)) {
        return "Invalid phone number format.";
    }

    return null;
}

const allowedTransitions = {
    registered: ["processing", "cancelled"],
    processing: ["in_transit", "cancelled"],
    in_transit: ["delivered", "cancelled"],
    delivered: [],
    cancelled: []
}

exports.getCustomers = async (req,res)=>{
    const customers = await model.customers()
    res.status(200).json({customers})
}
exports.getCustomersId = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: "Invalid customer ID"
            })
        }
        const customer = await model.customerId(id);
        if (!customer) {
            return res.status(404).json({
                error: "Customer not found"
            })
        }
        return res.status(200).json({ customer });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            error: "Internal server error"
        })
    }
}

exports.postCustomers = async (req, res) => {
    const { full_name, email, phone } = req.body;
    try {
        const validationError = validateCustomer(full_name, email, phone);
        if (validationError) {
            return res.status(400).json({
                error: validationError
            })
        }
        const user = await model.postCustomer(full_name, email, phone);
        return res.status(201).json({
            message: "Customer created successfully",
            user
        })
    } catch (error) {
        console.error(error);
        return res.status(error.statusCode || 500).json({
            error: error.statusCode
                ? error.message
                : "Internal server error"
        })
    }
}
exports.getPackages = async (req, res) => {
    try {
        const { status, customer_id, search } = req.query;
        let packages;
        if (status) {
            packages = await model.packagesByStatus(status);
        }
        else if (customer_id) {
            packages = await model.packagesByCustomer(customer_id);
        }
        else if (search) {
            packages = await model.searchPackages(search);
        }
        else {
            packages = await model.packages();
        }
        res.status(200).json({ packages });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Internal server error"
        })
    }
}
exports.getPackagesId = async (req,res)=>{
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: "Invalid package ID"
            })
        }
        const package = await model.packageId(id);
        if (!package) {
            return res.status(404).json({
                error: "Package not found"
            })
        }
        return res.status(200).json({ package });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            error: "Internal server error"
        })
    }
}
exports.getPackageUpdates = async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                error: "Invalid package ID"
            });
        }
        const updates = await model.packageUpdates(id);
        return res.status(200).json({ updates });
    } catch (error) {
        console.error(error);
        return res.status(error.statusCode || 500).json({
            error: error.statusCode
                ? error.message
                : "Internal server error"
        })
    }
}
exports.postPackage = async (req,res)=>{
    try {
        const customer_id=Number(req.body.customer_id)
        const destination=req.body.destination
        if (!Number.isInteger(customer_id) || customer_id<=0) {
            return res.status(400).json({
                error: "Invalid Customer ID"
            })
        }

        if (typeof destination !== "string" || destination.trim().length === 0 || destination.trim().length > 255) {
            return res.status(400).json({
                error: "Invalid destination"
            });
        }

        const package = await model.postPackage(customer_id, destination)
        return res.status(201).json({
            message: "Package added sucessfully",
            package
        })
    } catch (error) {
        console.error(error);
        return res.status(error.statusCode || 500).json({
            error: error.statusCode
                ? error.message
                : "Internal server error"
        })
    }
}

exports.updatePackageStatus = async (req,res)=>{
    try {
        const packageId = Number(req.params.id)
        const {status, description} = req.body

        if (!Number.isInteger(packageId) || packageId<=0) {
            return res.status(400).json({
                error: "Invalid Package ID"
            })
        }
        if (typeof description !== "string" || description.trim().length === 0 || description.trim().length > 255) {
            return res.status(400).json({
                error: "Invalid description"
            });
        }

        if (!Object.keys(allowedTransitions).includes(status)) {
            return res.status(400).json({
                error: "Invalid package status"
            });
        }

        const packageData = await model.packageId(packageId)
        if (!packageData) {
            return res.status(404).json({
                error: "Package not found"
            })
        }
        const currentStatus=packageData.status

        if (!allowedTransitions[currentStatus].includes(status)) {
            return res.status(409).json({
                error: `Cannot change from ${currentStatus} to ${status}`
            })
        }

        const updatePackage = await model.updatePackageStatus(packageId, status, description)
        return res.status(200).json({
            message: "Package status updated sucefully",
            package: updatePackage
        })
    } catch (error) {
        console.error(error);
        return res.status(error.statusCode || 500).json({
            error: error.statusCode
                ? error.message
                : "Internal server error"
        })
    }
}