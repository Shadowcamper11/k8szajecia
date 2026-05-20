const express = require("express");
const { pool, initDb, checkDb } = require("./db");

const app = express();
app.use(express.json());

app.get("/tasks", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, title, status, created_at, updated_at FROM tasks ORDER BY id"
    );
    return res.json(result.rows);
  } catch (error) {
    console.error("Failed to list tasks", error);
    return res.status(500).json({ error: "failed to list tasks" });
  }
});

app.post("/tasks", async (req, res) => {
  const { title, status } = req.body || {};
  if (!title || typeof title !== "string") {
    return res.status(400).json({ error: "title is required" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO tasks (title, status)
       VALUES ($1, $2)
       RETURNING id, title, status, created_at, updated_at`,
      [title.trim(), typeof status === "string" ? status : "pending"]
    );
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Failed to create task", error);
    return res.status(500).json({ error: "failed to create task" });
  }
});

app.patch("/tasks/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "invalid id" });
  }
  if (!status || typeof status !== "string") {
    return res.status(400).json({ error: "status is required" });
  }

  try {
    const result = await pool.query(
      `UPDATE tasks
       SET status = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, title, status, created_at, updated_at`,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "task not found" });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error("Failed to update task", error);
    return res.status(500).json({ error: "failed to update task" });
  }
});

app.delete("/tasks/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "invalid id" });
  }

  try {
    const result = await pool.query("DELETE FROM tasks WHERE id = $1", [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "task not found" });
    }

    return res.status(204).send();
  } catch (error) {
    console.error("Failed to delete task", error);
    return res.status(500).json({ error: "failed to delete task" });
  }
});

app.get("/health", async (req, res) => {
  const ok = await checkDb();
  if (ok) {
    return res.status(200).json({ status: "ok", database: "connected" });
  }

  return res.status(503).json({ status: "degraded", database: "disconnected" });
});

const port = Number(process.env.PORT || 3000);

async function start() {
  await initDb();
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
