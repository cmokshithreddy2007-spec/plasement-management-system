CREATE DATABASE IF NOT EXISTS placement_db;
USE placement_db;

DROP TABLE IF EXISTS student;
DROP TABLE IF EXISTS company;
DROP TABLE IF EXISTS placement_officer;

-- 1. Placement Officer table
CREATE TABLE placement_officer (
    officer_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    password VARCHAR(100) NOT NULL
);

-- 2. Company table
CREATE TABLE company (
    company_id INT PRIMARY KEY AUTO_INCREMENT,
    company_name VARCHAR(120) NOT NULL,
    job_role VARCHAR(120) NOT NULL,
    package_lpa DECIMAL(5,2) NOT NULL,
    min_cgpa DECIMAL(3,2) NOT NULL,
    max_backlogs INT NOT NULL DEFAULT 0,
    exam_required TINYINT(1) NOT NULL DEFAULT 1,
    job_status ENUM('Open','Closed') DEFAULT 'Open'
);

-- 3. Student table
-- A student's current application is represented here so the project stays within exactly 3 tables.
CREATE TABLE student (
    student_id INT PRIMARY KEY AUTO_INCREMENT,
    roll_no VARCHAR(30) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    department VARCHAR(80) NOT NULL,
    cgpa DECIMAL(3,2) NOT NULL,
    backlogs INT NOT NULL DEFAULT 0,
    applied_company_id INT NULL,
    exam_score DECIMAL(5,2) NULL,
    application_status ENUM('Not Applied','Applied','Exam Eligible','Exam Failed','Offered','Accepted','Rejected') DEFAULT 'Not Applied',
    FOREIGN KEY (applied_company_id) REFERENCES company(company_id) ON DELETE SET NULL
);

INSERT INTO placement_officer (name, email, password) VALUES
('Dr. Priya Sharma','placement@college.edu','admin123');

INSERT INTO company (company_name, job_role, package_lpa, min_cgpa, max_backlogs, exam_required, job_status) VALUES
('TechNova Solutions','Software Developer',8.50,7.00,0,1,'Open'),
('CloudSphere Technologies','Cloud Engineer',7.20,6.50,1,1,'Open'),
('DataMind Analytics','Data Analyst',6.00,6.00,0,1,'Open'),
('WebWorks Pvt Ltd','Frontend Developer',5.50,5.50,2,1,'Open');

INSERT INTO student (roll_no,name,email,department,cgpa,backlogs,application_status) VALUES
('23CSE001','Arjun Kumar','arjun@example.com','CSE',8.40,0,'Not Applied'),
('23CSE002','Meghana Rao','meghana@example.com','CSE',7.10,0,'Not Applied'),
('23ECE003','Rahul Verma','rahul@example.com','ECE',6.20,1,'Not Applied'),
('23CSE004','Sneha Reddy','sneha@example.com','CSE',5.80,0,'Not Applied');
