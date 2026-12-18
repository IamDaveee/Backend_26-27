const express=require("express")
const router=express.Router()
const controller=require("../controller/controller")

router.get("/customers", controller.getCustomers)
router.get("/customers/:id", controller.getCustomersId)
router.post("/customers", controller.postCustomers)
router.get("/packages",controller.getPackages)
router.get("/packages/:id",controller.getPackagesId)
router.get("/packages/:id/updates",controller.getPackageUpdates)
router.post("/packages", controller.postPackage)
router.patch("/packages/:id/status", controller.updatePackageStatus)

module.exports=router