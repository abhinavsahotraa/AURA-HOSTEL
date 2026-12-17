-- COMBINED ONE-SHOT SCRIPT: HOSTEL ROOM ALLOCATION & MESS MANAGEMENT SYSTEM
-- Execute this file in MySQL Workbench on a MySQL 8.0.16+ server.
-- WARNING: The table creation section resets the project's tables.


-- ============================================================================
-- BEGIN FILE: 01_database_creation.sql
-- ============================================================================
-- 01. DATABASE CREATION
-- MySQL 8.0.16+ recommended (CHECK constraints are enforced from 8.0.16).
CREATE DATABASE IF NOT EXISTS hostel_mess_management
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE hostel_mess_management;

-- END FILE: 01_database_creation.sql


-- ============================================================================
-- BEGIN FILE: 02_table_creation.sql
-- ============================================================================
-- 02. TABLE CREATION
-- WARNING: This script resets the project tables so the sample project can be rebuilt.
USE hostel_mess_management;

DROP VIEW IF EXISTS active_mess_subscriptions;
DROP VIEW IF EXISTS student_fee_summary;
DROP VIEW IF EXISTS room_occupancy_view;
DROP VIEW IF EXISTS student_hostel_details;

DROP TABLE IF EXISTS complaints;
DROP TABLE IF EXISTS fee_payments;
DROP TABLE IF EXISTS meal_subscriptions;
DROP TABLE IF EXISTS room_allocations;
DROP TABLE IF EXISTS rooms;
DROP TABLE IF EXISTS mess_plans;
DROP TABLE IF EXISTS admins;
DROP TABLE IF EXISTS hostels;
DROP TABLE IF EXISTS students;

CREATE TABLE students (
    student_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    gender VARCHAR(10) NOT NULL,
    date_of_birth DATE NOT NULL,
    department VARCHAR(80) NOT NULL,
    course VARCHAR(80) NOT NULL,
    semester TINYINT UNSIGNED NOT NULL,
    address VARCHAR(255) NOT NULL,
    guardian_name VARCHAR(120) NOT NULL,
    guardian_contact VARCHAR(20) NOT NULL,
    admission_date DATE NOT NULL,
    CONSTRAINT chk_students_gender CHECK (gender IN ('MALE','FEMALE','OTHER')),
    CONSTRAINT chk_students_semester CHECK (semester BETWEEN 1 AND 8),
    CONSTRAINT chk_students_dates CHECK (date_of_birth < admission_date)
) ENGINE=InnoDB;

CREATE TABLE hostels (
    hostel_id INT AUTO_INCREMENT PRIMARY KEY,
    hostel_name VARCHAR(100) NOT NULL UNIQUE,
    hostel_type VARCHAR(10) NOT NULL,
    location VARCHAR(150) NOT NULL,
    warden_name VARCHAR(120) NOT NULL,
    contact_number VARCHAR(20) NOT NULL,
    total_floors TINYINT UNSIGNED NOT NULL,
    CONSTRAINT chk_hostels_type CHECK (hostel_type IN ('BOYS','GIRLS')),
    CONSTRAINT chk_hostels_floors CHECK (total_floors > 0)
) ENGINE=InnoDB;

