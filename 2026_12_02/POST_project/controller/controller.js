const model=require("../model/model")

exports.postHirfolyam = async (req,res)=>{
    try {
        const {id, megnevezes, moderator} = req.body
        const response = await model.ujHirfolyam(id, megnevezes, moderator)
        res.status(200).json({
            id,
            megnevezes
        })
    } catch (e) {
        res.status(404).json({
            error: e.message
        })
    }
}

exports.postUzenet = async (req,res)=>{
    try {
        const {id, tartalom, f_id, h_id, kuldido} = req.body
        const response= await model.ujUzenet(id, tartalom, f_id, h_id, kuldido)
        res.status(201).json({
            message: "Sikeres beszúrás!"
        })
    } catch (e) {
        res.status(404).json({
            error: e.message
        })
    }
}