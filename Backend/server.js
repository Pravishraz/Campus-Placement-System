import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import {fileURLToPath} from "url";
import pool from "./db.js";
import {auth,roles} from "./auth.js";

dotenv.config();
if(!process.env.JWT_SECRET || process.env.JWT_SECRET.length<24) throw new Error("Set JWT_SECRET (at least 24 characters) in backend/.env");
const app=express(), PORT=Number(process.env.PORT||5000);
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const uploadDir=path.join(__dirname,"uploads");
fs.mkdirSync(uploadDir,{recursive:true});
app.use(cors()); app.use(express.json({limit:"1mb"}));
app.use("/uploads",express.static(uploadDir));

const storage=multer.diskStorage({
 destination:(_req,_file,cb)=>cb(null,uploadDir),
 filename:(_req,file,cb)=>cb(null,`${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname).toLowerCase()}`)
});
const upload=multer({storage,limits:{fileSize:5*1024*1024},fileFilter:(_req,file,cb)=>{
 const ext=path.extname(file.originalname).toLowerCase();
 cb([".pdf",".doc",".docx"].includes(ext)?null:new Error("Resume must be PDF, DOC or DOCX."),[".pdf",".doc",".docx"].includes(ext));
}});
const tokenFor=u=>jwt.sign({id:u.id,name:u.name,email:u.email,role:u.role},process.env.JWT_SECRET,{expiresIn:"8h"});
const safeUser=u=>({id:u.id,name:u.name,email:u.email,role:u.role,phone:u.phone,department:u.department,graduation_year:u.graduation_year,company_name:u.company_name});
const profileFields="id,name,email,phone,department,graduation_year,college_name,degree,specialization,current_semester,cgpa,bio,skills,projects,certifications,experience,linkedin_url,github_url,twitter_url,portfolio_url,resume_file";

app.get("/api/health",(_req,res)=>res.json({ok:true,service:"CampusConnect API"}));

app.post("/api/auth/register",async(req,res)=>{
 try{
  const {name,email,password,role,phone,department,graduation_year,company_name}=req.body;
  const n=String(name||"").trim(), e=String(email||"").trim().toLowerCase();
  if(!n||!e||!password) return res.status(400).json({message:"Name, email and password are required."});
  if(String(password).length<8) return res.status(400).json({message:"Password must be at least 8 characters."});
  if(!["student","recruiter"].includes(role)) return res.status(400).json({message:"Choose Student or Recruiter. Admin is created separately."});
  if(role==="student"&&!department) return res.status(400).json({message:"Department is required."});
  if(role==="recruiter"&&!company_name) return res.status(400).json({message:"Company name is required."});
  const hash=await bcrypt.hash(password,12);
  const [r]=await pool.execute("INSERT INTO users(name,email,password_hash,role,phone,department,graduation_year,company_name) VALUES(?,?,?,?,?,?,?,?)",[n,e,hash,role,phone||null,department||null,graduation_year?Number(graduation_year):null,company_name||null]);
  const u={id:r.insertId,name:n,email:e,role,phone,department,graduation_year,company_name};
  res.status(201).json({token:tokenFor(u),user:safeUser(u)});
 }catch(err){if(err.code==="ER_DUP_ENTRY")return res.status(409).json({message:"Email already registered."});console.error(err);res.status(500).json({message:"Registration failed."});}
});

app.post("/api/auth/login",async(req,res)=>{
 try{
  const email=String(req.body.email||"").trim().toLowerCase(), password=String(req.body.password||"");
  const [rows]=await pool.execute("SELECT * FROM users WHERE email=?",[email]);
  const u=rows[0];
  if(!u||!(await bcrypt.compare(password,u.password_hash)))return res.status(401).json({message:"Incorrect email or password."});
  res.json({token:tokenFor(u),user:safeUser(u)});
 }catch(err){console.error(err);res.status(500).json({message:"Login failed."});}
});

app.get("/api/auth/me",auth,async(req,res)=>{
 const [rows]=await pool.execute("SELECT id,name,email,role,phone,department,graduation_year,company_name FROM users WHERE id=?",[req.user.id]);
 if(!rows[0])return res.status(404).json({message:"User not found."});
 res.json({user:rows[0]});
});


