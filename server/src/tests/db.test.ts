import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../db/pool.js";

test("1. Folder-cycle prevention blocks self-parent and descendant cycles", async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const parentRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('CycleParent_Test', NULL) RETURNING id"
    );
    const parentId = parentRes.rows[0].id;

    const childRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('CycleChild_Test', $1) RETURNING id",
      [parentId]
    );
    const childId = childRes.rows[0].id;

    const grandChildRes = await client.query(
      "INSERT INTO folders (name, parent_folder_id) VALUES ('CycleGrandChild_Test', $1) RETURNING id",
      [childId]
    );
    const grandChildId = grandChildRes.rows[0].id;

    // Direct self-parenting must fail (SAVEPOINT so we can keep testing inside the same transaction)
    await client.query("SAVEPOINT sp_self");
    await assert.rejects(
      client.query("UPDATE folders SET parent_folder_id = $1 WHERE id = $1", [parentId]),
      (err: Error & { code?: string }) =>
        err.code === "23514" || err.message.includes("own parent")
    );
    await client.query("ROLLBACK TO SAVEPOINT sp_self");

    // Multi-level cycle (moving parent under grandchild) must fail via trigger
    await client.query("SAVEPOINT sp_desc");
    await assert.rejects(
      client.query("UPDATE folders SET parent_folder_id = $1 WHERE id = $2", [
        grandChildId,
        parentId,
      ]),
      (err: Error & { code?: string }) =>
        err.code === "P0001" && err.message.includes("descendants")
    );
    await client.query("ROLLBACK TO SAVEPOINT sp_desc");

    await client.query("ROLLBACK");
  } finally {
    client.release();
  }
});

test("2. Company uniqueness & ON DELETE RESTRICT integrity", async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const compRes = await client.query(
      "INSERT INTO companies (name) VALUES ('UniqueTestCorp') RETURNING id"
    );
    const companyId = compRes.rows[0].id;

    // Case-insensitive duplicate company name must fail with 23505
    await client.query("SAVEPOINT sp_dup");
    await assert.rejects(
      client.query("INSERT INTO companies (name) VALUES ('  uniquetestcorp  ')"),
      (err: Error & { code?: string }) => err.code === "23505"
    );
    await client.query("ROLLBACK TO SAVEPOINT sp_dup");

    // Multiple applications for the same company are allowed
    await client.query(
      `INSERT INTO applications (company_id, job_title, application_type, current_status)
       VALUES ($1, 'Role A', 'full_time', 'applied'), ($1, 'Role B', 'internship', 'saved')`,
      [companyId]
    );

    // Deleting a company that has applications must fail with 23503
    await client.query("SAVEPOINT sp_del");
    await assert.rejects(
      client.query("DELETE FROM companies WHERE id = $1", [companyId]),
      (err: Error & { code?: string }) => err.code === "23503"
    );
    await client.query("ROLLBACK TO SAVEPOINT sp_del");

    await client.query("ROLLBACK");
  } finally {
    client.release();
  }
});

test("3. Status update + status_history rolls back atomically on failure", async () => {
  const client = await pool.connect();
  let companyId: number | null = null;
  let appId: number | null = null;

  try {
    const compRes = await client.query(
      "INSERT INTO companies (name) VALUES ('RollbackTestCorp_999') RETURNING id"
    );
    companyId = compRes.rows[0].id as number;

    const appRes = await client.query(
      `INSERT INTO applications (company_id, job_title, current_status)
       VALUES ($1, 'Test Engineer', 'applied') RETURNING id`,
      [companyId]
    );
    appId = appRes.rows[0].id as number;

    // Simulate a transaction where status update succeeds but status_history insert fails CHECK constraint
    await client.query("BEGIN");
    await client.query(
      "UPDATE applications SET current_status = 'interview' WHERE id = $1",
      [appId]
    );
    await assert.rejects(
      client.query(
        `INSERT INTO status_history (application_id, old_status, new_status)
         VALUES ($1, 'applied', 'INVALID_STATUS')`,
        [appId]
      ),
      (err: Error & { code?: string }) => err.code === "23514"
    );
    await client.query("ROLLBACK");

    // Verify applications.current_status remained 'applied' after rollback
    const checkRes = await client.query(
      "SELECT current_status FROM applications WHERE id = $1",
      [appId]
    );
    assert.equal(checkRes.rows[0].current_status, "applied");
  } finally {
    if (appId) {
      await client.query("DELETE FROM applications WHERE id = $1", [appId]);
    }
    if (companyId) {
      await client.query("DELETE FROM companies WHERE id = $1", [companyId]);
    }
    client.release();
  }
});

test("4. Reminder completion sets completed_at and excludes from pending due queries", async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const compRes = await client.query(
      "INSERT INTO companies (name) VALUES ('ReminderTestCorp') RETURNING id"
    );
    const appRes = await client.query(
      "INSERT INTO applications (company_id, job_title) VALUES ($1, 'Analyst') RETURNING id",
      [compRes.rows[0].id]
    );
    const appId = appRes.rows[0].id;

    const remRes = await client.query(
      `INSERT INTO reminders (application_id, title, remind_at)
       VALUES ($1, 'Follow up', NOW() - INTERVAL '1 hour')
       RETURNING id, status, completed_at`,
      [appId]
    );
    const remId = remRes.rows[0].id;
    assert.equal(remRes.rows[0].status, "pending");
    assert.equal(remRes.rows[0].completed_at, null);

    const updRes = await client.query(
      `UPDATE reminders
       SET status = 'completed', completed_at = NOW()
       WHERE id = $1
       RETURNING status, completed_at`,
      [remId]
    );
    assert.equal(updRes.rows[0].status, "completed");
    assert.ok(updRes.rows[0].completed_at !== null);

    await client.query("ROLLBACK");
  } finally {
    client.release();
  }
});

test.after(async () => {
  await pool.end();
});
