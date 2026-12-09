-- Mechanical Repair Shop Management System
-- MySQL 8.0+
-- Demo accounts use the same test password: password
-- Change all demo passwords before deploying this application.

CREATE DATABASE IF NOT EXISTS repair_shop
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE repair_shop;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS repairs;
DROP TABLE IF EXISTS vehicles;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- =========================================================
-- 1. USERS
-- Customers, mechanics and administrators share this table.
-- =========================================================

CREATE TABLE users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password_hash VARCHAR(255) NULL,
    phone VARCHAR(30) NULL,
    role ENUM('customer', 'mechanic', 'admin') NOT NULL DEFAULT 'customer',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_users_email (email),
    KEY idx_users_role_active (role, is_active)
) ENGINE=InnoDB;

-- =========================================================
-- 2. VEHICLES
-- Each vehicle belongs to a customer.
-- =========================================================

CREATE TABLE vehicles (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id INT UNSIGNED NOT NULL,
    brand VARCHAR(50) NOT NULL,
    model VARCHAR(70) NOT NULL,
    year SMALLINT UNSIGNED NULL,
    vin CHAR(17) NOT NULL,
    registration_number VARCHAR(15) NULL,
    engine_type VARCHAR(60) NULL,
    mileage INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (id),
    UNIQUE KEY uq_vehicles_vin (vin),
    KEY idx_vehicles_customer (customer_id),

    CONSTRAINT fk_vehicle_customer
        FOREIGN KEY (customer_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT chk_vehicle_year
        CHECK (year IS NULL OR year BETWEEN 1886 AND 2100)
) ENGINE=InnoDB;

-- =========================================================
-- 3. REPAIRS
-- A reservation, its assignment and repair record.
-- parts_used is a JSON array of part objects.
-- =========================================================

CREATE TABLE repairs (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_id INT UNSIGNED NOT NULL,
    vehicle_id INT UNSIGNED NOT NULL,
    mechanic_id INT UNSIGNED NULL,

    service_category ENUM(
        'engine',
        'electronics',
        'diagnostics',
        'general_service',
        'brakes',
        'suspension',
        'other'
    ) NOT NULL,

    customer_description TEXT NOT NULL,
    diagnosis TEXT NULL,
    work_performed TEXT NULL,
    parts_used JSON NULL,

    status ENUM(
        'pending',
        'confirmed',
        'in_progress',
        'waiting_for_parts',
        'completed',
        'rejected',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',

    requested_at DATETIME NOT NULL,
    scheduled_at DATETIME NULL,
    started_at DATETIME NULL,
    completed_at DATETIME NULL,

    estimated_cost DECIMAL(10,2) NULL,
    final_cost DECIMAL(10,2) NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (id),

    KEY idx_repairs_status_date (status, scheduled_at),
    KEY idx_repairs_mechanic (mechanic_id, status, scheduled_at),
    KEY idx_repairs_customer (customer_id, created_at),
    KEY idx_repairs_vehicle (vehicle_id, created_at),
    KEY idx_repairs_completed (status, completed_at),

    CONSTRAINT fk_repair_customer
        FOREIGN KEY (customer_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT fk_repair_vehicle
        FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT fk_repair_mechanic
        FOREIGN KEY (mechanic_id) REFERENCES users(id)
        ON DELETE RESTRICT ON UPDATE CASCADE,

    CONSTRAINT chk_repair_costs
        CHECK (
            (estimated_cost IS NULL OR estimated_cost >= 0)
            AND (final_cost IS NULL OR final_cost >= 0)
        )
) ENGINE=InnoDB;

-- =========================================================
-- DEMO USERS
-- Demo password for all accounts: password
-- This is a valid bcrypt hash for the demo password. Change it before deployment.
-- =========================================================

INSERT INTO users
    (id, full_name, email, password_hash, phone, role)
VALUES
    (1, 'Alex Morgan', 'alex.customer@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 30 111 2233', 'customer'),
    (2, 'Emma Taylor', 'emma.customer@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 20 222 3344', 'customer'),
    (3, 'Daniel Smith', 'daniel.customer@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 70 333 4455', 'customer'),

    (4, 'Peter Kovacs', 'peter.mechanic@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 30 444 5566', 'mechanic'),
    (5, 'Mark Nagy', 'mark.mechanic@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 20 555 6677', 'mechanic'),
    (6, 'Adam Toth', 'adam.mechanic@example.com', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 70 666 7788', 'mechanic'),

    (7, 'Workshop Administrator', 'admin@repairshop.local', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', '+36 1 777 8899', 'admin');

-- =========================================================
-- DEMO VEHICLES
-- VINs below are fictional sample identifiers.
-- =========================================================

INSERT INTO vehicles
    (id, customer_id, brand, model, year, vin, registration_number, engine_type, mileage)
VALUES
    (1, 1, 'BMW', '320d E90', 2006, 'WBA00000000000001', 'ABC-123', '2.0 Diesel', 248500),
    (2, 1, 'Volkswagen', 'Golf VII', 2016, 'WVW00000000000002', 'DEF-456', '1.6 TDI', 172000),
    (3, 2, 'Audi', 'A4 B8', 2012, 'WAU00000000000003', 'GHI-789', '2.0 TDI', 211300),
    (4, 3, 'Ford', 'Focus', 2018, 'WF000000000000004', 'JKL-012', '1.5 EcoBoost', 98500);

-- =========================================================
-- DEMO REPAIRS
-- Dates are examples around 9 December 2026.
-- =========================================================

INSERT INTO repairs
    (
        id, customer_id, vehicle_id, mechanic_id,
        service_category, customer_description, diagnosis,
        work_performed, parts_used, status,
        requested_at, scheduled_at, started_at, completed_at,
        estimated_cost, final_cost
    )
VALUES
    (
        1, 1, 1, 4,
        'engine',
        'Engine oil service and oil filter replacement.',
        'Routine maintenance due based on mileage.',
        'Replaced engine oil and oil filter. Checked for leaks.',
        JSON_ARRAY(
            JSON_OBJECT('name', 'Engine oil 5W-30', 'part_number', 'OIL-530', 'quantity', 5, 'unit_price', 4200),
            JSON_OBJECT('name', 'Oil filter', 'part_number', 'HU-816X', 'quantity', 1, 'unit_price', 3500)
        ),
        'completed',
        '2026-12-07 10:15:00',
        '2026-12-09 08:00:00',
        '2026-12-09 08:10:00',
        '2026-12-09 09:20:00',
        32000.00,
        24500.00
    ),
    (
        2, 1, 2, 5,
        'diagnostics',
        'Check engine light is illuminated. Vehicle drives normally.',
        'Diagnostic scan indicates an emissions-related fault. Further inspection required.',
        NULL,
        JSON_ARRAY(),
        'in_progress',
        '2026-12-08 14:30:00',
        '2026-12-09 09:30:00',
        '2026-12-09 09:40:00',
        NULL,
        18000.00,
        NULL
    ),
    (
        3, 2, 3, 4,
        'electronics',
        'Intermittent parking sensor warning.',
        'Rear parking sensor signal is intermittent.',
        NULL,
        JSON_ARRAY(),
        'waiting_for_parts',
        '2026-12-06 11:00:00',
        '2026-12-09 11:00:00',
        '2026-12-09 11:15:00',
        NULL,
        45000.00,
        NULL
    ),
    (
        4, 3, 4, 6,
        'brakes',
        'Brake pads make noise while braking.',
        NULL,
        NULL,
        JSON_ARRAY(),
        'confirmed',
        '2026-12-08 16:20:00',
        '2026-12-09 13:00:00',
        NULL,
        NULL,
        65000.00,
        NULL
    ),
    (
        5, 2, 3, NULL,
        'general_service',
        'Requesting an oil and filter service next week.',
        NULL,
        NULL,
        NULL,
        'pending',
        '2026-12-09 08:30:00',
        NULL,
        NULL,
        NULL,
        NULL,
        NULL
    ),
    (
        6, 1, 1, 5,
        'suspension',
        'Knocking noise from the front suspension.',
        'Worn front stabilizer link identified.',
        'Replaced front stabilizer links and performed a road test.',
        JSON_ARRAY(
            JSON_OBJECT('name', 'Front stabilizer link', 'part_number', 'STAB-001', 'quantity', 2, 'unit_price', 8500)
        ),
        'completed',
        '2026-11-28 09:00:00',
        '2026-12-02 08:00:00',
        '2026-12-02 08:10:00',
        '2026-12-02 10:00:00',
        38000.00,
        34000.00
    ),
    (
        7, 3, 4, NULL,
        'diagnostics',
        'Occasional hesitation during acceleration.',
        NULL,
        NULL,
        NULL,
        'rejected',
        '2026-12-05 12:00:00',
        NULL,
        NULL,
        NULL,
        NULL,
        NULL
    );

-- =========================================================
-- QUICK VERIFICATION QUERIES
-- =========================================================

SELECT id, full_name, email, role FROM users ORDER BY id;

SELECT id, customer_id, brand, model, vin FROM vehicles ORDER BY id;

SELECT
    id,
    customer_id,
    vehicle_id,
    mechanic_id,
    service_category,
    status,
    scheduled_at,
    completed_at
FROM repairs
ORDER BY id;
