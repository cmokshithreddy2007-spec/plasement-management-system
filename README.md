# CampusHire — Student Placement Management System

A DBMS mini-project for a Student Placement Management System using **exactly three tables**: `placement_officer`, `student`, and `company`.

## Workflow
1. Placement officer adds/manages companies.
2. Student selects a company.
3. System checks eligibility using company minimum CGPA and maximum backlog rules.
4. Eligible student gets `Exam Eligible` status.
5. Student's online exam score is entered.
6. If score is **strictly above 70%**, status changes to `Offered`.
7. Student accepts/rejects the offer.
8. Accepting changes status to `Accepted`.

## Tech stack
- Frontend: HTML, CSS, JavaScript
- Backend: Node.js + Express
- Database: MySQL

## Setup
### 1. Install requirements
Install Node.js and MySQL.

### 2. Create database
Open MySQL Workbench or terminal and run `schema.sql`.

### 3. Configure database (optional)
If your MySQL credentials are not the defaults, set environment variables:

macOS/Linux:
```bash
export DB_HOST=localhost
export DB_USER=root
export DB_PASSWORD=your_password
export DB_NAME=placement_db
```

### 4. Install packages
```bash
npm install
```

### 5. Start
```bash
npm start
```
Open: `http://localhost:3000`

## DBMS viva points
- Primary keys uniquely identify records.
- `student.applied_company_id` is a foreign key referencing `company.company_id`.
- Eligibility is checked using `CGPA >= min_cgpa` and `backlogs <= max_backlogs`.
- Exam result and application status are updated using SQL `UPDATE` queries.
- The three-table design keeps the mini-project simple while demonstrating relational constraints and state changes.
