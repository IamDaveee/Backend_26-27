const mysql=require("mysql2/promise")
const kapcsolat=mysql.createPool({
    host: "localhost",
    user: "root",
    password: "",
    database: "forum"
})

module.exports={
    felhasznalok: async ()=>{
        const [rows]=await kapcsolat.query(`
            SELECT felhasznalo.id, felhasznalo.veznev, felhasznalo.utonev, felhasznalo.email FROM felhasznalo 
        `)
        return rows
    },
    hirfolyam: async ()=>{
        const [rows]=await kapcsolat.query(`
            SELECT hirfolyam.id, hirfolyam.megnevezes, concat(felhasznalo.veznev, " ", felhasznalo.utonev) as moderator FROM hirfolyam, felhasznalo WHERE hirfolyam.moderator=felhasznalo.id
        `)
        return rows
    },
    kereses: async (nev)=>{
        const [rows]=await kapcsolat.query(`
            SELECT felhasznalo.id, concat(felhasznalo.veznev, " ", felhasznalo.utonev) as nev, felhasznalo.email FROM felhasznalo WHERE concat(felhasznalo.veznev, " ", felhasznalo.utonev) LIKE concat("%", ?, "%")
        `, [nev])
        return rows
    },
    keresesId: async (id)=>{
        const [rows]=await kapcsolat.query(`
            SELECT f.id, f.veznev, f.utonev, f.email, DATE_FORMAT(f.utolso, "%Y-%m-%d") as utolso FROM felhasznalo f WHERE f.id=?
        `, [id])
        if (rows.length==0) {
            throw new Error("Hiba. Nem található a keresett felhasználó")
        }
        return rows
    },
    felhasznaloStatisztika: async (id)=>{
        const [rows]=await kapcsolat.query(`
            SELECT
                CONCAT(f.veznev, " ", f.utonev) AS nev,
                COUNT(u.id) AS uzenetek_szama,
                COUNT(DISTINCT u.h_id) AS hirfolyamok_szama,
                MIN(u.kuldido) AS legkorabbi_uzenet,
                MAX(u.kuldido) AS legkesobbi_uzenet
            FROM felhasznalo f
            LEFT JOIN uzenet u ON f.id = u.f_id
            WHERE f.id = ?
            GROUP BY f.id, f.veznev, f.utonev;
        `, [id])
        if (rows.length==0) {
            throw new Error("Hiba. Nem található a keresett felhasználó")
        }
        return rows
    }
}