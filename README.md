# CampusConnect — Campus Placement & Internship Management System

A full-stack placement portal with Student, Recruiter and Admin roles.

## Stack
React + Vite | Node.js + Express | MySQL | JWT | bcrypt | Multer

## What's included
- Student job discovery with keyword, location and opportunity-type filters.
- One combined CampusConnect job feed that automatically displays recruiter/admin vacancies together with live external job listings from Adzuna; students use the source link to apply to external listings.
- Opportunity detail view and application submission with optional PDF/DOC/DOCX resume.
- Student application history and status tracking.
- Recruiter job publishing, own-job management and applicant review/status updates.
- Admin opportunity management: view all listings, add, edit and delete opportunities.
- Admin user list and placement statistics.

## Requirements
Node.js 18+, npm, MySQL 8+

## Setup
1. Run `database/schema.sql` in MySQL Workbench (or your MySQL client).
2. In `backend`, run `npm install`.
3. Copy `backend/.env.example` to `backend/.env`; set your MySQL password and a long random JWT secret.
4. Run `npm run create-admin` once from `backend` after configuring `.env`.
5. Run `npm run dev` from `backend`.
6. In another terminal, run `npm install` then `npm run dev` from `frontend`.
7. Open `http://localhost:5173`.

## Optional external job feed (Adzuna)
1. Register for API credentials at https://developer.adzuna.com/.
2. Add `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` to `backend/.env` and restart the backend.
3. Students see live Adzuna listings automatically mixed into the single **CampusConnect jobs** list alongside campus vacancies. Search by job title and location; external applications open the original employer listing.
4. If credentials are not configured, the CampusConnect listings and application workflow continue to work normally. Keep API credentials private and follow Adzuna attribution and usage terms.

## Using the portal
- Sign in as the admin configured in `backend/.env`.
- Open **Add opportunity** to publish verified vacancies, or **Manage opportunities** to edit/delete all listings.
- Recruiters can register, post vacancies and manage their applicants.
- Students can register, search by title/company/skill/location, filter by type and apply.

## Important: existing database
The changes in this version do not require a schema migration. If you already created the database from the earlier project version, keep using it. Restart the backend and frontend after replacing the project files.

## Real-world job listings
CampusConnect combines vacancies posted by registered recruiters/administrators with live listings from the Adzuna API. It does **not** scrape Naukri or LinkedIn. The live feed requires your own Adzuna API credentials. Admins only need to publish verified campus-specific vacancies; external listings appear automatically.

Resume uploads are optional and limited to PDF/DOC/DOCX, 5 MB. Files are stored in `backend/uploads`.

This is an educational portfolio project, not a production-ready service. Before deployment add HTTPS, rate limiting, email verification, password reset, malware scanning, audit logging, stricter upload validation, and secure private resume downloads. Never commit `.env`, passwords, API keys or real student resumes.


## Student profiles (new)
Students can open **My Profile** from the sidebar to edit personal and academic details, add a bio, skills, projects, certifications, experience and optional social links, and upload/replace a PDF/DOC/DOCX resume (maximum 5 MB). Admins can view student profiles and resumes from **Users**.

### Existing database upgrade
If you already created the MySQL database before this update, open MySQL Workbench or the MySQL terminal and run `database/add_student_profile_fields.sql` once. If you are creating a fresh database, run the updated `database/schema.sql` instead. Do not run both on a fresh database.
