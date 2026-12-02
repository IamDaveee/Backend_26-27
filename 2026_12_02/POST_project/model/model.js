const mysql=require("mysql2/promise")
const kapcsolat=mysql.createPool({
    host: "localhost",
    user: "root",
    password: "",
    database: "forum"
})

module.exports= {
    ujHirfolyam: async (id, megnevezes, moderator)=>{
        const [folyamok]= await kapcsolat.query(`
            SELECT * FROM hirfolyam WHERE hirfolyam.id = ? 
        `, [id])
        if (folyamok.length != 0 ) {
            throw new Error(`A megadott hirfolyam azonosító már létezik: ${id}`)
        }

        const [rows]= await kapcsolat.query(`
            SELECT * FROM felhasznalo WHERE felhasznalo.id = ? 
        `, [moderator])
        if (rows.length == 0 ) {
            throw new Error("A moderátor nem létezik")
        }

        const [response]=await kapcsolat.query(`
            INSERT INTO hirfolyam(hirfolyam.id, hirfolyam.megnevezes, hirfolyam.moderator)VALUES(?, ?, ?)
        `, [id, megnevezes, moderator])
        if (response.length == 0) {
            throw new Error("Nem sikerült az új hírfolyam felvétele")
        }
        return response
    },

    ujUzenet: async(id, tartalom, f_id, h_id, kuldido)=>{
        if (tartalom.length > 100 || tartalom.trim().length == 0) {
            throw new Error("Hibás karakterlánc")
        }

        const [folyamok]= await kapcsolat.query(`
            SELECT * FROM hirfolyam WHERE hirfolyam.id = ? 
        `, [h_id])
        if (folyamok.length == 0 ) {
            throw new Error(`A megadott hirfolyam azonosító nem létezik: ${h_id}`)
        }   

        const [rows]= await kapcsolat.query(`
            SELECT * FROM felhasznalo WHERE felhasznalo.id = ? 
        `, [f_id])
        if (rows.length == 0 ) {
            throw new Error("A felhasználó nem létezik")
        }

        const [response]=await kapcsolat.query(`
            INSERT INTO uzenet(uzenet.id, uzenet.tartalom, uzenet.f_id, uzenet.h_id, uzenet.kuldido) VALUES(?,?,?,?,?)    
        `, [id, tartalom, f_id, h_id, kuldido])
        if (response.length == 0) {
            throw new Error("Sikertelen üzenet rögzítés!")
        }
        return response
    }
}