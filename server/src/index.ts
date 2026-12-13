import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pool } from "./db/pool.js";
import companiesRouter from "./routes/companies.js";
import foldersRouter from "./routes/folders.js";
import applicationsRouter from "./routes/applications.js";
import activitiesRouter from "./routes/activities.js";
import remindersRouter from "./routes/reminders.js";
import dashboardRouter from "./routes/dashboard.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json());

app.use("/api/companies", companiesRouter);
app.use("/api/folders", foldersRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/activities", activitiesRouter);
app.use("/api/reminders", remindersRouter);
app.use("/api/dashboard", dashboardRouter);

app.get("/api/health", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS db_time, current_database() AS db_name");
    res.json({
      ok: true,
      database: result.rows[0].db_name,
      dbTime: result.rows[0].db_time,
    });
  } catch (err) {
    console.error("Health check failed:", err);
    res.status(500).json({ ok: false, error: "Database connection failed" });
  }
});

app.listen(port, () => {
  console.log(`Job Tracker API listening on http://localhost:${port}`);
});
