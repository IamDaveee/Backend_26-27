const express = require("express");
const controller = require("../controller/controller");
const router = express.Router();
const {
    requireAuth,
    requireRole
} = require("../middleware/auth");

// User endpoints.
router.get("/felhasznalok", requireRole("admin"), controller.getFelhasznalok);
router.post("/registration", controller.registerUser);
router.post("/login", controller.LoginUser);

// Customer vehicle endpoints.
router.get("/vehicles", requireRole("customer"), controller.getCustomerVehicles);
router.post("/vehicles", requireRole("customer"), controller.createVehicle);

// Customer repair request endpoints.
router.post("/repairs", requireRole("customer"), controller.createRepair);
router.get("/repairs", requireRole("customer"), controller.getCustomerRepairs);
router.get("/repairs/:id", requireRole("customer"), controller.getCustomerRepairById);
router.patch("/repairs/:id/cancel", requireRole("customer"), controller.cancelRepair);

// Mechanic endpoints.
router.get("/mechanic/repairs", requireRole("mechanic"), controller.getMechanicRepairs);
router.get("/mechanic/repairs/:id", requireRole("mechanic"), controller.getMechanicRepairById);
router.patch("/mechanic/repairs/:id", requireRole("mechanic"), controller.updateMechanicRepair);

// Admin endpoints: available for Postman until an admin view is added.
router.get("/admin/repairs", requireRole("admin"), controller.getAdminRepairs);
router.get("/admin/mechanics", requireRole("admin"), controller.getAdminMechanics);
router.post("/admin/mechanics", requireRole("admin"), controller.createMechanic);
router.patch("/admin/repairs/:id/assign", requireRole("admin"), controller.assignRepair);
router.patch("/admin/repairs/:id/reject", requireRole("admin"), controller.rejectRepair);

router.get("/me", requireAuth, controller.getCurrentUser);
router.post("/logout", requireAuth, controller.logoutUser);

module.exports = router;