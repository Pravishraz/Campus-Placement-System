CREATE DATABASE IF NOT EXISTS campus_placement;
USE campus_placement;

CREATE TABLE IF NOT EXISTS users (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 role ENUM('student','recruiter','admin') NOT NULL DEFAULT 'student',
 phone VARCHAR(30),
 department VARCHAR(120),
 graduation_year SMALLINT,
 college_name VARCHAR(180),
 degree VARCHAR(120),
 specialization VARCHAR(160),
 current_semester VARCHAR(40),
 cgpa DECIMAL(4,2),
 bio TEXT,
 skills TEXT,
 projects TEXT,
 certifications TEXT,
 experience TEXT,
 linkedin_url VARCHAR(500),
 github_url VARCHAR(500),
 twitter_url VARCHAR(500),
 portfolio_url VARCHAR(500),
 resume_file VARCHAR(255),
 company_name VARCHAR(160),
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS jobs (
 id INT AUTO_INCREMENT PRIMARY KEY,
 recruiter_id INT NOT NULL,
 title VARCHAR(180) NOT NULL,
 company VARCHAR(160) NOT NULL,
 location VARCHAR(160) NOT NULL,
 job_type ENUM('Internship','Full-time','Part-time') NOT NULL,
 description TEXT NOT NULL,
 eligibility TEXT,
 salary VARCHAR(100),
 deadline DATE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (recruiter_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS applications (
 id INT AUTO_INCREMENT PRIMARY KEY,
 job_id INT NOT NULL,
 student_id INT NOT NULL,
 resume_file VARCHAR(255),
 cover_letter TEXT,
 status ENUM('Applied','Under Review','Shortlisted','Rejected','Selected') NOT NULL DEFAULT 'Applied',
 applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY unique_student_job (job_id, student_id),
 FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
 FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
);