CREATE TABLE rooms (
    room_id INT AUTO_INCREMENT PRIMARY KEY,
    hostel_id INT NOT NULL,
    room_number VARCHAR(15) NOT NULL,
    floor_number TINYINT UNSIGNED NOT NULL,
    room_type VARCHAR(20) NOT NULL,
    total_capacity TINYINT UNSIGNED NOT NULL,
    monthly_rent DECIMAL(10,2) NOT NULL,
    room_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    CONSTRAINT uq_rooms_hostel_room UNIQUE (hostel_id, room_number),
    CONSTRAINT fk_rooms_hostel FOREIGN KEY (hostel_id)
        REFERENCES hostels(hostel_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_rooms_type CHECK (room_type IN ('SINGLE','DOUBLE','TRIPLE','FOUR_SHARING')),
    CONSTRAINT chk_rooms_capacity CHECK (total_capacity BETWEEN 1 AND 4),
    CONSTRAINT chk_rooms_rent CHECK (monthly_rent >= 0),
    CONSTRAINT chk_rooms_status CHECK (room_status IN ('AVAILABLE','FULL','MAINTENANCE')),
    CONSTRAINT chk_rooms_floor CHECK (floor_number > 0)
) ENGINE=InnoDB;

CREATE TABLE room_allocations (
    allocation_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    room_id INT NOT NULL,
    allocation_date DATE NOT NULL,
    check_in_date DATE NOT NULL,
    check_out_date DATE NULL,
    allocation_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    CONSTRAINT fk_allocations_student FOREIGN KEY (student_id)
        REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_allocations_room FOREIGN KEY (room_id)
        REFERENCES rooms(room_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_allocations_status CHECK (allocation_status IN ('ACTIVE','COMPLETED','CANCELLED')),
    CONSTRAINT chk_allocations_dates CHECK (check_out_date IS NULL OR check_out_date >= check_in_date)
) ENGINE=InnoDB;

CREATE TABLE mess_plans (
    plan_id INT AUTO_INCREMENT PRIMARY KEY,
    plan_name VARCHAR(80) NOT NULL UNIQUE,
    description VARCHAR(255) NULL,
    monthly_price DECIMAL(10,2) NOT NULL,
    breakfast_included BOOLEAN NOT NULL DEFAULT TRUE,
    lunch_included BOOLEAN NOT NULL DEFAULT TRUE,
    dinner_included BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_mess_plan_price CHECK (monthly_price >= 0)
) ENGINE=InnoDB;

CREATE TABLE meal_subscriptions (
    subscription_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    plan_id INT NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    subscription_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    subscription_amount DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_subscriptions_student FOREIGN KEY (student_id)
        REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_id)
        REFERENCES mess_plans(plan_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_subscriptions_status CHECK (subscription_status IN ('ACTIVE','EXPIRED','CANCELLED')),
    CONSTRAINT chk_subscriptions_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_subscriptions_amount CHECK (subscription_amount >= 0)
) ENGINE=InnoDB;

CREATE TABLE fee_payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    fee_type VARCHAR(20) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_date DATE NOT NULL,
    payment_method VARCHAR(20) NOT NULL,
    transaction_reference VARCHAR(80) NULL UNIQUE,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    CONSTRAINT fk_payments_student FOREIGN KEY (student_id)
        REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_payments_fee_type CHECK (fee_type IN ('HOSTEL','MESS','SECURITY','OTHER')),
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT chk_payments_method CHECK (payment_method IN ('CASH','UPI','CARD','BANK_TRANSFER')),
    CONSTRAINT chk_payments_status CHECK (payment_status IN ('PAID','PENDING','FAILED'))
) ENGINE=InnoDB;

CREATE TABLE complaints (
    complaint_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    complaint_category VARCHAR(30) NOT NULL,
    subject VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    submission_date DATE NOT NULL,
    priority VARCHAR(10) NOT NULL DEFAULT 'MEDIUM',
    complaint_status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    resolution_notes TEXT NULL,
    resolved_date DATE NULL,
    CONSTRAINT fk_complaints_student FOREIGN KEY (student_id)
        REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_complaint_category CHECK (complaint_category IN ('ELECTRICAL','PLUMBING','CLEANLINESS','FOOD','SECURITY','FURNITURE','OTHER')),
    CONSTRAINT chk_complaint_priority CHECK (priority IN ('LOW','MEDIUM','HIGH')),
    CONSTRAINT chk_complaint_status CHECK (complaint_status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
    CONSTRAINT chk_complaint_resolution_date CHECK (resolved_date IS NULL OR resolved_date >= submission_date)
) ENGINE=InnoDB;

CREATE TABLE admins (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    admin_name VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash CHAR(64) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- END FILE: 02_table_creation.sql


-- ============================================================================
-- BEGIN FILE: 03_constraints_and_indexes.sql
-- ============================================================================
-- 03. SUPPORTING INDEXES
USE hostel_mess_management;

CREATE INDEX idx_students_department ON students(department);
CREATE INDEX idx_students_course_semester ON students(course, semester);
CREATE INDEX idx_rooms_hostel_status ON rooms(hostel_id, room_status);
CREATE INDEX idx_allocations_student_status ON room_allocations(student_id, allocation_status);
CREATE INDEX idx_allocations_room_status ON room_allocations(room_id, allocation_status);
CREATE INDEX idx_subscriptions_student_status ON meal_subscriptions(student_id, subscription_status);
CREATE INDEX idx_subscriptions_end_date ON meal_subscriptions(end_date);
CREATE INDEX idx_payments_student_status ON fee_payments(student_id, payment_status);
CREATE INDEX idx_payments_date_status ON fee_payments(payment_date, payment_status);
CREATE INDEX idx_complaints_status_priority ON complaints(complaint_status, priority);
CREATE INDEX idx_complaints_student ON complaints(student_id);

-- END FILE: 03_constraints_and_indexes.sql


-- ============================================================================
-- BEGIN FILE: 04_triggers.sql
-- ============================================================================
-- 04. TRIGGERS
USE hostel_mess_management;

DROP TRIGGER IF EXISTS trg_allocation_before_insert;
DROP TRIGGER IF EXISTS trg_allocation_before_update;
DROP TRIGGER IF EXISTS trg_allocation_after_insert;
DROP TRIGGER IF EXISTS trg_allocation_after_update;
DROP TRIGGER IF EXISTS trg_allocation_after_delete;
DROP TRIGGER IF EXISTS trg_complaint_before_update;

DELIMITER $$

-- Prevent exceeding capacity and prevent more than one active allocation per student.
CREATE TRIGGER trg_allocation_before_insert
BEFORE INSERT ON room_allocations
FOR EACH ROW
BEGIN
    DECLARE v_capacity INT DEFAULT 0;
    DECLARE v_occupied INT DEFAULT 0;
    DECLARE v_room_status VARCHAR(20);
    DECLARE v_active_allocations INT DEFAULT 0;

    IF NEW.allocation_status = 'ACTIVE' THEN
        SELECT COUNT(*) INTO v_active_allocations
        FROM room_allocations
        WHERE student_id = NEW.student_id AND allocation_status = 'ACTIVE';

        IF v_active_allocations > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student already has an active room allocation';
        END IF;

        SELECT total_capacity, room_status
          INTO v_capacity, v_room_status
        FROM rooms WHERE room_id = NEW.room_id;

        IF v_room_status = 'MAINTENANCE' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room is under maintenance';
        END IF;

        SELECT COUNT(*) INTO v_occupied
        FROM room_allocations
        WHERE room_id = NEW.room_id AND allocation_status = 'ACTIVE';

        IF v_occupied >= v_capacity THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room capacity has been reached';
        END IF;
    END IF;
END$$

-- Apply the same checks when an old allocation is changed to ACTIVE or moved.
CREATE TRIGGER trg_allocation_before_update
BEFORE UPDATE ON room_allocations
FOR EACH ROW
BEGIN
    DECLARE v_capacity INT DEFAULT 0;
    DECLARE v_occupied INT DEFAULT 0;
    DECLARE v_room_status VARCHAR(20);
    DECLARE v_active_allocations INT DEFAULT 0;

    IF NEW.allocation_status = 'ACTIVE' THEN
        SELECT COUNT(*) INTO v_active_allocations
        FROM room_allocations
        WHERE student_id = NEW.student_id
          AND allocation_status = 'ACTIVE'
          AND allocation_id <> OLD.allocation_id;

        IF v_active_allocations > 0 THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student already has another active room allocation';
        END IF;

        SELECT total_capacity, room_status
          INTO v_capacity, v_room_status
        FROM rooms WHERE room_id = NEW.room_id;

        IF v_room_status = 'MAINTENANCE' THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room is under maintenance';
        END IF;

        SELECT COUNT(*) INTO v_occupied
        FROM room_allocations
        WHERE room_id = NEW.room_id
          AND allocation_status = 'ACTIVE'
          AND allocation_id <> OLD.allocation_id;

        IF v_occupied >= v_capacity THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room capacity has been reached';
        END IF;
    END IF;
END$$

-- Refresh the room status after a new allocation is inserted.
CREATE TRIGGER trg_allocation_after_insert
AFTER INSERT ON room_allocations
FOR EACH ROW
BEGIN
    UPDATE rooms r
       SET r.room_status = CASE
           WHEN r.room_status = 'MAINTENANCE' THEN 'MAINTENANCE'
           WHEN (SELECT COUNT(*) FROM room_allocations ra
                 WHERE ra.room_id = NEW.room_id AND ra.allocation_status = 'ACTIVE') >= r.total_capacity
             THEN 'FULL'
           ELSE 'AVAILABLE'
       END
     WHERE r.room_id = NEW.room_id;
END$$

-- Refresh both rooms if an allocation is moved, completed, or cancelled.
CREATE TRIGGER trg_allocation_after_update
AFTER UPDATE ON room_allocations
FOR EACH ROW
BEGIN
    UPDATE rooms r
       SET r.room_status = CASE
           WHEN r.room_status = 'MAINTENANCE' THEN 'MAINTENANCE'
           WHEN (SELECT COUNT(*) FROM room_allocations ra
                 WHERE ra.room_id = r.room_id AND ra.allocation_status = 'ACTIVE') >= r.total_capacity
             THEN 'FULL'
           ELSE 'AVAILABLE'
       END
     WHERE r.room_id IN (OLD.room_id, NEW.room_id);
END$$

-- Re-open a room's availability after an allocation is deleted.
CREATE TRIGGER trg_allocation_after_delete
AFTER DELETE ON room_allocations
FOR EACH ROW
BEGIN
    UPDATE rooms r
       SET r.room_status = CASE
           WHEN r.room_status = 'MAINTENANCE' THEN 'MAINTENANCE'
           WHEN (SELECT COUNT(*) FROM room_allocations ra
                 WHERE ra.room_id = OLD.room_id AND ra.allocation_status = 'ACTIVE') >= r.total_capacity
             THEN 'FULL'
           ELSE 'AVAILABLE'
       END
     WHERE r.room_id = OLD.room_id;
END$$

-- Automatically set or clear the resolution date when complaint status changes.
CREATE TRIGGER trg_complaint_before_update
BEFORE UPDATE ON complaints
FOR EACH ROW
BEGIN
    IF NEW.complaint_status = 'RESOLVED' AND OLD.complaint_status <> 'RESOLVED' THEN
        SET NEW.resolved_date = COALESCE(NEW.resolved_date, CURRENT_DATE());
    ELSEIF NEW.complaint_status <> 'RESOLVED' THEN
        SET NEW.resolved_date = NULL;
    END IF;
END$$

DELIMITER ;

-- END FILE: 04_triggers.sql


-- ============================================================================
-- BEGIN FILE: 05_sample_data.sql
-- ============================================================================
-- 05. SAMPLE DATA
USE hostel_mess_management;

-- 30 student records.
INSERT INTO students
(student_id, full_name, email, phone, gender, date_of_birth, department, course, semester, address, guardian_name, guardian_contact, admission_date)
VALUES
(1, 'Aarav Sharma', 'aarav.sharma@example.edu', '9876500001', 'MALE', '2004-02-02', 'Computer Science', 'B.Tech CSE', 2, 'Chandigarh, India', 'Suresh sharma', '9811100001', '2024-07-15'),
(2, 'Vivaan Verma', 'vivaan.verma@example.edu', '9876500002', 'MALE', '2005-03-03', 'Computer Science', 'B.Tech CSE', 3, 'Hamirpur, Himachal Pradesh', 'Amit verma', '9811100002', '2024-07-15'),
(3, 'Aditya Mehta', 'aditya.mehta@example.edu', '9876500003', 'MALE', '2006-04-04', 'AI & ML', 'B.Tech CSE AIML', 4, 'Delhi, India', 'Sunita mehta', '9811100003', '2024-07-15'),
(4, 'Arjun Singh', 'arjun.singh@example.edu', '9876500004', 'MALE', '2003-05-05', 'AI & ML', 'B.Tech CSE AIML', 5, 'Jaipur, Rajasthan', 'Neha singh', '9811100004', '2024-07-15'),
(5, 'Reyansh Gupta', 'reyansh.gupta@example.edu', '9876500005', 'MALE', '2004-06-06', 'Information Technology', 'B.Tech IT', 6, 'Mohali, Punjab', 'Rajesh gupta', '9811100005', '2024-07-15'),
(6, 'Ishaan Kapoor', 'ishaan.kapoor@example.edu', '9876500006', 'MALE', '2005-07-07', 'Computer Science', 'B.Tech CSE', 1, 'Chandigarh, India', 'Suresh kapoor', '9811100006', '2024-07-15'),
(7, 'Kabir Malhotra', 'kabir.malhotra@example.edu', '9876500007', 'MALE', '2006-08-08', 'AI & ML', 'B.Tech CSE AIML', 2, 'Hamirpur, Himachal Pradesh', 'Amit malhotra', '9811100007', '2024-07-15'),
(8, 'Rohan Khanna', 'rohan.khanna@example.edu', '9876500008', 'MALE', '2003-09-09', 'Mechanical Engineering', 'B.Tech ME', 3, 'Delhi, India', 'Sunita khanna', '9811100008', '2024-07-15'),
(9, 'Dhruv Bansal', 'dhruv.bansal@example.edu', '9876500009', 'MALE', '2004-10-10', 'Computer Science', 'B.Tech CSE', 4, 'Jaipur, Rajasthan', 'Neha bansal', '9811100009', '2024-07-15'),
(10, 'Atharv Joshi', 'atharv.joshi@example.edu', '9876500010', 'MALE', '2005-11-11', 'Electronics', 'B.Tech ECE', 5, 'Mohali, Punjab', 'Rajesh joshi', '9811100010', '2024-07-15'),
(11, 'Krish Patel', 'krish.patel@example.edu', '9876500011', 'MALE', '2006-12-12', 'Computer Science', 'B.Tech CSE', 6, 'Chandigarh, India', 'Suresh patel', '9811100011', '2024-07-15'),
(12, 'Yash Thakur', 'yash.thakur@example.edu', '9876500012', 'MALE', '2003-01-13', 'AI & ML', 'B.Tech CSE AIML', 1, 'Hamirpur, Himachal Pradesh', 'Amit thakur', '9811100012', '2024-07-15'),
(13, 'Devansh Rao', 'devansh.rao@example.edu', '9876500013', 'MALE', '2004-02-14', 'Information Technology', 'B.Tech IT', 2, 'Delhi, India', 'Sunita rao', '9811100013', '2024-07-15'),
(14, 'Manav Saini', 'manav.saini@example.edu', '9876500014', 'MALE', '2005-03-15', 'Computer Science', 'B.Tech CSE', 3, 'Jaipur, Rajasthan', 'Neha saini', '9811100014', '2024-07-15'),
(15, 'Parth Chawla', 'parth.chawla@example.edu', '9876500015', 'MALE', '2006-04-16', 'Electronics', 'B.Tech ECE', 4, 'Mohali, Punjab', 'Rajesh chawla', '9811100015', '2024-07-15'),
(16, 'Ananya Sharma', 'ananya.sharma@example.edu', '9876500016', 'FEMALE', '2003-05-17', 'Computer Science', 'B.Tech CSE', 5, 'Chandigarh, India', 'Suresh sharma', '9811100016', '2024-07-15'),
(17, 'Aadhya Verma', 'aadhya.verma@example.edu', '9876500017', 'FEMALE', '2004-06-18', 'AI & ML', 'B.Tech CSE AIML', 6, 'Hamirpur, Himachal Pradesh', 'Amit verma', '9811100017', '2024-07-15'),
(18, 'Diya Gupta', 'diya.gupta@example.edu', '9876500018', 'FEMALE', '2005-07-19', 'Information Technology', 'B.Tech IT', 1, 'Delhi, India', 'Sunita gupta', '9811100018', '2024-07-15'),
(19, 'Myra Kapoor', 'myra.kapoor@example.edu', '9876500019', 'FEMALE', '2006-08-20', 'Computer Science', 'B.Tech CSE', 2, 'Jaipur, Rajasthan', 'Neha kapoor', '9811100019', '2024-07-15'),
(20, 'Saanvi Mehta', 'saanvi.mehta@example.edu', '9876500020', 'FEMALE', '2003-09-21', 'AI & ML', 'B.Tech CSE AIML', 3, 'Mohali, Punjab', 'Rajesh mehta', '9811100020', '2024-07-15'),
(21, 'Ira Malhotra', 'ira.malhotra@example.edu', '9876500021', 'FEMALE', '2004-10-22', 'Mechanical Engineering', 'B.Tech ME', 4, 'Chandigarh, India', 'Suresh malhotra', '9811100021', '2025-07-15'),
(22, 'Kiara Singh', 'kiara.singh@example.edu', '9876500022', 'FEMALE', '2005-11-23', 'Computer Science', 'B.Tech CSE', 5, 'Hamirpur, Himachal Pradesh', 'Amit singh', '9811100022', '2025-07-15'),
(23, 'Anvi Patel', 'anvi.patel@example.edu', '9876500023', 'FEMALE', '2006-12-24', 'Electronics', 'B.Tech ECE', 6, 'Delhi, India', 'Sunita patel', '9811100023', '2025-07-15'),
(24, 'Navya Joshi', 'navya.joshi@example.edu', '9876500024', 'FEMALE', '2003-01-25', 'AI & ML', 'B.Tech CSE AIML', 1, 'Jaipur, Rajasthan', 'Neha joshi', '9811100024', '2025-07-15'),
(25, 'Pari Khanna', 'pari.khanna@example.edu', '9876500025', 'FEMALE', '2004-02-01', 'Information Technology', 'B.Tech IT', 2, 'Mohali, Punjab', 'Rajesh khanna', '9811100025', '2025-07-15'),
(26, 'Riya Bansal', 'riya.bansal@example.edu', '9876500026', 'FEMALE', '2005-03-02', 'Computer Science', 'B.Tech CSE', 3, 'Chandigarh, India', 'Suresh bansal', '9811100026', '2025-07-15'),
(27, 'Tara Rao', 'tara.rao@example.edu', '9876500027', 'FEMALE', '2006-04-03', 'AI & ML', 'B.Tech CSE AIML', 4, 'Hamirpur, Himachal Pradesh', 'Amit rao', '9811100027', '2025-07-15'),
(28, 'Meera Thakur', 'meera.thakur@example.edu', '9876500028', 'FEMALE', '2003-05-04', 'Electronics', 'B.Tech ECE', 5, 'Delhi, India', 'Sunita thakur', '9811100028', '2025-07-15'),
(29, 'Kavya Saini', 'kavya.saini@example.edu', '9876500029', 'FEMALE', '2004-06-05', 'Computer Science', 'B.Tech CSE', 6, 'Jaipur, Rajasthan', 'Neha saini', '9811100029', '2025-07-15'),
(30, 'Shanaya Chawla', 'shanaya.chawla@example.edu', '9876500030', 'FEMALE', '2005-07-06', 'Information Technology', 'B.Tech IT', 1, 'Mohali, Punjab', 'Rajesh chawla', '9811100030', '2025-07-15');

INSERT INTO hostels (hostel_id, hostel_name, hostel_type, location, warden_name, contact_number, total_floors) VALUES
(1, 'Maple Boys Hostel', 'BOYS', 'North Campus', 'Mr. Rajiv Kumar', '9810001001', 3),
(2, 'Cedar Girls Hostel', 'GIRLS', 'East Campus', 'Ms. Neha Sharma', '9810001002', 3),
(3, 'Pine Boys Hostel', 'BOYS', 'South Campus', 'Mr. Amit Verma', '9810001003', 2);

INSERT INTO rooms (room_id, hostel_id, room_number, floor_number, room_type, total_capacity, monthly_rent, room_status) VALUES
(1, 1, '101', 1, 'FOUR_SHARING', 4, 4500.00, 'AVAILABLE'),
(2, 1, '102', 1, 'TRIPLE', 3, 5000.00, 'AVAILABLE'),
(3, 1, '103', 1, 'DOUBLE', 2, 6000.00, 'AVAILABLE'),
(4, 1, '104', 2, 'DOUBLE', 2, 6000.00, 'AVAILABLE'),
(5, 1, '105', 2, 'SINGLE', 1, 8500.00, 'AVAILABLE'),
(6, 1, '106', 2, 'DOUBLE', 2, 6000.00, 'AVAILABLE'),
(7, 1, '107', 3, 'TRIPLE', 3, 5000.00, 'AVAILABLE'),
(8, 1, '108', 3, 'DOUBLE', 2, 6200.00, 'AVAILABLE'),
(9, 2, '201', 1, 'TRIPLE', 3, 5200.00, 'AVAILABLE'),
(10, 2, '202', 1, 'DOUBLE', 2, 6200.00, 'AVAILABLE'),
(11, 2, '203', 1, 'DOUBLE', 2, 6200.00, 'AVAILABLE'),
(12, 2, '204', 2, 'SINGLE', 1, 8800.00, 'AVAILABLE'),
(13, 2, '205', 2, 'TRIPLE', 3, 5200.00, 'AVAILABLE'),
(14, 2, '206', 3, 'DOUBLE', 2, 6200.00, 'AVAILABLE'),
(15, 2, '207', 3, 'SINGLE', 1, 8800.00, 'AVAILABLE'),
(16, 3, '301', 1, 'DOUBLE', 2, 5800.00, 'AVAILABLE'),
(17, 3, '302', 1, 'DOUBLE', 2, 5800.00, 'AVAILABLE'),
(18, 3, '303', 2, 'TRIPLE', 3, 4900.00, 'AVAILABLE'),
(19, 3, '304', 2, 'DOUBLE', 2, 5800.00, 'AVAILABLE'),
(20, 3, '305', 2, 'SINGLE', 1, 8200.00, 'AVAILABLE');

INSERT INTO mess_plans (plan_id, plan_name, description, monthly_price, breakfast_included, lunch_included, dinner_included) VALUES
(1, 'Basic Vegetarian', 'Standard vegetarian meals for all meal sessions.', 2500.00, TRUE, TRUE, TRUE),
(2, 'Standard Plus', 'Expanded menu with additional meal choices.', 3200.00, TRUE, TRUE, TRUE),
(3, 'Premium Meal Plan', 'Premium menu with snacks and special meal options.', 4000.00, TRUE, TRUE, TRUE);

-- 20 active allocations plus two completed historical allocations. Triggers update room_status automatically.
INSERT INTO room_allocations (student_id, room_id, allocation_date, check_in_date, check_out_date, allocation_status) VALUES
(1, 1, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(2, 1, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(3, 1, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(4, 1, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(5, 2, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(6, 2, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(7, 2, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(8, 3, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(9, 3, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(10, 4, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(11, 4, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(12, 16, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(13, 16, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(14, 17, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(15, 17, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(16, 9, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(17, 9, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(18, 9, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(19, 10, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(20, 10, '2026-07-01', '2026-07-05', NULL, 'ACTIVE'),
(21, 5, '2025-07-01', '2025-07-05', '2026-05-30', 'COMPLETED'),
(22, 11, '2025-08-01', '2025-08-05', '2026-06-15', 'COMPLETED');

INSERT INTO meal_subscriptions (student_id, plan_id, start_date, end_date, subscription_status, subscription_amount) VALUES
(1, 1, '2026-11-01', '2026-12-31', 'ACTIVE', 2500.00),
(2, 2, '2026-11-01', '2026-12-31', 'ACTIVE', 3200.00),
(3, 3, '2026-11-01', '2026-12-31', 'ACTIVE', 4000.00),
(4, 1, '2026-10-01', '2026-10-31', 'EXPIRED', 2500.00),
(5, 2, '2026-11-15', '2026-12-14', 'ACTIVE', 3200.00),
(6, 1, '2026-09-01', '2026-09-30', 'EXPIRED', 2500.00),
(7, 3, '2026-11-01', '2026-12-31', 'ACTIVE', 4000.00),
(8, 2, '2026-10-01', '2026-10-31', 'EXPIRED', 3200.00),
(9, 1, '2026-11-01', '2026-12-31', 'ACTIVE', 2500.00),
(10, 2, '2026-11-01', '2026-12-31', 'ACTIVE', 3200.00),
(11, 3, '2026-10-01', '2026-10-31', 'EXPIRED', 4000.00),
(12, 1, '2026-12-01', '2027-01-31', 'ACTIVE', 2500.00),
(13, 2, '2026-08-01', '2026-08-31', 'CANCELLED', 3200.00),
(14, 3, '2026-11-01', '2026-12-31', 'ACTIVE', 4000.00),
(15, 1, '2026-11-01', '2026-12-31', 'ACTIVE', 2500.00);

INSERT INTO fee_payments (student_id, fee_type, amount, payment_date, payment_method, transaction_reference, payment_status) VALUES
(1, 'HOSTEL', 9000.00, '2026-07-05', 'UPI', 'TXN-H001', 'PAID'),
(1, 'MESS', 2500.00, '2026-11-02', 'UPI', 'TXN-M001', 'PAID'),
(2, 'HOSTEL', 9000.00, '2026-07-05', 'CARD', 'TXN-H002', 'PAID'),
(2, 'MESS', 3200.00, '2026-11-03', 'UPI', 'TXN-M002', 'PENDING'),
(3, 'HOSTEL', 9000.00, '2026-07-06', 'CASH', 'TXN-H003', 'PAID'),
(4, 'HOSTEL', 9000.00, '2026-07-06', 'UPI', 'TXN-H004', 'PENDING'),
(5, 'HOSTEL', 10000.00, '2026-07-07', 'BANK_TRANSFER', 'TXN-H005', 'PAID'),
(6, 'MESS', 2500.00, '2026-11-04', 'UPI', 'TXN-M006', 'FAILED'),
(7, 'HOSTEL', 10000.00, '2026-07-07', 'CARD', 'TXN-H007', 'PAID'),
(8, 'HOSTEL', 12000.00, '2026-07-08', 'UPI', 'TXN-H008', 'PENDING'),
(9, 'MESS', 2500.00, '2026-11-05', 'CASH', 'TXN-M009', 'PAID'),
(10, 'HOSTEL', 12000.00, '2026-07-08', 'UPI', 'TXN-H010', 'PAID'),
(11, 'HOSTEL', 12000.00, '2026-07-09', 'CARD', 'TXN-H011', 'FAILED'),
(12, 'HOSTEL', 11000.00, '2026-07-09', 'UPI', 'TXN-H012', 'PAID'),
(13, 'MESS', 4000.00, '2026-11-06', 'UPI', 'TXN-M013', 'PENDING'),
(14, 'HOSTEL', 11000.00, '2026-07-10', 'CASH', 'TXN-H014', 'PAID'),
(15, 'HOSTEL', 11000.00, '2026-07-10', 'CARD', 'TXN-H015', 'PENDING'),
(16, 'MESS', 3200.00, '2026-11-07', 'UPI', 'TXN-M016', 'PAID'),
(17, 'HOSTEL', 10000.00, '2026-07-11', 'UPI', 'TXN-H017', 'PAID'),
(18, 'MESS', 2500.00, '2026-11-08', 'CASH', 'TXN-M018', 'PENDING');

INSERT INTO complaints (student_id, complaint_category, subject, description, submission_date, priority, complaint_status, resolution_notes, resolved_date) VALUES
(1, 'ELECTRICAL', 'Ceiling fan not working', 'The ceiling fan in the room is not operating.', '2026-11-20', 'MEDIUM', 'OPEN', NULL, NULL),
(2, 'PLUMBING', 'Washroom tap leakage', 'Water is leaking continuously from the washroom tap.', '2026-11-18', 'HIGH', 'IN_PROGRESS', 'Plumber assigned.', NULL),
(3, 'CLEANLINESS', 'Common area cleaning', 'The common study area needs cleaning.', '2026-11-19', 'LOW', 'RESOLVED', 'Cleaning completed.', '2026-11-20'),
(4, 'FOOD', 'Dinner quality', 'Dinner quality has been inconsistent this week.', '2026-11-21', 'MEDIUM', 'OPEN', NULL, NULL),
(5, 'FURNITURE', 'Broken study chair', 'One chair in the room is damaged.', '2026-11-15', 'MEDIUM', 'RESOLVED', 'Chair replaced.', '2026-11-17'),
(8, 'SECURITY', 'Corridor light', 'The corridor light is not working.', '2026-11-22', 'HIGH', 'IN_PROGRESS', 'Electrician notified.', NULL),
(10, 'PLUMBING', 'Shower issue', 'The shower needs maintenance.', '2026-11-23', 'MEDIUM', 'OPEN', NULL, NULL),
(12, 'OTHER', 'Wi-Fi connectivity', 'Wi-Fi connectivity is weak on the floor.', '2026-11-24', 'LOW', 'CLOSED', 'Router restarted.', '2026-11-25'),
(17, 'ELECTRICAL', 'Power socket issue', 'The power socket is loose.', '2026-11-26', 'HIGH', 'OPEN', NULL, NULL),
(20, 'CLEANLINESS', 'Water cooler hygiene', 'Please clean and service the water cooler.', '2026-11-27', 'MEDIUM', 'RESOLVED', 'Water cooler serviced.', '2026-11-28');

-- SHA-256 hashes are generated for demonstration; replace them with securely generated password hashes in a real system.
INSERT INTO admins (admin_id, admin_name, email, password_hash) VALUES
(1, 'Hostel Administrator', 'admin1@hostel.edu', SHA2('AdminDemo#1', 256)),
(2, 'Mess Administrator', 'admin2@hostel.edu', SHA2('AdminDemo#2', 256));

-- Check the sample data counts.
SELECT 'students' AS table_name, COUNT(*) AS total_rows FROM students
UNION ALL SELECT 'hostels', COUNT(*) FROM hostels
UNION ALL SELECT 'rooms', COUNT(*) FROM rooms
UNION ALL SELECT 'room_allocations', COUNT(*) FROM room_allocations
UNION ALL SELECT 'mess_plans', COUNT(*) FROM mess_plans
UNION ALL SELECT 'meal_subscriptions', COUNT(*) FROM meal_subscriptions
UNION ALL SELECT 'fee_payments', COUNT(*) FROM fee_payments
UNION ALL SELECT 'complaints', COUNT(*) FROM complaints
UNION ALL SELECT 'admins', COUNT(*) FROM admins;

-- END FILE: 05_sample_data.sql


-- ============================================================================
-- BEGIN FILE: 06_functions.sql
-- ============================================================================
-- 06. USER-DEFINED FUNCTIONS
USE hostel_mess_management;
DROP FUNCTION IF EXISTS calculate_available_beds;
DROP FUNCTION IF EXISTS calculate_total_fees_paid;
DROP FUNCTION IF EXISTS calculate_hostel_occupancy;

DELIMITER $$

CREATE FUNCTION calculate_available_beds(p_room_id INT)
RETURNS INT
READS SQL DATA
BEGIN
    DECLARE v_capacity INT DEFAULT 0;
    DECLARE v_occupied INT DEFAULT 0;
    SELECT COALESCE(MAX(total_capacity), 0) INTO v_capacity
      FROM rooms WHERE room_id = p_room_id;
    SELECT COUNT(*) INTO v_occupied
      FROM room_allocations
     WHERE room_id = p_room_id AND allocation_status = 'ACTIVE';
    RETURN GREATEST(v_capacity - v_occupied, 0);
END$$

CREATE FUNCTION calculate_total_fees_paid(p_student_id INT)
RETURNS DECIMAL(12,2)
READS SQL DATA
BEGIN
    DECLARE v_total DECIMAL(12,2) DEFAULT 0.00;
    SELECT COALESCE(SUM(amount), 0.00) INTO v_total
      FROM fee_payments
     WHERE student_id = p_student_id AND payment_status = 'PAID';
    RETURN v_total;
END$$

CREATE FUNCTION calculate_hostel_occupancy(p_hostel_id INT)
RETURNS DECIMAL(5,2)
READS SQL DATA
BEGIN
    DECLARE v_capacity INT DEFAULT 0;
    DECLARE v_occupied INT DEFAULT 0;
    SELECT COALESCE(SUM(total_capacity), 0) INTO v_capacity
      FROM rooms WHERE hostel_id = p_hostel_id;
    SELECT COUNT(*) INTO v_occupied
      FROM room_allocations ra
      JOIN rooms r ON r.room_id = ra.room_id
     WHERE r.hostel_id = p_hostel_id AND ra.allocation_status = 'ACTIVE';
    IF v_capacity = 0 THEN
        RETURN 0.00;
    END IF;
    RETURN ROUND((v_occupied / v_capacity) * 100, 2);
END$$

DELIMITER ;

-- END FILE: 06_functions.sql


-- ============================================================================
-- BEGIN FILE: 07_views.sql
-- ============================================================================
-- 07. VIEWS
USE hostel_mess_management;

CREATE OR REPLACE VIEW student_hostel_details AS
SELECT s.student_id, s.full_name, s.email, s.department,
       h.hostel_name, r.room_number,
       COALESCE(ra.allocation_status, 'NOT_ALLOCATED') AS allocation_status,
       ra.allocation_date, ra.check_in_date
FROM students s
LEFT JOIN room_allocations ra
       ON ra.student_id = s.student_id AND ra.allocation_status = 'ACTIVE'
LEFT JOIN rooms r ON r.room_id = ra.room_id
LEFT JOIN hostels h ON h.hostel_id = r.hostel_id;

CREATE OR REPLACE VIEW room_occupancy_view AS
SELECT h.hostel_id, h.hostel_name, r.room_id, r.room_number,
       r.total_capacity,
       COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END) AS occupied_beds,
       GREATEST(r.total_capacity - COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END), 0) AS available_beds,
       r.room_status
FROM rooms r
JOIN hostels h ON h.hostel_id = r.hostel_id
LEFT JOIN room_allocations ra ON ra.room_id = r.room_id
GROUP BY h.hostel_id, h.hostel_name, r.room_id, r.room_number,
         r.total_capacity, r.room_status;

CREATE OR REPLACE VIEW student_fee_summary AS
SELECT s.student_id, s.full_name,
       COALESCE(SUM(CASE WHEN fp.payment_status = 'PAID' THEN fp.amount ELSE 0 END), 0.00) AS total_fees_paid,
       COALESCE(SUM(CASE WHEN fp.payment_status = 'PENDING' THEN fp.amount ELSE 0 END), 0.00) AS pending_fees,
       COALESCE(SUM(CASE WHEN fp.payment_status = 'FAILED' THEN fp.amount ELSE 0 END), 0.00) AS failed_fees
FROM students s
LEFT JOIN fee_payments fp ON fp.student_id = s.student_id
GROUP BY s.student_id, s.full_name;

CREATE OR REPLACE VIEW active_mess_subscriptions AS
SELECT ms.subscription_id, s.student_id, s.full_name, mp.plan_name,
       ms.start_date, ms.end_date, ms.subscription_status,
       ms.subscription_amount
FROM meal_subscriptions ms
JOIN students s ON s.student_id = ms.student_id
JOIN mess_plans mp ON mp.plan_id = ms.plan_id
WHERE ms.subscription_status = 'ACTIVE';

-- END FILE: 07_views.sql


-- ============================================================================
-- BEGIN FILE: 08_stored_procedures.sql
-- ============================================================================
-- 08. STORED PROCEDURES
USE hostel_mess_management;
DROP PROCEDURE IF EXISTS allocate_room;
DROP PROCEDURE IF EXISTS record_fee_payment;
DROP PROCEDURE IF EXISTS get_student_fee_summary;
DROP PROCEDURE IF EXISTS get_available_rooms;

DELIMITER $$

CREATE PROCEDURE allocate_room(IN p_student_id INT, IN p_room_id INT)
BEGIN
    DECLARE v_student_count INT DEFAULT 0;
    DECLARE v_capacity INT DEFAULT 0;
    DECLARE v_occupied INT DEFAULT 0;
    DECLARE v_room_status VARCHAR(20);
    DECLARE v_active_count INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT COUNT(*) INTO v_student_count FROM students WHERE student_id = p_student_id;
    IF v_student_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student ID does not exist';
    END IF;

    -- Lock the student row so two concurrent requests cannot allocate two rooms to the same student.
    SELECT student_id INTO v_student_count
      FROM students WHERE student_id = p_student_id FOR UPDATE;

    SELECT COUNT(*) INTO v_student_count
      FROM room_allocations
     WHERE student_id = p_student_id AND allocation_status = 'ACTIVE';
    IF v_student_count > 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student already has an active allocation';
    END IF;

    SELECT COUNT(*) INTO v_student_count FROM rooms WHERE room_id = p_room_id;
    IF v_student_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room ID does not exist';
    END IF;

    SELECT total_capacity, room_status INTO v_capacity, v_room_status
      FROM rooms WHERE room_id = p_room_id FOR UPDATE;
    IF v_room_status = 'MAINTENANCE' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Room is under maintenance';
    END IF;

    SELECT COUNT(*) INTO v_occupied
      FROM room_allocations
     WHERE room_id = p_room_id AND allocation_status = 'ACTIVE';
    IF v_occupied >= v_capacity THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No beds are available in the selected room';
    END IF;

    INSERT INTO room_allocations
      (student_id, room_id, allocation_date, check_in_date, allocation_status)
    VALUES (p_student_id, p_room_id, CURRENT_DATE(), CURRENT_DATE(), 'ACTIVE');

    COMMIT;
    SELECT 'Room allocated successfully' AS message, p_student_id AS student_id, p_room_id AS room_id;
END$$

CREATE PROCEDURE record_fee_payment(
    IN p_student_id INT,
    IN p_fee_type VARCHAR(20),
    IN p_amount DECIMAL(10,2),
    IN p_payment_method VARCHAR(20),
    IN p_transaction_reference VARCHAR(80)
)
BEGIN
    DECLARE v_student_count INT DEFAULT 0;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;
    SELECT COUNT(*) INTO v_student_count FROM students WHERE student_id = p_student_id;
    IF v_student_count = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Student ID does not exist';
    END IF;
    IF p_amount <= 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payment amount must be greater than zero';
    END IF;
    IF p_fee_type NOT IN ('HOSTEL','MESS','SECURITY','OTHER') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid fee type';
    END IF;
    IF p_payment_method NOT IN ('CASH','UPI','CARD','BANK_TRANSFER') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Invalid payment method';
    END IF;

    INSERT INTO fee_payments
      (student_id, fee_type, amount, payment_date, payment_method, transaction_reference, payment_status)
    VALUES (p_student_id, p_fee_type, p_amount, CURRENT_DATE(), p_payment_method, p_transaction_reference, 'PAID');
    COMMIT;
    SELECT LAST_INSERT_ID() AS payment_id, 'Payment recorded successfully' AS message;
END$$

CREATE PROCEDURE get_student_fee_summary(IN p_student_id INT)
BEGIN
    SELECT s.student_id, s.full_name,
           COALESCE(SUM(CASE WHEN fp.payment_status = 'PAID' THEN fp.amount ELSE 0 END), 0.00) AS total_paid,
           COALESCE(SUM(CASE WHEN fp.payment_status = 'PENDING' THEN fp.amount ELSE 0 END), 0.00) AS pending_amount
    FROM students s
    LEFT JOIN fee_payments fp ON fp.student_id = s.student_id
    WHERE s.student_id = p_student_id
    GROUP BY s.student_id, s.full_name;

    SELECT payment_id, fee_type, amount, payment_date, payment_method,
           transaction_reference, payment_status
    FROM fee_payments
    WHERE student_id = p_student_id
    ORDER BY payment_date DESC, payment_id DESC;
END$$

CREATE PROCEDURE get_available_rooms()
BEGIN
    SELECT h.hostel_id, h.hostel_name, h.hostel_type,
           r.room_id, r.room_number, r.floor_number, r.room_type,
           r.total_capacity,
           COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END) AS occupied_beds,
           GREATEST(r.total_capacity - COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END), 0) AS available_beds,
           r.monthly_rent
    FROM rooms r
    JOIN hostels h ON h.hostel_id = r.hostel_id
    LEFT JOIN room_allocations ra ON ra.room_id = r.room_id
    WHERE r.room_status <> 'MAINTENANCE'
    GROUP BY h.hostel_id, h.hostel_name, h.hostel_type,
             r.room_id, r.room_number, r.floor_number, r.room_type,
             r.total_capacity, r.monthly_rent
    HAVING available_beds > 0
    ORDER BY h.hostel_name, r.room_number;
END$$

DELIMITER ;

-- END FILE: 08_stored_procedures.sql


-- ============================================================================
-- BEGIN FILE: 09_cursors.sql
-- ============================================================================
-- 09. CURSOR: REPORT STUDENTS WITH PENDING PAYMENTS
USE hostel_mess_management;
DROP PROCEDURE IF EXISTS report_pending_fee_students;

DELIMITER $$
CREATE PROCEDURE report_pending_fee_students()
BEGIN
    DECLARE v_done BOOLEAN DEFAULT FALSE;
    DECLARE v_student_id INT;
    DECLARE v_student_name VARCHAR(120);
    DECLARE v_pending_count INT;
    DECLARE v_pending_amount DECIMAL(12,2);

    DECLARE cur_pending CURSOR FOR
        SELECT s.student_id, s.full_name,
               COUNT(fp.payment_id) AS pending_count,
               SUM(fp.amount) AS pending_amount
        FROM students s
        JOIN fee_payments fp ON fp.student_id = s.student_id
        WHERE fp.payment_status = 'PENDING'
        GROUP BY s.student_id, s.full_name
        ORDER BY pending_amount DESC;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    DROP TEMPORARY TABLE IF EXISTS tmp_pending_fee_report;
    CREATE TEMPORARY TABLE tmp_pending_fee_report (
        student_id INT,
        student_name VARCHAR(120),
        pending_payment_count INT,
        pending_amount DECIMAL(12,2)
    );

    OPEN cur_pending;
    read_loop: LOOP
        FETCH cur_pending INTO v_student_id, v_student_name, v_pending_count, v_pending_amount;
        IF v_done THEN
            LEAVE read_loop;
        END IF;
        INSERT INTO tmp_pending_fee_report
        VALUES (v_student_id, v_student_name, v_pending_count, v_pending_amount);
    END LOOP;
    CLOSE cur_pending;

    SELECT * FROM tmp_pending_fee_report ORDER BY pending_amount DESC;
END$$
DELIMITER ;

-- Execute the cursor report with:
-- CALL report_pending_fee_students();

-- END FILE: 09_cursors.sql


-- ============================================================================
-- BEGIN FILE: 10_basic_sql_queries.sql
-- ============================================================================
-- 10. BASIC SQL QUERIES (SELECT, DML, FILTERING, AGGREGATES, GROUPING, CASE)
USE hostel_mess_management;

-- 1. Display all registered students.
SELECT * FROM students;

-- 2. List departments without duplicates.
SELECT DISTINCT department FROM students ORDER BY department;

-- 3. Students currently in semester 3.
SELECT student_id, full_name, department FROM students WHERE semester = 3;

-- 4. Students admitted during 2025.
SELECT student_id, full_name, admission_date
FROM students WHERE admission_date BETWEEN '2025-01-01' AND '2025-12-31';

-- 5. Students from selected departments.
SELECT full_name, department FROM students
WHERE department IN ('Computer Science','AI & ML');

-- 6. Search students whose names begin with 'A'.
SELECT student_id, full_name FROM students WHERE full_name LIKE 'A%';

-- 7. Sort students alphabetically.
SELECT student_id, full_name FROM students ORDER BY full_name ASC;

-- 8. Show the five highest monthly room rents.
SELECT room_id, room_number, monthly_rent FROM rooms ORDER BY monthly_rent DESC LIMIT 5;

-- 9. Count registered students.
SELECT COUNT(*) AS total_students FROM students;

-- 10. Count students in every department.
SELECT department, COUNT(*) AS student_count
FROM students GROUP BY department ORDER BY student_count DESC;

-- 11. Departments having at least four students.
SELECT department, COUNT(*) AS student_count
FROM students GROUP BY department HAVING COUNT(*) >= 4;

-- 12. Total, average, minimum and maximum room rent.
SELECT SUM(monthly_rent) AS sum_of_room_rents,
       ROUND(AVG(monthly_rent),2) AS average_rent,
       MIN(monthly_rent) AS minimum_rent,
       MAX(monthly_rent) AS maximum_rent
FROM rooms;

-- 13. Total successful fee collection.
SELECT COALESCE(SUM(amount),0) AS total_fee_collection
FROM fee_payments WHERE payment_status = 'PAID';

-- 14. Display payment status using CASE.
SELECT payment_id, student_id, amount,
       CASE payment_status
          WHEN 'PAID' THEN 'Payment Complete'
          WHEN 'PENDING' THEN 'Payment Due'
          ELSE 'Payment Failed'
       END AS payment_message
FROM fee_payments ORDER BY payment_id;

-- 15. Count payments by status.
SELECT payment_status, COUNT(*) AS number_of_payments
FROM fee_payments GROUP BY payment_status;

-- 16. List rooms with rent between Rs. 5,000 and Rs. 7,000.
SELECT room_number, monthly_rent FROM rooms
WHERE monthly_rent BETWEEN 5000 AND 7000 ORDER BY monthly_rent;

-- 17. Show active mess subscriptions.
SELECT * FROM meal_subscriptions WHERE subscription_status = 'ACTIVE';

-- 18. Find complaints marked HIGH priority.
SELECT complaint_id, student_id, subject, complaint_status
FROM complaints WHERE priority = 'HIGH';

-- 19. Count complaints in each category.
SELECT complaint_category, COUNT(*) AS complaint_count
FROM complaints GROUP BY complaint_category;

-- 20. Demonstrate INSERT, UPDATE and DELETE safely.
-- The transaction is rolled back at the end, so the sample database remains unchanged.
START TRANSACTION;
INSERT INTO students
(student_id, full_name, email, phone, gender, date_of_birth, department, course, semester,
 address, guardian_name, guardian_contact, admission_date)
VALUES
(9999, 'Temporary Demo Student', 'temporary.demo@example.edu', '9899909999', 'OTHER',
 '2005-05-05', 'Computer Science', 'B.Tech CSE', 2,
 'Demo Address', 'Demo Guardian', '9899919999', '2026-07-15');

UPDATE students SET address = 'Updated Demo Address' WHERE student_id = 9999;
SELECT student_id, full_name, address FROM students WHERE student_id = 9999;
DELETE FROM students WHERE student_id = 9999;
ROLLBACK;

-- 21. Show students with no active room allocation.
SELECT s.student_id, s.full_name
FROM students s
WHERE NOT EXISTS (
    SELECT 1 FROM room_allocations ra
    WHERE ra.student_id = s.student_id AND ra.allocation_status = 'ACTIVE'
);

-- 22. List expired mess subscriptions.
SELECT subscription_id, student_id, end_date
FROM meal_subscriptions WHERE subscription_status = 'EXPIRED';

-- 23. Average payment amount by payment method.
SELECT payment_method, ROUND(AVG(amount),2) AS average_amount
FROM fee_payments GROUP BY payment_method;

-- 24. Students whose guardian name contains 'Sharma'.
SELECT student_id, full_name, guardian_name
FROM students WHERE guardian_name LIKE '%Sharma%';

-- END FILE: 10_basic_sql_queries.sql


-- ============================================================================
-- BEGIN FILE: 11_joins.sql
-- ============================================================================
-- 11. SQL JOINS
USE hostel_mess_management;

-- 1. INNER JOIN: students with their currently allocated hostel and room.
SELECT s.student_id, s.full_name, h.hostel_name, r.room_number, ra.allocation_status
FROM students s
INNER JOIN room_allocations ra ON ra.student_id = s.student_id AND ra.allocation_status = 'ACTIVE'
INNER JOIN rooms r ON r.room_id = ra.room_id
INNER JOIN hostels h ON h.hostel_id = r.hostel_id
ORDER BY h.hostel_name, r.room_number;

-- 2. LEFT JOIN: all rooms, including rooms with no active occupants.
SELECT h.hostel_name, r.room_number, r.total_capacity,
       COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END) AS occupied_beds
FROM hostels h
JOIN rooms r ON r.hostel_id = h.hostel_id
LEFT JOIN room_allocations ra ON ra.room_id = r.room_id
GROUP BY h.hostel_name, r.room_number, r.total_capacity
ORDER BY h.hostel_name, r.room_number;

-- 3. INNER JOIN: students with their mess plan.
SELECT s.student_id, s.full_name, mp.plan_name, ms.start_date, ms.end_date, ms.subscription_status
FROM students s
JOIN meal_subscriptions ms ON ms.student_id = s.student_id
JOIN mess_plans mp ON mp.plan_id = ms.plan_id
ORDER BY s.student_id;

-- 4. RIGHT JOIN: all hostels, including those with no rooms (if added later).
SELECT h.hostel_name, r.room_number, r.room_status
FROM rooms r RIGHT JOIN hostels h ON h.hostel_id = r.hostel_id
ORDER BY h.hostel_name, r.room_number;

-- 5. CROSS JOIN: every mess plan paired with every hostel (planning comparison).
SELECT h.hostel_name, mp.plan_name, mp.monthly_price
FROM hostels h CROSS JOIN mess_plans mp
ORDER BY h.hostel_name, mp.monthly_price;

-- 6. SELF JOIN: students in the same department (show each pair once).
SELECT s1.full_name AS student_one, s2.full_name AS student_two, s1.department
FROM students s1
JOIN students s2 ON s1.department = s2.department AND s1.student_id < s2.student_id
ORDER BY s1.department, s1.full_name;

-- 7. Students with pending complaints.
SELECT s.student_id, s.full_name, c.complaint_id, c.subject, c.priority, c.complaint_status
FROM students s JOIN complaints c ON c.student_id = s.student_id
WHERE c.complaint_status IN ('OPEN','IN_PROGRESS')
ORDER BY c.priority DESC, c.submission_date;

-- 8. Students who have no PAID hostel fee record.
SELECT s.student_id, s.full_name
FROM students s
LEFT JOIN fee_payments fp
  ON fp.student_id = s.student_id AND fp.fee_type = 'HOSTEL' AND fp.payment_status = 'PAID'
WHERE fp.payment_id IS NULL;

-- END FILE: 11_joins.sql


-- ============================================================================
-- BEGIN FILE: 12_subqueries.sql
-- ============================================================================
-- 12. SUBQUERIES
USE hostel_mess_management;

-- 1. Single-row subquery: rooms costing more than average monthly rent.
SELECT room_id, room_number, monthly_rent
FROM rooms
WHERE monthly_rent > (SELECT AVG(monthly_rent) FROM rooms);

-- 2. Multiple-row subquery: students who have made at least one payment.
SELECT student_id, full_name FROM students
WHERE student_id IN (SELECT student_id FROM fee_payments);

-- 3. Nested subquery: students allocated to rooms in the most expensive hostel by average room rent.
SELECT DISTINCT s.student_id, s.full_name
FROM students s
JOIN room_allocations ra ON ra.student_id = s.student_id AND ra.allocation_status = 'ACTIVE'
JOIN rooms r ON r.room_id = ra.room_id
WHERE r.hostel_id = (
    SELECT hostel_id FROM rooms GROUP BY hostel_id
    ORDER BY AVG(monthly_rent) DESC LIMIT 1
);

-- 4. Correlated subquery: rooms whose occupied beds are above the average occupancy of all rooms.
SELECT r.room_id, r.room_number,
       (SELECT COUNT(*) FROM room_allocations ra
        WHERE ra.room_id = r.room_id AND ra.allocation_status = 'ACTIVE') AS occupied_beds
FROM rooms r
WHERE (SELECT COUNT(*) FROM room_allocations ra
       WHERE ra.room_id = r.room_id AND ra.allocation_status = 'ACTIVE') >
      (SELECT AVG(room_occupancy)
       FROM (SELECT COUNT(ra2.allocation_id) AS room_occupancy
             FROM rooms r2 LEFT JOIN room_allocations ra2
               ON ra2.room_id = r2.room_id AND ra2.allocation_status = 'ACTIVE'
             GROUP BY r2.room_id) occupancy_by_room);

-- 5. EXISTS: students who have at least one complaint.
SELECT s.student_id, s.full_name FROM students s
WHERE EXISTS (SELECT 1 FROM complaints c WHERE c.student_id = s.student_id);

-- 6. NOT EXISTS: students who have never submitted a complaint.
SELECT s.student_id, s.full_name FROM students s
WHERE NOT EXISTS (SELECT 1 FROM complaints c WHERE c.student_id = s.student_id);

-- 7. ANY: payments greater than at least one payment made by student 1.
SELECT payment_id, student_id, amount
FROM fee_payments
WHERE amount > ANY (SELECT amount FROM fee_payments WHERE student_id = 1);

-- 8. ALL: payments greater than every payment made by student 6.
SELECT payment_id, student_id, amount
FROM fee_payments
WHERE amount > ALL (SELECT amount FROM fee_payments WHERE student_id = 6);

-- 9. Students paying more than the average amount of PAID hostel fees.
SELECT s.student_id, s.full_name, SUM(fp.amount) AS paid_hostel_fees
FROM students s JOIN fee_payments fp ON fp.student_id = s.student_id
WHERE fp.fee_type = 'HOSTEL' AND fp.payment_status = 'PAID'
GROUP BY s.student_id, s.full_name
HAVING SUM(fp.amount) > (
    SELECT AVG(amount) FROM fee_payments
    WHERE fee_type = 'HOSTEL' AND payment_status = 'PAID'
);

-- END FILE: 12_subqueries.sql


-- ============================================================================
-- BEGIN FILE: 13_transactions.sql
-- ============================================================================
-- 13. TRANSACTIONS: COMMIT, ROLLBACK, SAVEPOINT, ROOM ALLOCATION AND TRANSFER
USE hostel_mess_management;

-- Example A: payment transaction. This demonstration is rolled back to keep sample data unchanged.
START TRANSACTION;
INSERT INTO fee_payments
(student_id, fee_type, amount, payment_date, payment_method, transaction_reference, payment_status)
VALUES (30, 'OTHER', 500.00, CURRENT_DATE(), 'UPI', 'DEMO-ROLLBACK-PAYMENT-001', 'PAID');
SAVEPOINT payment_saved;
UPDATE fee_payments SET amount = 550.00
WHERE transaction_reference = 'DEMO-ROLLBACK-PAYMENT-001';
ROLLBACK TO SAVEPOINT payment_saved;
ROLLBACK;

-- Example B: room transfer transaction. The following illustrates the sequence safely;
-- ROLLBACK TO SAVEPOINT cancels both the checkout and the new room assignment.
START TRANSACTION;
SAVEPOINT before_room_transfer;
SET @old_allocation_id = (
    SELECT allocation_id FROM room_allocations
    WHERE student_id = 1 AND allocation_status = 'ACTIVE'
    ORDER BY allocation_id DESC LIMIT 1
);
UPDATE room_allocations
SET allocation_status = 'COMPLETED', check_out_date = CURRENT_DATE()
WHERE allocation_id = @old_allocation_id;
INSERT INTO room_allocations
(student_id, room_id, allocation_date, check_in_date, allocation_status)
VALUES (1, 8, CURRENT_DATE(), CURRENT_DATE(), 'ACTIVE');
ROLLBACK TO SAVEPOINT before_room_transfer;
COMMIT;

-- Example C: explicit COMMIT pattern for a real allocation.
-- Review the student and room first, then run the stored procedure separately:
-- CALL allocate_room(23, 8);
-- The procedure starts its own transaction and commits only after validation succeeds.

-- Example D: explicit ROLLBACK pattern for a manually controlled workflow.
-- START TRANSACTION;
-- UPDATE fee_payments SET payment_status = 'PAID' WHERE payment_id = 999999;
-- ROLLBACK;

-- END FILE: 13_transactions.sql


-- ============================================================================
-- BEGIN FILE: 14_reports.sql
-- ============================================================================
-- 14. HOSTEL AND MESS MANAGEMENT REPORTS
USE hostel_mess_management;

-- 1. Total registered students.
SELECT COUNT(*) AS total_registered_students FROM students;

-- 2. Total hostels.
SELECT COUNT(*) AS total_hostels FROM hostels;

-- 3. Total rooms.
SELECT COUNT(*) AS total_rooms FROM rooms;

-- 4. Total room capacity.
SELECT COALESCE(SUM(total_capacity),0) AS total_bed_capacity FROM rooms;

-- 5. Total occupied beds.
SELECT COUNT(*) AS total_occupied_beds
FROM room_allocations WHERE allocation_status = 'ACTIVE';

-- 6. Total available beds.
SELECT COALESCE(SUM(available_beds),0) AS total_available_beds FROM room_occupancy_view;

-- 7. Hostel-wise occupancy.
SELECT h.hostel_id, h.hostel_name,
       COALESCE(SUM(rv.occupied_beds),0) AS occupied_beds,
       COALESCE(SUM(rv.total_capacity),0) AS total_capacity,
       ROUND(100 * COALESCE(SUM(rv.occupied_beds),0) / NULLIF(SUM(rv.total_capacity),0),2) AS occupancy_percentage
FROM hostels h LEFT JOIN room_occupancy_view rv ON rv.hostel_id = h.hostel_id
GROUP BY h.hostel_id, h.hostel_name;

-- 8. Students without active room allocations.
SELECT s.student_id, s.full_name FROM students s
WHERE NOT EXISTS (SELECT 1 FROM room_allocations ra
                  WHERE ra.student_id=s.student_id AND ra.allocation_status='ACTIVE');

-- 9. Students with active room allocations.
SELECT * FROM student_hostel_details WHERE allocation_status='ACTIVE';

-- 10. Students with expired mess subscriptions.
SELECT s.student_id, s.full_name, ms.end_date, mp.plan_name
FROM meal_subscriptions ms JOIN students s ON s.student_id=ms.student_id
JOIN mess_plans mp ON mp.plan_id=ms.plan_id
WHERE ms.subscription_status='EXPIRED';

-- 11. Total mess revenue (paid mess payments).
SELECT COALESCE(SUM(amount),0) AS total_mess_revenue
FROM fee_payments WHERE fee_type='MESS' AND payment_status='PAID';

-- 12. Total hostel fee collection.
SELECT COALESCE(SUM(amount),0) AS total_hostel_fee_collection
FROM fee_payments WHERE fee_type='HOSTEL' AND payment_status='PAID';

-- 13. Students with pending payments.
SELECT s.student_id, s.full_name, SUM(fp.amount) AS pending_amount
FROM students s JOIN fee_payments fp ON fp.student_id=s.student_id
WHERE fp.payment_status='PENDING'
GROUP BY s.student_id, s.full_name ORDER BY pending_amount DESC;

-- 14. Highest-paying students (paid amount).
SELECT student_id, full_name, total_fees_paid
FROM student_fee_summary ORDER BY total_fees_paid DESC LIMIT 10;

-- 15. Monthly fee collection.
SELECT DATE_FORMAT(payment_date,'%Y-%m') AS payment_month,
       SUM(amount) AS collected_amount
FROM fee_payments WHERE payment_status='PAID'
GROUP BY DATE_FORMAT(payment_date,'%Y-%m') ORDER BY payment_month;

-- 16. Complaints by category.
SELECT complaint_category, COUNT(*) AS complaint_count
FROM complaints GROUP BY complaint_category ORDER BY complaint_count DESC;

-- 17. Pending complaints (OPEN or IN_PROGRESS).
SELECT complaint_id, student_id, subject, priority, complaint_status, submission_date
FROM complaints WHERE complaint_status IN ('OPEN','IN_PROGRESS')
ORDER BY FIELD(priority,'HIGH','MEDIUM','LOW'), submission_date;

-- 18. Resolved complaints.
SELECT complaint_id, student_id, subject, resolved_date, resolution_notes
FROM complaints WHERE complaint_status='RESOLVED';

-- 19. Students with no mess subscriptions.
SELECT s.student_id, s.full_name FROM students s
WHERE NOT EXISTS (SELECT 1 FROM meal_subscriptions ms WHERE ms.student_id=s.student_id);

-- 20. Rooms with maximum occupancy percentage.
SELECT * FROM room_occupancy_view
WHERE total_capacity > 0
  AND occupied_beds / total_capacity = (
      SELECT MAX(occupied_beds / total_capacity)
      FROM room_occupancy_view WHERE total_capacity > 0
  );

-- Additional: current active subscriptions grouped by plan.
SELECT plan_name, COUNT(*) AS active_subscribers,
       SUM(subscription_amount) AS subscription_value
FROM active_mess_subscriptions GROUP BY plan_name;

-- Additional: occupancy function example.
SELECT hostel_id, hostel_name, calculate_hostel_occupancy(hostel_id) AS occupancy_percentage
FROM hostels;

-- END FILE: 14_reports.sql