// Student profile: read and update personal, academic and professional details.
app.get("/api/student/profile",auth,roles("student"),async(req,res)=>{
 try{const [rows]=await pool.execute(`SELECT ${profileFields} FROM users WHERE id=?`,[req.user.id]);if(!rows.length)return res.status(404).json({message:"Student not found."});res.json({profile:rows[0]});}
 catch(e){console.error(e);res.status(500).json({message:"Could not load student profile."});}
});
app.put("/api/student/profile",auth,roles("student"),async(req,res)=>{
 try{
  const keys=["name","phone","department","graduation_year","college_name","degree","specialization","current_semester","cgpa","bio","skills","projects","certifications","experience","linkedin_url","github_url","twitter_url","portfolio_url"];
  const values=keys.map(k=>req.body[k]===undefined||req.body[k]===""?null:req.body[k]);
  if(req.body.cgpa!==undefined&&req.body.cgpa!==null&&req.body.cgpa!==""&&(Number(req.body.cgpa)<0||Number(req.body.cgpa)>10))return res.status(400).json({message:"CGPA must be between 0 and 10."});
  const assignments=keys.map(k=>`${k}=?`).join(",");
  await pool.execute(`UPDATE users SET ${assignments} WHERE id=?`,[...values,req.user.id]);
  const [rows]=await pool.execute(`SELECT ${profileFields} FROM users WHERE id=?`,[req.user.id]);res.json({message:"Profile updated successfully.",profile:rows[0]});
 }catch(e){console.error(e);res.status(500).json({message:"Could not update profile."});}
});
app.post("/api/student/profile/resume",auth,roles("student"),upload.single("resume"),async(req,res)=>{
 try{if(!req.file)return res.status(400).json({message:"Choose a PDF, DOC or DOCX resume."});
  const [old]=await pool.execute("SELECT resume_file FROM users WHERE id=?",[req.user.id]);
  await pool.execute("UPDATE users SET resume_file=? WHERE id=?",[req.file.filename,req.user.id]);
  if(old[0]?.resume_file){const oldPath=path.join(uploadDir,old[0].resume_file);if(fs.existsSync(oldPath))fs.unlinkSync(oldPath);}
  res.json({message:"Resume uploaded successfully.",resume_file:req.file.filename});
 }catch(e){if(req.file&&fs.existsSync(req.file.path))fs.unlinkSync(req.file.path);console.error(e);res.status(500).json({message:"Could not upload resume."});}
});
app.get("/api/admin/students/:id/profile",auth,roles("admin"),async(req,res)=>{
 try{const [rows]=await pool.execute(`SELECT ${profileFields} FROM users WHERE id=? AND role='student'`,[Number(req.params.id)]);if(!rows.length)return res.status(404).json({message:"Student not found."});res.json({profile:rows[0]});}
 catch(e){console.error(e);res.status(500).json({message:"Could not load student profile."});}
});

app.get("/api/jobs",async(req,res)=>{
 try{
  const search=String(req.query.search||"").trim();
  const location=String(req.query.location||"").trim();
  const type=String(req.query.type||"").trim();
  let sql="SELECT j.*, u.company_name AS recruiter_company FROM jobs j LEFT JOIN users u ON u.id=j.recruiter_id WHERE 1=1",p=[];
  if(search){sql+=" AND (j.title LIKE ? OR j.company LIKE ? OR j.location LIKE ? OR j.description LIKE ? OR COALESCE(j.eligibility,'') LIKE ?)";const q=`%${search}%`;p.push(q,q,q,q,q);}
  if(location){sql+=" AND j.location LIKE ?";p.push(`%${location}%`);}
  if(["Internship","Full-time","Part-time"].includes(type)){sql+=" AND j.job_type=?";p.push(type);}
  sql+=" ORDER BY j.created_at DESC";
  const [jobs]=await pool.execute(sql,p);res.json({jobs});
 }catch(e){console.error(e);res.status(500).json({message:"Could not load jobs."});}
});

