-- ============================================================================
-- Two-Wheeler Insurance Management System (RideShield)
-- Database Schema & Realistic Sample Data
-- Course: BCA Second Year | Academic Year: 2026-2027
-- Submitted By: Raviraj Gavade, Parth Patil, Gautam Redekar
-- Matches exact ER structure from Project Synopsis
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `two_wheeler_insurance`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `two_wheeler_insurance`;

-- Drop tables in reverse FK dependency order for clean re-import
DROP TABLE IF EXISTS `claim`;
DROP TABLE IF EXISTS `policy`;
DROP TABLE IF EXISTS `vehicle`;
DROP TABLE IF EXISTS `customer`;
DROP TABLE IF EXISTS `admin`;

-- 1. Admin Table
CREATE TABLE `admin` (
  `admin_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(60) NOT NULL UNIQUE,
  `password` VARCHAR(255) NOT NULL,
  `full_name` VARCHAR(100) NOT NULL DEFAULT 'Agency Admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`admin_id`)
) ENGINE=InnoDB;

-- 2. Customer Table
CREATE TABLE `customer` (
  `customer_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `phone` VARCHAR(15) NOT NULL,
  `email` VARCHAR(120) NOT NULL,
  `address` VARCHAR(255) NOT NULL,
  `id_proof` VARCHAR(40) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_id`),
  INDEX `idx_customer_name` (`name`),
  INDEX `idx_customer_phone` (`phone`)
) ENGINE=InnoDB;

-- 3. Vehicle Table (Two-Wheelers linked to Customer)
CREATE TABLE `vehicle` (
  `vehicle_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `customer_id` INT UNSIGNED NOT NULL,
  `reg_no` VARCHAR(25) NOT NULL UNIQUE,
  `model_name` VARCHAR(100) NOT NULL,
  `engine_no` VARCHAR(50) NOT NULL,
  `chassis_no` VARCHAR(50) NOT NULL,
  `mfg_year` YEAR NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`vehicle_id`),
  INDEX `idx_vehicle_reg` (`reg_no`),
  CONSTRAINT `fk_vehicle_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `customer` (`customer_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. Policy Table (Linked to Vehicle)
