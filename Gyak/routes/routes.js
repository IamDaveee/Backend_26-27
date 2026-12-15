const express=require("express")
const router=express.Router()
const controller=require("../controller/controller")

router.get("/felhasznalok", controller.getFelhasznalok)
router.get("/hirfolyamok", controller.getHirfolyam)
router.get("/kereses", controller.getKereses)
router.get("/felhasznalok/:id", controller.getKeresesId)
router.get("/felhasznalok/:id/statisztika", controller.getFelhsznaloStatisztika)

module.exports=router