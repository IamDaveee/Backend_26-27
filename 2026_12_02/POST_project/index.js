const express = require("express")
const cors = require('cors')
const app=express()
const routes = require("./routes/routes")

app.use(cors());
app.use(express.static("public"))
app.use(express.json())
app.use(express.urlencoded({extended: true}))
app.use("/api", routes)


app.get("/", (req, res)=>{
    res.sendFile(__dirname + "./public/index.html")
})

app.listen(3000, (req,res)=>{
    console.log("A szerver fut: http://localhost:3000");
})