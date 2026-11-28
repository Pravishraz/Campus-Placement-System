USE campus_placement;

-- Run this once on an existing database. If a column already exists, skip that ADD COLUMN line.
ALTER TABLE users
 ADD COLUMN college_name VARCHAR(180) NULL,
 ADD COLUMN degree VARCHAR(120) NULL,
 ADD COLUMN specialization VARCHAR(160) NULL,
 ADD COLUMN current_semester VARCHAR(40) NULL,
 ADD COLUMN cgpa DECIMAL(4,2) NULL,
 ADD COLUMN bio TEXT NULL,
 ADD COLUMN skills TEXT NULL,
 ADD COLUMN projects TEXT NULL,
 ADD COLUMN certifications TEXT NULL,
 ADD COLUMN experience TEXT NULL,
 ADD COLUMN linkedin_url VARCHAR(500) NULL,
 ADD COLUMN github_url VARCHAR(500) NULL,
 ADD COLUMN twitter_url VARCHAR(500) NULL,
 ADD COLUMN portfolio_url VARCHAR(500) NULL,
 ADD COLUMN resume_file VARCHAR(255) NULL;
