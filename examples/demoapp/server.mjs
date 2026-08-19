// Minimal Node server for the demo app: serves the built static app and
// exposes two tiny JSON endpoints so the ScoreEditor's "Save" action
// persists to a real file (tune.abc) on disk, proving the package works
// in a real save/load round trip, not just in-memory React state.
import express from "express";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TUNE_FILE = join(__dirname, "tune.abc");
const DEFAULT_TUNE = `X:1
T:Demo Tune
M:4/4
L:1/4
K:C
C D E F | G A B c |]
`;

const app = express();
app.use(express.json());

app.get("/api/tune", async (_req, res) => {
  try {
    const abc = await readFile(TUNE_FILE, "utf8");
    res.type("text/plain").send(abc);
  } catch {
    res.type("text/plain").send(DEFAULT_TUNE);
  }
});

app.post("/api/tune", async (req, res) => {
  const abc = typeof req.body?.abc === "string" ? req.body.abc : "";
  await writeFile(TUNE_FILE, abc, "utf8");
  res.json({ ok: true, bytes: abc.length });
});

app.use(express.static(join(__dirname, "dist")));

const port = process.env.PORT ? Number(process.env.PORT) : 4174;
app.listen(port, () => {
  console.log(`Demo app listening on http://localhost:${port}`);
  console.log(`Tune file: ${TUNE_FILE}`);
});
