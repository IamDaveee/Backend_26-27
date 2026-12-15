const express = require("express");
const controller = require("../controller/controller");
const router = express.Router();

// User endpoints.
router.get("/felhasznalok", controller.getFelhasznalok);
router.post("/registration", controller.registerUser);
router.post("/login", controller.LoginUser);

// Customer vehicle endpoints.
router.get("/vehicles", controller.getCustomerVehicles);
router.post("/vehicles", controller.createVehicle);

// Customer repair request endpoints.
router.post("/repairs", controller.createRepair);
router.get("/repairs", controller.getCustomerRepairs);
router.get("/repairs/:id", controller.getCustomerRepairById);
router.patch("/repairs/:id/cancel", controller.cancelRepair);

// Mechanic endpoints.
router.get("/mechanic/repairs", controller.getMechanicRepairs);
router.get("/mechanic/repairs/:id", controller.getMechanicRepairById);
router.patch("/mechanic/repairs/:id", controller.updateMechanicRepair);

// Admin endpoints: available for Postman until an admin view is added.
router.get("/admin/repairs", controller.getAdminRepairs);
router.get("/admin/mechanics", controller.getAdminMechanics);
router.post("/admin/mechanics", controller.createMechanic);
router.patch("/admin/repairs/:id/assign", controller.assignRepair);
router.patch("/admin/repairs/:id/reject", controller.rejectRepair);

router.get
router.post
router.put
router.patch
router.delete

module.exports = router;