require("dotenv").config();

const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Base route
app.get("/", (req, res) => {
    res.status(200).json({
        message: "Package Delivery API is running!"
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});