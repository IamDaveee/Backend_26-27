-- ==========================================
-- PACKAGE DELIVERY MANAGEMENT SYSTEM
-- Database initialization
-- MySQL 8+
-- Fictional Hungarian sample data
-- ==========================================

CREATE DATABASE IF NOT EXISTS package_delivery
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_hungarian_ci;

USE package_delivery;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS delivery_updates;
DROP TABLE IF EXISTS packages;
DROP TABLE IF EXISTS customers;
SET FOREIGN_KEY_CHECKS = 1;

-- ==========================================
-- TABLE: customers
-- ==========================================

CREATE TABLE customers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(20),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ==========================================
-- TABLE: packages
-- ==========================================

CREATE TABLE packages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_id INT NOT NULL,
    tracking_number VARCHAR(30) NOT NULL UNIQUE,
    destination VARCHAR(255) NOT NULL,
    status ENUM(
        'registered',
        'processing',
        'in_transit',
        'delivered',
        'cancelled'
    ) NOT NULL DEFAULT 'registered',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_package_customer
        FOREIGN KEY (customer_id)
        REFERENCES customers(id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ==========================================
-- TABLE: delivery_updates
-- ==========================================

CREATE TABLE delivery_updates (
    id INT AUTO_INCREMENT PRIMARY KEY,
    package_id INT NOT NULL,
    status ENUM(
        'registered',
        'processing',
        'in_transit',
        'delivered',
        'cancelled'
    ) NOT NULL,
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_update_package
        FOREIGN KEY (package_id)
        REFERENCES packages(id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ==========================================
-- INSERT: CUSTOMERS
-- ==========================================

INSERT INTO customers (full_name, email, phone) VALUES
('Kovács Dávid', 'david.kovacs@example.com', '+36301234567'),
('Nagy Anna', 'anna.nagy@example.com', '+36302345678'),
('Szabó Péter', 'peter.szabo@example.com', '+36303456789'),
('Tóth Eszter', 'eszter.toth@example.com', '+36304567890'),
('Varga Bence', 'bence.varga@example.com', '+36305678901'),
('Kiss Réka', 'reka.kiss@example.com', '+36306789012'),
('Molnár Ádám', 'adam.molnar@example.com', '+36307890123'),
('Horváth Lilla', 'lilla.horvath@example.com', '+36308901234');

-- ==========================================
-- INSERT: PACKAGES
-- ==========================================

INSERT INTO packages
(customer_id, tracking_number, destination, status, created_at)
VALUES
(1, 'PKG-2026-0001', 'Budapest, Hungary', 'delivered', '2026-12-01 09:00:00'),
(1, 'PKG-2026-0002', 'Székesfehérvár, Hungary', 'in_transit', '2026-12-12 10:30:00'),
(2, 'PKG-2026-0003', 'Győr, Hungary', 'processing', '2026-12-13 11:00:00'),
(2, 'PKG-2026-0004', 'Debrecen, Hungary', 'registered', '2026-12-15 08:15:00'),
(3, 'PKG-2026-0005', 'Szeged, Hungary', 'delivered', '2026-12-02 14:00:00'),
(3, 'PKG-2026-0006', 'Pécs, Hungary', 'cancelled', '2026-12-04 12:00:00'),
(4, 'PKG-2026-0007', 'Veszprém, Hungary', 'in_transit', '2026-12-10 16:00:00'),
(5, 'PKG-2026-0008', 'Miskolc, Hungary', 'processing', '2026-12-14 09:30:00'),
(6, 'PKG-2026-0009', 'Eger, Hungary', 'registered', '2026-12-15 13:45:00'),
(7, 'PKG-2026-0010', 'Sopron, Hungary', 'delivered', '2026-12-03 10:00:00'),
(8, 'PKG-2026-0011', 'Kecskemét, Hungary', 'in_transit', '2026-12-11 08:00:00'),
(8, 'PKG-2026-0012', 'Tatabánya, Hungary', 'cancelled', '2026-12-05 15:30:00');

-- ==========================================
-- INSERT: DELIVERY UPDATES
-- ==========================================

INSERT INTO delivery_updates
(package_id, status, description, created_at)
VALUES
-- Package 1: Delivered
(1, 'registered', 'Package successfully registered.', '2026-12-01 09:00:00'),
(1, 'processing', 'Package is being prepared for shipment.', '2026-12-01 12:00:00'),
(1, 'in_transit', 'Package has left the distribution center.', '2026-12-02 08:00:00'),
(1, 'delivered', 'Package successfully delivered.', '2026-12-03 14:30:00'),

-- Package 2: In transit
(2, 'registered', 'Package successfully registered.', '2026-12-12 10:30:00'),
(2, 'processing', 'Package is being prepared.', '2026-12-12 15:00:00'),
(2, 'in_transit', 'Package is currently in transit.', '2026-12-13 09:00:00'),

-- Package 3: Processing
(3, 'registered', 'Package successfully registered.', '2026-12-13 11:00:00'),
(3, 'processing', 'Package arrived at the distribution center.', '2026-12-14 08:00:00'),

-- Package 4: Registered
(4, 'registered', 'Package registration completed.', '2026-12-15 08:15:00'),

-- Package 5: Delivered
(5, 'registered', 'Package successfully registered.', '2026-12-02 14:00:00'),
(5, 'processing', 'Package is being prepared.', '2026-12-02 16:00:00'),
(5, 'in_transit', 'Package left the distribution center.', '2026-12-03 07:30:00'),
(5, 'delivered', 'Package delivered to the recipient.', '2026-12-04 11:00:00'),

-- Package 6: Cancelled
(6, 'registered', 'Package successfully registered.', '2026-12-04 12:00:00'),
(6, 'cancelled', 'Package cancelled by the sender.', '2026-12-04 15:00:00'),

-- Package 7: In transit
(7, 'registered', 'Package successfully registered.', '2026-12-10 16:00:00'),
(7, 'processing', 'Package is being prepared.', '2026-12-11 08:00:00'),
(7, 'in_transit', 'Package departed from the sorting facility.', '2026-12-12 10:00:00'),

-- Package 8: Processing
(8, 'registered', 'Package successfully registered.', '2026-12-14 09:30:00'),
(8, 'processing', 'Package arrived at the sorting facility.', '2026-12-15 07:00:00'),

-- Package 9: Registered
(9, 'registered', 'Package successfully registered.', '2026-12-15 13:45:00'),

-- Package 10: Delivered
(10, 'registered', 'Package successfully registered.', '2026-12-03 10:00:00'),
(10, 'processing', 'Package is being prepared.', '2026-12-03 12:00:00'),
(10, 'in_transit', 'Package departed from the distribution center.', '2026-12-04 08:00:00'),
(10, 'delivered', 'Package delivered successfully.', '2026-12-05 16:00:00'),

-- Package 11: In transit
(11, 'registered', 'Package successfully registered.', '2026-12-11 08:00:00'),
(11, 'processing', 'Package is being prepared.', '2026-12-11 11:00:00'),
(11, 'in_transit', 'Package is on its way to the destination.', '2026-12-12 09:30:00'),

-- Package 12: Cancelled
(12, 'registered', 'Package successfully registered.', '2026-12-05 15:30:00'),
(12, 'cancelled', 'Package cancelled by the sender.', '2026-12-05 17:00:00');

-- ==========================================
-- VERIFICATION
-- ==========================================

SELECT COUNT(*) AS total_customers FROM customers;
SELECT COUNT(*) AS total_packages FROM packages;
SELECT COUNT(*) AS total_updates FROM delivery_updates;
