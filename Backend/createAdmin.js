import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import pool from "./db.js";
dotenv.config();
try {
 const {ADMIN_EMAIL,ADMIN_PASSWORD}=process.env;
 if(!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length<12) throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in .env.");
 const [rows]=await pool.execute("SELECT id FROM users WHERE email=?",[ADMIN_EMAIL]);
 if(rows.length) console.log("Admin account already exists.");
 else {
  const hash=await bcrypt.hash(ADMIN_PASSWORD,12);
  await pool.execute("INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,'admin')",[process.env.ADMIN_NAME||"Administrator",ADMIN_EMAIL,hash]);
  console.log("Admin account created:",ADMIN_EMAIL);
 }
} catch(e) { console.error(e.message); process.exitCode=1; }
finally { await pool.end(); }
