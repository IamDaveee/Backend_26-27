require("dotenv").config()
const mysql=require("mysql2/promise")
const kapcsolat=mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
})

function generateTracingNumber(customer_id){
    let date=new Date(Date.now())
    let trackingNumber=`PKG-${date.getFullYear()}${date.getMonth()+1}${date.getDate()}-${customer_id}${date.getHours() + date.getMinutes()}${date.getSeconds() + date.getMilliseconds()}`
    return trackingNumber
}

module.exports = {
    customers: async () =>{
        const [customers] = await kapcsolat.query(`
            SELECT customers.id, customers.full_name, customers.email, customers.phone FROM customers
        `)
        return customers
    },

    customerId: async (id) => {
        const [customer] = await kapcsolat.query(`
            SELECT id, full_name, email, phone
            FROM customers
            WHERE id = ?
        `, [id])
        return customer.length > 0 ? customer[0] : null;
    },
    
    postCustomer: async (full_name, email, phone) => {
        const [customer] = await kapcsolat.query(
            `SELECT id FROM customers WHERE email = ?
        `, [email])
    
        if (customer.length > 0) {
            const error = new Error("Email is already registered")
            error.statusCode = 409
            throw error
        }
    
        const [insert] = await kapcsolat.query(
            `INSERT INTO customers (full_name, email, phone)
             VALUES (?, ?, ?)
        `, [full_name, email, phone]
        )
    
        return {
            id: insert.insertId,
            full_name,
            email,
            phone
        }
    },
    packages: async () => {
        const [packages]=await kapcsolat.query(`
            SELECT packages.*, customers.full_name FROM packages JOIN customers ON packages.customer_id = customers.id
        `)
        return packages
    },
    packagesByStatus: async (status) => {
        const [packages] = await kapcsolat.query(`
            SELECT packages.*, customers.full_name
            FROM packages
            JOIN customers ON packages.customer_id = customers.id
            WHERE packages.status = ?
        `, [status])
    
        return packages
    },
    packagesByCustomer: async (customerId) => {
        const [packages] = await kapcsolat.query(`
            SELECT packages.*, customers.full_name
            FROM packages
            JOIN customers ON packages.customer_id = customers.id
            WHERE packages.customer_id = ?
        `, [customerId])
    
        return packages
    },
    searchPackages: async (search) => {
        const [packages] = await kapcsolat.query(`
            SELECT packages.*, customers.full_name
            FROM packages
            JOIN customers ON packages.customer_id = customers.id
            WHERE packages.tracking_number LIKE ?
            OR packages.destination LIKE ?
        `, [`%${search}%`, `%${search}%`])
    
        return packages
    },
    packageId: async (id) => {
        const [packages] = await kapcsolat.query(`
            SELECT
                packages.id,
                packages.customer_id,
                packages.tracking_number,
                packages.destination,
                packages.status,
                packages.created_at,
                customers.full_name,
                customers.email,
                customers.phone
            FROM packages
            JOIN customers ON packages.customer_id = customers.id
            WHERE packages.id = ?
        `, [id])
    
        return packages.length > 0 ? packages[0] : null;
    },
    packageUpdates: async (id) => {
        const [packageExists] = await kapcsolat.query(
            `SELECT id FROM packages WHERE id = ?`
        , [id])
        if (packageExists.length === 0) {
            const error = new Error("Package doesn't exist");
            error.statusCode = 404
            throw error
        }

        const [updates] = await kapcsolat.query(`
            SELECT
                d.status,
                d.description,
                d.created_at
            FROM delivery_updates d
            JOIN packages p ON p.id = d.package_id
            WHERE p.id = ?
            ORDER BY d.created_at ASC
        `, [id])
        return updates
    },
    postPackage: async (customer_id, destination)=>{
        let trackingNumber=generateTracingNumber(customer_id)

        const [customer] = await kapcsolat.query(`
            SELECT customers.id FROM customers WHERE customers.id = ?
        `, [customer_id])

        if (customer.length != 1) {
            const error = new Error("Customer can not be found!");
            error.statusCode = 404
            throw error
        }

        const [insert] = await kapcsolat.query(`
            INSERT INTO packages
                (customer_id, tracking_number, destination, status)
            VALUES
                (?, ?, ?, 'registered')  
        `, [customer_id, trackingNumber, destination])

        await kapcsolat.query(`
            INSERT INTO delivery_updates
                (package_id, status, description)
            VALUES
                (?, 'registered', 'Package successfully registered.')
        `, [insert.insertId])

        return{
            id: insert.insertId,
            customer_id,
            tracking_number: trackingNumber,
            destination,
            status: "registered"
        }
    },
    updatePackageStatus: async (package_id, newState, description)=>{
        const [deliveryUpdate] = await kapcsolat.query(`
            INSERT INTO delivery_updates
                (package_id, status, description)
            VALUES
                (?,?,?)    
        `, [package_id, newState, description])

        if (!deliveryUpdate.insertId) {
            const error=Error("Failed to insert delivery update!")
            error.statusCode = 500
            throw error
        }

        const [updatePackage] = await kapcsolat.query(`
            UPDATE packages SET packages.status = ? WHERE packages.id = ? 
        `, [newState, package_id])

        if (updatePackage.affectedRows != 1) {
            const error = Error("Failed to update package delivery state!")
            error.statusCode = 500

            await kapcsolat.query(`
                DELETE FROM delivery_updates WHERE delivery_updates.id = ?
            `, [deliveryUpdate.insertId])

            throw error
        }

        return{
            id: package_id,
            status: newState
        }
    }
}