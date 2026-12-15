const model=require("../model/model")

exports.getFelhasznalok=async (req,res)=>{
    const felhasznalok=await model.felhasznalok()
    res.json(felhasznalok)
}
exports.getHirfolyam=async (req,res)=>{
    const hirfolyam=await model.hirfolyam()
    res.json(hirfolyam)
}
exports.getKereses=async (req,res)=>{
    const nev=req.query.nev
    const kereses=await model.kereses(nev)
    res.json(kereses)
}
exports.getKeresesId=async (req,res)=>{
    const id=req.params.id
    try {
        const kereses=await model.keresesId(id)
        res.json(kereses)  
    } catch (e) {
        res.status(404).json({
            hiba: e.message
        })
    }
}
exports.getFelhsznaloStatisztika=async (req,res)=>{
    const id=req.params.id
    try {
        const kereses=await model.felhasznaloStatisztika(id)
        res.json(kereses)  
    } catch (e) {
        res.status(404).json({
            hiba: e.message
        })
    }
}