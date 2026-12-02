const express=require("express")
const router=express.Router()
const controller=require("../controller/controller")

router.post("/hirfolyam", controller.postHirfolyam)
router.post("/uzenet", controller.postUzenet)

module.exports = router