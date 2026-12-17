require("dotenv").config();

const express = require("express")
const cors = require("cors")
const routes = require("./routes/routes")
const app = express()
const PORT=process.env.PORT || 3000

app.use(cors())
app.use(express.json())
app.use(express.static('public'))
app.use(express.urlencoded({extended: true}))
app.use('/api', routes)


app.get('/', (req,res)=>{
    res.sendFile(__dirname + '/public/index.html')
})

app.listen(PORT, (req, res)=>{
    console.log(`http://localhost:${PORT}`);
    
})