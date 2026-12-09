const express = require("express")
const cors = require("cors")
const routes = require("./routes/routes")
const app = express()

app.use(cors())
app.use(express.json())
app.use(express.static('public'))
app.use(express.urlencoded({extended: true}))
app.use('/api', routes)


app.get('/', (req,res)=>{
    res.sendFile(__dirname + '/public/login.html')
})

app.listen(3000, (req, res)=>{
    console.log("http://localhost:3000");
    
})