CREATE TABLE `policy` (
  `policy_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `policy_no` VARCHAR(40) NOT NULL UNIQUE,
  `vehicle_id` INT UNSIGNED NOT NULL,
  `policy_type` ENUM('Third-Party', 'Comprehensive') NOT NULL,
  `idv` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `ncb_discount` INT UNSIGNED NOT NULL DEFAULT 0,
  `zero_dep` TINYINT(1) NOT NULL DEFAULT 0,
  `rsa_addon` TINYINT(1) NOT NULL DEFAULT 0,
  `engine_cover` TINYINT(1) NOT NULL DEFAULT 0,
  `pa_cover` TINYINT(1) NOT NULL DEFAULT 1,
  `premium` DECIMAL(10, 2) NOT NULL,
  `start_date` DATE NOT NULL,
  `expiry_date` DATE NOT NULL,
  `status` ENUM('Active', 'Expired', 'Renewed') NOT NULL DEFAULT 'Active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`policy_id`),
  INDEX `idx_policy_no` (`policy_no`),
  INDEX `idx_policy_expiry` (`expiry_date`),
  INDEX `idx_policy_status` (`status`),
  CONSTRAINT `fk_policy_vehicle`
    FOREIGN KEY (`vehicle_id`) REFERENCES `vehicle` (`vehicle_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5. Claim Table (Linked to Policy)
CREATE TABLE `claim` (
  `claim_id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `policy_id` INT UNSIGNED NOT NULL,
  `incident_date` DATE NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `claim_amount` DECIMAL(10, 2) NOT NULL,
  `status` ENUM('Pending', 'Under Review', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`claim_id`),
  INDEX `idx_claim_status` (`status`),
  CONSTRAINT `fk_claim_policy`
    FOREIGN KEY (`policy_id`) REFERENCES `policy` (`policy_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ============================================================================
-- Seed Data
-- ============================================================================

-- Default Admin Account
-- Username: admin | Password: admin123
INSERT INTO `admin` (`username`, `password`, `full_name`) VALUES
('admin', '$2y$10$wX5kT1i0w6L1W2bM3N8LVeM3zU2oN7g0R7M3gK6oL2uP1mQ8wS9yK', 'Agency Admin');
-- Note: On first login via backend/api.php, 'admin123' is verified and
-- automatically upgraded to a fresh PHP password_hash() value in MySQL.

-- Customers
INSERT INTO `customer` (`customer_id`, `name`, `phone`, `email`, `address`, `id_proof`) VALUES
(1, 'Raviraj Gavade', '9822011234', 'raviraj.gavade@email.com', '14 Shivaji Nagar, Kolhapur, MH', '4812-9034-1122'),
(2, 'Parth Patil', '9850422345', 'parth.patil@email.com', '22 Rajarampuri 3rd Lane, Kolhapur, MH', '5621-7789-3344'),
(3, 'Gautam Redekar', '9764133456', 'gautam.redekar@email.com', '8 Tarabai Park, Kolhapur, MH', '6934-2145-5566'),
(4, 'Snehal Deshmukh', '9422544567', 'snehal.d@email.com', '105 Kothrud Depot Rd, Pune, MH', '7345-6678-7788'),
(5, 'Omkar Kulkarni', '9890655678', 'omkar.kulkarni@email.com', '41 Shahupuri, Satara, MH', '8456-1290-9900'),
(6, 'Priya Joshi', '9604766789', 'priya.joshi@email.com', '19 Vishrambag, Sangli, MH', '9567-3412-2211'),
(7, 'Siddharth Jadhav', '9823877890', 'siddharth.j@email.com', '77 Gangapur Road, Nashik, MH', '3124-8890-4433'),
(8, 'Ananya Shinde', '9158988901', 'ananya.shinde@email.com', '33 Baner Link Rd, Pune, MH', '2789-5543-6655');

-- Vehicles
INSERT INTO `vehicle` (`vehicle_id`, `customer_id`, `reg_no`, `model_name`, `engine_no`, `chassis_no`, `mfg_year`) VALUES
(1, 1, 'MH-09-EQ-4521', 'Royal Enfield Classic 350', 'U3S5C1KL82341', 'ME3U3S5C1KL901234', 2024),
(2, 2, 'MH-09-FG-8812', 'Honda Activa 6G', 'JF50ET7823412', 'ME4JF50ETN7823412', 2023),
(3, 3, 'MH-09-DP-3190', 'TVS Apache RTR 160 4V', 'OE4F01928374', 'MD625BF19P1928374', 2025),
(4, 4, 'MH-12-TR-7745', 'Yamaha MT-15 V2', 'G3M7E0091827', 'ME1RG52A1N0091827', 2024),
(5, 5, 'MH-11-CX-2044', 'Bajaj Pulsar NS200', 'JLXCMB44821', 'MD2A36FZ1NCM44821', 2022),
(6, 6, 'MH-10-BK-6102', 'Suzuki Access 125', 'AF219023451', 'MB8EA11ALN8023451', 2023),
(7, 7, 'MH-15-HZ-9931', 'Hero Splendor Plus', 'HA10EYL99210', 'MBLHAW124LHL99210', 2021),
(8, 8, 'MH-14-KT-5518', 'Ather 450X Electric', 'AT450M918273', 'MYH450X25A0918273', 2025),
(9, 1, 'MH-09-CD-1104', 'Honda Shine 125', 'JC74EA551209', 'ME4JC74EAL5512091', 2020);

-- Policies (dates relative to CURDATE() so Renewal Reminders always stay populated!)
INSERT INTO `policy` (`policy_id`, `policy_no`, `vehicle_id`, `policy_type`, `idv`, `ncb_discount`, `zero_dep`, `rsa_addon`, `engine_cover`, `pa_cover`, `premium`, `start_date`, `expiry_date`, `status`) VALUES
(1, 'POL-2026-1001', 1, 'Comprehensive', 178000.00, 20, 1, 1, 0, 1, 5672.00, DATE_SUB(CURDATE(), INTERVAL 180 DAY), DATE_ADD(CURDATE(), INTERVAL 185 DAY), 'Active'),
(2, 'POL-2026-1002', 2, 'Comprehensive', 64000.00, 25, 1, 0, 0, 1, 2418.00, DATE_SUB(CURDATE(), INTERVAL 359 DAY), DATE_ADD(CURDATE(), INTERVAL 6 DAY), 'Active'),
(3, 'POL-2026-1003', 3, 'Comprehensive', 118000.00, 0, 1, 1, 1, 1, 5210.00, DATE_SUB(CURDATE(), INTERVAL 120 DAY), DATE_ADD(CURDATE(), INTERVAL 245 DAY), 'Active'),
(4, 'POL-2026-1004', 4, 'Comprehensive', 152000.00, 20, 0, 1, 0, 1, 4496.00, DATE_SUB(CURDATE(), INTERVAL 353 DAY), DATE_ADD(CURDATE(), INTERVAL 12 DAY), 'Active'),
(5, 'POL-2026-1005', 5, 'Third-Party', 0.00, 0, 0, 0, 0, 1, 1989.00, DATE_SUB(CURDATE(), INTERVAL 344 DAY), DATE_ADD(CURDATE(), INTERVAL 21 DAY), 'Active'),
(6, 'POL-2026-1006', 6, 'Comprehensive', 68000.00, 20, 1, 0, 0, 1, 2612.00, DATE_SUB(CURDATE(), INTERVAL 337 DAY), DATE_ADD(CURDATE(), INTERVAL 28 DAY), 'Active'),
(7, 'POL-2025-0987', 7, 'Third-Party', 0.00, 0, 0, 0, 0, 1, 1409.00, DATE_SUB(CURDATE(), INTERVAL 395 DAY), DATE_SUB(CURDATE(), INTERVAL 30 DAY), 'Expired'),
(8, 'POL-2026-1008', 8, 'Comprehensive', 142000.00, 0, 1, 1, 1, 1, 5584.00, DATE_SUB(CURDATE(), INTERVAL 45 DAY), DATE_ADD(CURDATE(), INTERVAL 320 DAY), 'Active'),
(9, 'POL-2026-1009', 9, 'Third-Party', 0.00, 0, 0, 0, 0, 1, 1409.00, DATE_SUB(CURDATE(), INTERVAL 210 DAY), DATE_ADD(CURDATE(), INTERVAL 155 DAY), 'Active');

-- Claims
INSERT INTO `claim` (`claim_id`, `policy_id`, `incident_date`, `reason`, `claim_amount`, `status`) VALUES
(1, 1, DATE_SUB(CURDATE(), INTERVAL 52 DAY), 'Front fender and indicator damage after minor slip near signal', 8400.00, 'Approved'),
(2, 2, DATE_SUB(CURDATE(), INTERVAL 18 DAY), 'Left side panel scratch and mirror broken in parking', 3200.00, 'Under Review'),
(3, 4, DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'Rear brake lever and tail cowl cracked in low-speed collision', 11500.00, 'Pending'),
(4, 3, DATE_SUB(CURDATE(), INTERVAL 9 DAY), 'Headlight assembly and visor replacement after pothole fall', 6800.00, 'Pending'),
(5, 8, DATE_SUB(CURDATE(), INTERVAL 34 DAY), 'Charging flap hinge broken during heavy rain', 4100.00, 'Approved'),
(6, 5, DATE_SUB(CURDATE(), INTERVAL 40 DAY), 'Own-damage request submitted on Third-Party policy', 5200.00, 'Rejected');
