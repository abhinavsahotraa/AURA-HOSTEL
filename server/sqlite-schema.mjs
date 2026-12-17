// Builds & seeds the embedded SQLite database mirroring Hostel_Room_Allocation_Mess_Management_00_run_all.sql
// Preserves all 9 tables, CHECK constraints, FOREIGN KEYs, indexes, 6 triggers, 4 views, and exact sample data.

export function buildSqliteSchemaAndSeedSql() {
  return `
PRAGMA foreign_keys = OFF;

DROP VIEW IF EXISTS active_mess_subscriptions;
DROP VIEW IF EXISTS student_fee_summary;
DROP VIEW IF EXISTS room_occupancy_view;
DROP VIEW IF EXISTS student_hostel_details;

DROP TRIGGER IF EXISTS trg_allocation_before_insert;
DROP TRIGGER IF EXISTS trg_allocation_before_update;
DROP TRIGGER IF EXISTS trg_allocation_after_insert;
DROP TRIGGER IF EXISTS trg_allocation_after_update;
DROP TRIGGER IF EXISTS trg_allocation_after_delete;
DROP TRIGGER IF EXISTS trg_complaint_after_update;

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
    student_id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL UNIQUE,
    gender TEXT NOT NULL CHECK (gender IN ('MALE','FEMALE','OTHER')),
    date_of_birth TEXT NOT NULL,
    department TEXT NOT NULL,
    course TEXT NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    address TEXT NOT NULL,
    guardian_name TEXT NOT NULL,
    guardian_contact TEXT NOT NULL,
    admission_date TEXT NOT NULL,
    CHECK (date_of_birth < admission_date)
);

CREATE TABLE hostels (
    hostel_id INTEGER PRIMARY KEY AUTOINCREMENT,
    hostel_name TEXT NOT NULL UNIQUE,
    hostel_type TEXT NOT NULL CHECK (hostel_type IN ('BOYS','GIRLS')),
    location TEXT NOT NULL,
    warden_name TEXT NOT NULL,
    contact_number TEXT NOT NULL,
    total_floors INTEGER NOT NULL CHECK (total_floors > 0)
);

CREATE TABLE rooms (
    room_id INTEGER PRIMARY KEY AUTOINCREMENT,
    hostel_id INTEGER NOT NULL,
    room_number TEXT NOT NULL,
    floor_number INTEGER NOT NULL CHECK (floor_number > 0),
    room_type TEXT NOT NULL CHECK (room_type IN ('SINGLE','DOUBLE','TRIPLE','FOUR_SHARING')),
    total_capacity INTEGER NOT NULL CHECK (total_capacity BETWEEN 1 AND 4),
    monthly_rent REAL NOT NULL CHECK (monthly_rent >= 0),
    room_status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (room_status IN ('AVAILABLE','FULL','MAINTENANCE')),
    UNIQUE (hostel_id, room_number),
    FOREIGN KEY (hostel_id) REFERENCES hostels(hostel_id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE room_allocations (
    allocation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    room_id INTEGER NOT NULL,
    allocation_date TEXT NOT NULL,
    check_in_date TEXT NOT NULL,
    check_out_date TEXT NULL,
    allocation_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (allocation_status IN ('ACTIVE','COMPLETED','CANCELLED')),
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (check_out_date IS NULL OR check_out_date >= check_in_date)
);

CREATE TABLE mess_plans (
    plan_id INTEGER PRIMARY KEY AUTOINCREMENT,
    plan_name TEXT NOT NULL UNIQUE,
    description TEXT NULL,
    monthly_price REAL NOT NULL CHECK (monthly_price >= 0),
    breakfast_included INTEGER NOT NULL DEFAULT 1,
    lunch_included INTEGER NOT NULL DEFAULT 1,
    dinner_included INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE meal_subscriptions (
    subscription_id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    plan_id INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    subscription_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (subscription_status IN ('ACTIVE','EXPIRED','CANCELLED')),
    subscription_amount REAL NOT NULL CHECK (subscription_amount >= 0),
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    FOREIGN KEY (plan_id) REFERENCES mess_plans(plan_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (end_date >= start_date)
);

CREATE TABLE fee_payments (
    payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    fee_type TEXT NOT NULL CHECK (fee_type IN ('HOSTEL','MESS','SECURITY','OTHER')),
    amount REAL NOT NULL CHECK (amount > 0),
    payment_date TEXT NOT NULL,
    payment_method TEXT NOT NULL CHECK (payment_method IN ('CASH','UPI','CARD','BANK_TRANSFER')),
    transaction_reference TEXT NULL UNIQUE,
    payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PAID','PENDING','FAILED')),
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE complaints (
    complaint_id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    complaint_category TEXT NOT NULL CHECK (complaint_category IN ('ELECTRICAL','PLUMBING','CLEANLINESS','FOOD','SECURITY','FURNITURE','OTHER')),
    subject TEXT NOT NULL,
    description TEXT NOT NULL,
    submission_date TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW','MEDIUM','HIGH')),
    complaint_status TEXT NOT NULL DEFAULT 'OPEN' CHECK (complaint_status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
    resolution_notes TEXT NULL,
    resolved_date TEXT NULL,
    FOREIGN KEY (student_id) REFERENCES students(student_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CHECK (resolved_date IS NULL OR resolved_date >= submission_date)
);

CREATE TABLE admins (
    admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
    admin_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes (03_constraints_and_indexes.sql)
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

-- Triggers (04_triggers.sql)
CREATE TRIGGER trg_allocation_before_insert
BEFORE INSERT ON room_allocations
FOR EACH ROW
WHEN NEW.allocation_status = 'ACTIVE'
BEGIN
    SELECT CASE
        WHEN (SELECT COUNT(*) FROM room_allocations WHERE student_id = NEW.student_id AND allocation_status = 'ACTIVE') > 0
        THEN RAISE(ABORT, 'Student already has an active room allocation')
    END;
    SELECT CASE
        WHEN (SELECT room_status FROM rooms WHERE room_id = NEW.room_id) = 'MAINTENANCE'
        THEN RAISE(ABORT, 'Room is under maintenance')
    END;
    SELECT CASE
        WHEN (SELECT COUNT(*) FROM room_allocations WHERE room_id = NEW.room_id AND allocation_status = 'ACTIVE') >=
             (SELECT total_capacity FROM rooms WHERE room_id = NEW.room_id)
        THEN RAISE(ABORT, 'Room capacity has been reached')
    END;
END;

CREATE TRIGGER trg_allocation_before_update
BEFORE UPDATE ON room_allocations
FOR EACH ROW
WHEN NEW.allocation_status = 'ACTIVE'
BEGIN
    SELECT CASE
        WHEN (SELECT COUNT(*) FROM room_allocations WHERE student_id = NEW.student_id AND allocation_status = 'ACTIVE' AND allocation_id <> OLD.allocation_id) > 0
        THEN RAISE(ABORT, 'Student already has another active room allocation')
    END;
    SELECT CASE
        WHEN (SELECT room_status FROM rooms WHERE room_id = NEW.room_id) = 'MAINTENANCE'
        THEN RAISE(ABORT, 'Room is under maintenance')
    END;
    SELECT CASE
        WHEN (SELECT COUNT(*) FROM room_allocations WHERE room_id = NEW.room_id AND allocation_status = 'ACTIVE' AND allocation_id <> OLD.allocation_id) >=
             (SELECT total_capacity FROM rooms WHERE room_id = NEW.room_id)
        THEN RAISE(ABORT, 'Room capacity has been reached')
    END;
END;

CREATE TRIGGER trg_allocation_after_insert
AFTER INSERT ON room_allocations
FOR EACH ROW
BEGIN
    UPDATE rooms
       SET room_status = CASE
           WHEN room_status = 'MAINTENANCE' THEN 'MAINTENANCE'
           WHEN (SELECT COUNT(*) FROM room_allocations ra WHERE ra.room_id = NEW.room_id AND ra.allocation_status = 'ACTIVE') >= total_capacity
             THEN 'FULL'
           ELSE 'AVAILABLE'
       END
     WHERE room_id = NEW.room_id;
END;

CREATE TRIGGER trg_allocation_after_update
AFTER UPDATE ON room_allocations
FOR EACH ROW
BEGIN
    UPDATE rooms
       SET room_status = CASE
           WHEN room_status = 'MAINTENANCE' THEN 'MAINTENANCE'
           WHEN (SELECT COUNT(*) FROM room_allocations ra WHERE ra.room_id = rooms.room_id AND ra.allocation_status = 'ACTIVE') >= total_capacity
             THEN 'FULL'
           ELSE 'AVAILABLE'
       END
     WHERE room_id IN (OLD.room_id, NEW.room_id);
END;

CREATE TRIGGER trg_allocation_after_delete
AFTER DELETE ON room_allocations
FOR EACH ROW
BEGIN
    UPDATE rooms
       SET room_status = CASE
           WHEN room_status = 'MAINTENANCE' THEN 'MAINTENANCE'
           WHEN (SELECT COUNT(*) FROM room_allocations ra WHERE ra.room_id = OLD.room_id AND ra.allocation_status = 'ACTIVE') >= total_capacity
             THEN 'FULL'
           ELSE 'AVAILABLE'
       END
     WHERE room_id = OLD.room_id;
END;

CREATE TRIGGER trg_complaint_after_update
AFTER UPDATE OF complaint_status ON complaints
FOR EACH ROW
BEGIN
    UPDATE complaints
       SET resolved_date = CASE
           WHEN NEW.complaint_status = 'RESOLVED' AND OLD.complaint_status <> 'RESOLVED'
             THEN COALESCE(NEW.resolved_date, date('now'))
           WHEN NEW.complaint_status <> 'RESOLVED'
             THEN NULL
           ELSE resolved_date
       END
     WHERE complaint_id = NEW.complaint_id;
END;

-- Views (07_views.sql)
CREATE VIEW student_hostel_details AS
SELECT s.student_id, s.full_name, s.email, s.department,
       h.hostel_name, r.room_number,
       COALESCE(ra.allocation_status, 'NOT_ALLOCATED') AS allocation_status,
       ra.allocation_date, ra.check_in_date
FROM students s
LEFT JOIN room_allocations ra
       ON ra.student_id = s.student_id AND ra.allocation_status = 'ACTIVE'
LEFT JOIN rooms r ON r.room_id = ra.room_id
LEFT JOIN hostels h ON h.hostel_id = r.hostel_id;

CREATE VIEW room_occupancy_view AS
SELECT h.hostel_id, h.hostel_name, r.room_id, r.room_number,
       r.total_capacity,
       COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END) AS occupied_beds,
       MAX(r.total_capacity - COUNT(CASE WHEN ra.allocation_status = 'ACTIVE' THEN 1 END), 0) AS available_beds,
       r.room_status
FROM rooms r
JOIN hostels h ON h.hostel_id = r.hostel_id
LEFT JOIN room_allocations ra ON ra.room_id = r.room_id
GROUP BY h.hostel_id, h.hostel_name, r.room_id, r.room_number,
         r.total_capacity, r.room_status;

CREATE VIEW student_fee_summary AS
SELECT s.student_id, s.full_name,
       COALESCE(SUM(CASE WHEN fp.payment_status = 'PAID' THEN fp.amount ELSE 0 END), 0.00) AS total_fees_paid,
       COALESCE(SUM(CASE WHEN fp.payment_status = 'PENDING' THEN fp.amount ELSE 0 END), 0.00) AS pending_fees,
       COALESCE(SUM(CASE WHEN fp.payment_status = 'FAILED' THEN fp.amount ELSE 0 END), 0.00) AS failed_fees
FROM students s
LEFT JOIN fee_payments fp ON fp.student_id = s.student_id
GROUP BY s.student_id, s.full_name;

CREATE VIEW active_mess_subscriptions AS
SELECT ms.subscription_id, s.student_id, s.full_name, mp.plan_name,
       ms.start_date, ms.end_date, ms.subscription_status,
       ms.subscription_amount
FROM meal_subscriptions ms
JOIN students s ON s.student_id = ms.student_id
JOIN mess_plans mp ON mp.plan_id = ms.plan_id
WHERE ms.subscription_status = 'ACTIVE';

PRAGMA foreign_keys = ON;

-- Seed Data (05_sample_data.sql)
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
(1, 'Basic Vegetarian', 'Standard vegetarian meals for all meal sessions.', 2500.00, 1, 1, 1),
(2, 'Standard Plus', 'Expanded menu with additional meal choices.', 3200.00, 1, 1, 1),
(3, 'Premium Meal Plan', 'Premium menu with snacks and special meal options.', 4000.00, 1, 1, 1);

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

-- SHA-256('AdminDemo#1') & SHA-256('AdminDemo#2')
INSERT INTO admins (admin_id, admin_name, email, password_hash) VALUES
(1, 'Hostel Administrator', 'admin1@hostel.edu', '0a9d1eb3f19f2b83b3fbaeaaec347845682b35c50a0acff76528ebc501cd5c5e'),
(2, 'Mess Administrator', 'admin2@hostel.edu', '9cbfd51e2875ba4dbae0d85933f6e72f35f6d549f747ab161f0814dccb825c20');
`;
}
