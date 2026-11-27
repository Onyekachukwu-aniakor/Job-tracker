# Career application tracker

## Problem
I'm actively job hunting. I search Indeed, LinkedIn and other job portals. The issue is that I often lose track of the jobs I have applied to, what the job description said, what URL it was listed at, and what cover letter I submitted.

## Solution
Develop a hosted job tracking portal where I can store job information, company details, contacts, application status, apply date, deadline, interviews, the cover letter I sent, and everything else I need for my records.

## User
It's for anyone who wants a simple but effective way to track both jobs they have applied to and jobs they plan to apply to. It is a hosted website: each person creates their own account, logs in, and sees only their own data.

## Application statuses
Every job has one of these statuses:

| Status | Meaning |
|---|---|
| Saved | Planning to apply. Not applied yet. |
| Applied | Application submitted. |
| Interviewing | At least one interview scheduled or done. |
| Offer | Received an offer. |
| Rejected | The company turned me down. |
| Withdrawn | I withdrew from the process. |

**Jobs I plan to apply to** are jobs with status **Saved**. They have a `planned_apply_date` (the date I intend to apply) and can have a `deadline`. When I apply, I change the status to Applied and set the `applied_date` to the date I actually applied.

## Features

### Accounts
- Sign up with name, email and password
- Log in and log out
- Reset a forgotten password by email: request a reset link, then set a new password using that link (the link expires and can only be used once)
- Each user can only see, edit and delete their own jobs, companies, contacts, interviews and notes

### Dashboard
- Summary cards showing: total applied, interviewing, offers, rejected, and deadlines coming soon
- "Deadlines coming soon" means Saved jobs whose deadline is within the next 7 days (today included)
- A list of Saved jobs with deadlines in the next 7 days, so I never miss an application
- A list of Saved jobs whose planned apply date is within the next 7 days

### All jobs page
- Lists all my jobs, 10 per page by default
- I can change the number of jobs per page (10, 25 or 50)
- Search across all fields (job title, company, description, location, notes, cover letter, etc.)
- Filter by status, job board, job type and work arrangement
- Sort by job title, company, status, deadline, planned apply date, applied date or date added, in ascending or descending order

### Jobs
- Add a new job
- Edit a job
- Delete a job (with a confirmation step)
- Paste the cover letter text, and upload the cover letter file I actually sent (PDF or DOCX, maximum 7 MB)
- Download, replace or remove the uploaded cover letter file
- Job detail page showing all job information, company, contacts, interviews and notes
- Add, edit and delete notes from the job detail page
- Add, edit and delete interviews from the job detail page

### Companies
- Add a new company
- Pick an existing company when adding or editing a job, so I don't have to retype it
- Edit company details

### Contacts
- Add recruiter or hiring manager contacts to a company
- Link a contact to a specific job

## Data

### USERS
- id
- name
- email (unique)
- password_hash
- created_at

### PASSWORD_RESETS
- id
- user_id
- token_hash
- expires_at
- used_at
- created_at

### JOBS
- id
- user_id
- company_id
- job_title
- job_description
- job_url
- job_source (Indeed, LinkedIn, Company website, Referral, Other)
- applied_status (Saved, Applied, Interviewing, Offer, Rejected, Withdrawn)
- planned_apply_date (for Saved jobs: the date I plan to apply)
- applied_date (the date I actually applied)
- deadline
- location
- work_arrangement (Remote, Hybrid, Onsite)
- job_type (Full-time, Part-time, Contract, Internship)
- salary_min
- salary_max
- cover_letter (text)
- cover_letter_file_name (original name of the uploaded file)
- cover_letter_file_path (where the uploaded file is stored)
- created_at
- updated_at

### COMPANY
- id
- user_id
- company_name
- about
- website
- industry
- location

### CONTACTS
- id
- user_id
- company_id
- job_id (optional)
- name
- role (Recruiter, Hiring manager, Other)
- email

### INTERVIEWS
- id
- job_id
- interview_date
- interview_type (Phone screen, Technical, Behavioural, Final, Other)
- outcome (Pending, Passed, Failed)

### NOTES
- id
- job_id
- note
- created_at

## Tech stack

### Backend
- Node.js
- Express.js

### Frontend
- React
- Tailwind CSS v4 for styling
- shadcn/ui for UI components
- Axios for calling the backend API

### Database
- Neon serverless Postgres

### Hosting
- Vercel for both the React frontend and the Express backend

### Email
- Resend for sending password reset emails

### File storage
- Neon Object Storage (a private bucket in the same Neon project as the database) for uploaded cover letter files
- Files are uploaded directly from the browser (computer or phone) to storage through a short-lived presigned upload link, because Vercel limits request bodies sent to the backend to about 4.5 MB, below the 7 MB maximum. The backend issues the link only for the user's own job, signed for the file's type and size, and checks the stored file before attaching it.
- Cover letter files are private: only the user who owns the job can download them
- Downloads go through the backend, which checks that the logged-in user owns the job before returning the file. File URLs are never shown publicly.
