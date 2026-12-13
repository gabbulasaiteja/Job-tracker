import { pool } from "./pool.js";

async function seed() {
  const client = await pool.connect();

  try {
    const existing = await client.query("SELECT COUNT(*)::int AS count FROM applications");
    if (existing.rows[0].count > 0) {
      console.log("Database already contains applications; skipping seed.");
      return;
    }

    await client.query("BEGIN");

    // 1. Folders (nested)
    const rootRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('Job Search', NULL) RETURNING id"
    );
    const jobSearchId = rootRes.rows[0].id;

    const sweRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('Software Engineering', $1) RETURNING id",
      [jobSearchId]
    );
    const sweId = sweRes.rows[0].id;

    const mncsRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('MNCs', $1) RETURNING id",
      [sweId]
    );
    const mncsId = mncsRes.rows[0].id;

    const startupsRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('Startups', $1) RETURNING id",
      [sweId]
    );
    const startupsId = startupsRes.rows[0].id;

    // 2. Companies
    const msRes = await client.query(
      "INSERT INTO companies (name, website, industry) VALUES ('Microsoft', 'https://careers.microsoft.com', 'Cloud & Enterprise Software') RETURNING id"
    );
    const msId = msRes.rows[0].id;

    const amznRes = await client.query(
      "INSERT INTO companies (name, website, industry) VALUES ('Amazon', 'https://www.amazon.jobs', 'E-Commerce & Cloud') RETURNING id"
    );
    const amznId = amznRes.rows[0].id;

    const acmeRes = await client.query(
      "INSERT INTO companies (name, website, industry) VALUES ('Acme AI', 'https://acme.example.com', 'AI Tooling') RETURNING id"
    );
    const acmeId = acmeRes.rows[0].id;

    // 3. Applications + initial status history
    const app1Res = await client.query(
      `INSERT INTO applications (company_id, folder_id, job_title, application_type, current_status, applied_date, expected_response_date, notes)
       VALUES ($1, $2, 'Software Engineer Intern', 'internship', 'interview', '2026-12-01', '2026-12-20', 'Referred by alumni')
       RETURNING id`,
      [msId, mncsId]
    );
    const app1Id = app1Res.rows[0].id;

    await client.query(
      `INSERT INTO status_history (application_id, old_status, new_status, note)
       VALUES
         ($1, NULL, 'applied', 'Submitted online application'),
         ($1, 'applied', 'interview', 'Recruiter scheduled technical round')`,
      [app1Id]
    );

    const app2Res = await client.query(
      `INSERT INTO applications (company_id, folder_id, job_title, application_type, current_status, applied_date, expected_response_date)
       VALUES ($1, $2, 'SDE Intern', 'internship', 'assessment', '2026-12-05', '2026-12-18')
       RETURNING id`,
      [amznId, mncsId]
    );
    const app2Id = app2Res.rows[0].id;

    await client.query(
      `INSERT INTO status_history (application_id, old_status, new_status, note)
       VALUES
         ($1, NULL, 'applied', 'Applied on Amazon Jobs'),
         ($1, 'applied', 'assessment', 'Received OA invite')`,
      [app2Id]
    );

    const app3Res = await client.query(
      `INSERT INTO applications (company_id, folder_id, job_title, application_type, current_status, applied_date, expected_response_date)
       VALUES ($1, $2, 'Frontend Engineer', 'full_time', 'applied', '2026-11-25', '2026-12-10')
       RETURNING id`,
      [acmeId, startupsId]
    );
    const app3Id = app3Res.rows[0].id;

    await client.query(
      `INSERT INTO status_history (application_id, old_status, new_status, note)
       VALUES ($1, NULL, 'applied', 'Applied via company careers page')`,
      [app3Id]
    );

    // 4. Activities + specialized details
    const interviewActRes = await client.query(
      `INSERT INTO activities (application_id, activity_type, title, scheduled_at)
       VALUES ($1, 'technical_interview', 'Technical Interview — Round 1', NOW() + INTERVAL '3 days')
       RETURNING id`,
      [app1Id]
    );
    const interviewActId = interviewActRes.rows[0].id;

    await client.query(
      `INSERT INTO interview_details (activity_id, interviewer_name, round_number, meeting_link)
       VALUES ($1, 'Alex Rivera', 1, 'https://teams.microsoft.com/l/meetup-join/example')`,
      [interviewActId]
    );

    const oaActRes = await client.query(
      `INSERT INTO activities (application_id, activity_type, title, scheduled_at)
       VALUES ($1, 'online_assessment', 'Online Coding Assessment', NOW() + INTERVAL '2 days')
       RETURNING id`,
      [app2Id]
    );
    const oaActId = oaActRes.rows[0].id;

    await client.query(
      `INSERT INTO assessment_details (activity_id, platform, duration_minutes, instructions_link)
       VALUES ($1, 'HackerRank', 90, 'https://www.hackerrank.com/example')`,
      [oaActId]
    );

    // 5. Reminders
    await client.query(
      `INSERT INTO reminders (application_id, activity_id, title, remind_at)
       VALUES
         ($1, $2, 'Prepare system design & DSA notes for Microsoft Round 1', NOW() + INTERVAL '2 days'),
         ($3, NULL, 'Send follow-up email to Acme AI (expected response passed)', NOW() - INTERVAL '1 day')`,
      [app1Id, interviewActId, app3Id]
    );

    await client.query("COMMIT");
    console.log("Seed data inserted successfully.");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