app.get("/api/external/jobs",async(req,res)=>{
 try{
  const {ADZUNA_APP_ID,ADZUNA_APP_KEY}=process.env;
  if(!ADZUNA_APP_ID||!ADZUNA_APP_KEY)return res.status(503).json({message:"External job search is not configured yet. Add ADZUNA_APP_ID and ADZUNA_APP_KEY to backend/.env."});
  const params=new URLSearchParams({app_id:ADZUNA_APP_ID,app_key:ADZUNA_APP_KEY,results_per_page:"20","content-type":"application/json"});
  if(req.query.search)params.set("what",String(req.query.search).slice(0,100));
  if(req.query.location)params.set("where",String(req.query.location).slice(0,100));
  const response=await fetch(`https://api.adzuna.com/v1/api/jobs/in/search/1?${params.toString()}`,{headers:{Accept:"application/json"},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error(`Adzuna returned ${response.status}`);
  const data=await response.json();
  const jobs=(data.results||[]).map(j=>({id:j.id,title:j.title,company:j.company?.display_name||"Company not specified",location:j.location?.display_name||"India",description:j.description||"",url:j.redirect_url,created:j.created,salary:j.salary_min&&j.salary_max?`${j.salary_currency||""} ${j.salary_min} - ${j.salary_max}`:"Not disclosed",source:"Adzuna"}));
  res.json({jobs,source:"Adzuna",attribution:"Jobs by Adzuna"});
 }catch(e){console.error("External job search:",e.message);res.status(502).json({message:"Could not retrieve external jobs right now. Please try again later."});}
});

app.post("/api/jobs",auth,roles("recruiter"),async(req,res)=>{
 try{
  const {title,company,location,job_type,description,eligibility,salary,deadline}=req.body;
  if(![title,company,location,job_type,description].every(v=>String(v||"").trim()))return res.status(400).json({message:"Complete all required fields."});
  if(!["Internship","Full-time","Part-time"].includes(job_type))return res.status(400).json({message:"Invalid job type."});
  const [r]=await pool.execute("INSERT INTO jobs(recruiter_id,title,company,location,job_type,description,eligibility,salary,deadline) VALUES(?,?,?,?,?,?,?,?,?)",[req.user.id,title.trim(),company.trim(),location.trim(),job_type,description.trim(),eligibility||null,salary||null,deadline||null]);
  res.status(201).json({message:"Opportunity published.",jobId:r.insertId});
 }catch(e){console.error(e);res.status(500).json({message:"Could not publish job."});}
});

app.post("/api/admin/jobs",auth,roles("admin"),async(req,res)=>{
 try{
  const {title,company,location,job_type,description,eligibility,salary,deadline}=req.body;
  if(![title,company,location,job_type,description].every(v=>String(v||"").trim()))return res.status(400).json({message:"Complete all required fields."});
  if(!["Internship","Full-time","Part-time"].includes(job_type))return res.status(400).json({message:"Invalid job type."});
  const [r]=await pool.execute("INSERT INTO jobs(recruiter_id,title,company,location,job_type,description,eligibility,salary,deadline) VALUES(?,?,?,?,?,?,?,?,?)",[req.user.id,title.trim(),company.trim(),location.trim(),job_type,description.trim(),eligibility||null,salary||null,deadline||null]);
  res.status(201).json({message:"Opportunity published by admin.",jobId:r.insertId});
 }catch(e){console.error(e);res.status(500).json({message:"Could not publish opportunity."});}
});

app.get("/api/recruiter/jobs",auth,roles("recruiter"),async(req,res)=>{
 const [jobs]=await pool.execute("SELECT * FROM jobs WHERE recruiter_id=? ORDER BY created_at DESC",[req.user.id]);res.json({jobs});
});

app.get("/api/admin/jobs",auth,roles("admin"),async(_req,res)=>{
 const [jobs]=await pool.execute("SELECT j.*,u.name AS posted_by,u.role AS poster_role FROM jobs j JOIN users u ON u.id=j.recruiter_id ORDER BY j.created_at DESC");
 res.json({jobs});
});

app.put("/api/jobs/:id",auth,async(req,res)=>{
 try{
  const id=Number(req.params.id),{title,company,location,job_type,description,eligibility,salary,deadline}=req.body;
  if(![title,company,location,job_type,description].every(v=>String(v||"").trim()))return res.status(400).json({message:"Complete all required fields."});
  if(!["Internship","Full-time","Part-time"].includes(job_type))return res.status(400).json({message:"Invalid job type."});
  const [rows]=await pool.execute("SELECT recruiter_id FROM jobs WHERE id=?",[id]);
  if(!rows.length)return res.status(404).json({message:"Job not found."});
  if(req.user.role!=="admin"&&!(req.user.role==="recruiter"&&rows[0].recruiter_id===req.user.id))return res.status(403).json({message:"Not allowed to edit this job."});
  await pool.execute("UPDATE jobs SET title=?,company=?,location=?,job_type=?,description=?,eligibility=?,salary=?,deadline=? WHERE id=?",[title.trim(),company.trim(),location.trim(),job_type,description.trim(),eligibility||null,salary||null,deadline||null,id]);
  res.json({message:"Opportunity updated successfully."});
 }catch(e){console.error(e);res.status(500).json({message:"Could not update opportunity."});}
});

app.delete("/api/jobs/:id",auth,async(req,res)=>{
 const id=Number(req.params.id);const [rows]=await pool.execute("SELECT recruiter_id FROM jobs WHERE id=?",[id]);
 if(!rows[0])return res.status(404).json({message:"Job not found."});
 if(req.user.role!=="admin"&&!(req.user.role==="recruiter"&&rows[0].recruiter_id===req.user.id))return res.status(403).json({message:"Not allowed to delete this job."});
 await pool.execute("DELETE FROM jobs WHERE id=?",[id]);res.json({message:"Job deleted."});
});

app.post("/api/jobs/:id/apply",auth,roles("student"),upload.single("resume"),async(req,res)=>{
 try{
  const jobId=Number(req.params.id);const [jobs]=await pool.execute("SELECT id FROM jobs WHERE id=?",[jobId]);
  if(!jobs.length){if(req.file)fs.unlinkSync(req.file.path);return res.status(404).json({message:"Job not found."});}
  const [old]=await pool.execute("SELECT id FROM applications WHERE job_id=? AND student_id=?",[jobId,req.user.id]);
  if(old.length){if(req.file)fs.unlinkSync(req.file.path);return res.status(409).json({message:"You have already applied."});}
  await pool.execute("INSERT INTO applications(job_id,student_id,resume_file,cover_letter) VALUES(?,?,?,?)",[jobId,req.user.id,req.file?.filename||null,req.body.cover_letter||null]);
  res.status(201).json({message:"Application submitted successfully."});
 }catch(e){if(req.file&&fs.existsSync(req.file.path))fs.unlinkSync(req.file.path);if(e.code==="ER_DUP_ENTRY")return res.status(409).json({message:"You have already applied."});console.error(e);res.status(500).json({message:"Could not submit application."});}
});

app.get("/api/applications/mine",auth,roles("student"),async(req,res)=>{
 const [applications]=await pool.execute("SELECT a.id,a.status,a.applied_at,j.title,j.company,j.location,j.job_type FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.student_id=? ORDER BY a.applied_at DESC",[req.user.id]);res.json({applications});
});

app.get("/api/recruiter/applications",auth,roles("recruiter"),async(req,res)=>{
 const [applications]=await pool.execute("SELECT a.id,a.status,a.applied_at,a.resume_file,a.cover_letter,s.name student_name,s.email student_email,s.department,s.graduation_year,j.title job_title,j.company FROM applications a JOIN jobs j ON j.id=a.job_id JOIN users s ON s.id=a.student_id WHERE j.recruiter_id=? ORDER BY a.applied_at DESC",[req.user.id]);res.json({applications});
});

app.patch("/api/applications/:id/status",auth,roles("recruiter"),async(req,res)=>{
 const allowed=["Under Review","Shortlisted","Rejected","Selected"],status=req.body.status,id=Number(req.params.id);
 if(!allowed.includes(status))return res.status(400).json({message:"Invalid status."});
 const [rows]=await pool.execute("SELECT a.id FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.id=? AND j.recruiter_id=?",[id,req.user.id]);
 if(!rows.length)return res.status(404).json({message:"Application not found."});
 await pool.execute("UPDATE applications SET status=? WHERE id=?",[status,id]);res.json({message:"Application status updated."});
});

app.get("/api/admin/stats",auth,roles("admin"),async(_req,res)=>{
 const [[users]]=await pool.query("SELECT COUNT(*) total FROM users");
 const [[students]]=await pool.query("SELECT COUNT(*) total FROM users WHERE role='student'");
 const [[recruiters]]=await pool.query("SELECT COUNT(*) total FROM users WHERE role='recruiter'");
 const [[jobs]]=await pool.query("SELECT COUNT(*) total FROM jobs");
 const [[applications]]=await pool.query("SELECT COUNT(*) total FROM applications");
 res.json({users:users.total,students:students.total,recruiters:recruiters.total,jobs:jobs.total,applications:applications.total});
});
app.get("/api/admin/users",auth,roles("admin"),async(_req,res)=>{
 const [users]=await pool.execute("SELECT id,name,email,role,department,graduation_year,resume_file,created_at FROM users ORDER BY created_at DESC");res.json({users});
});

app.use((err,_req,res,_next)=>{console.error(err);res.status(400).json({message:err.message||"Request failed."});});
app.listen(PORT,()=>console.log(`CampusConnect API running at http://localhost:${PORT}`));
