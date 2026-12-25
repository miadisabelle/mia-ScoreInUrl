import { useEffect, useState } from "react";
import { ScoreEditor } from "@miadi/orpheus-score-editor";
import "@miadi/orpheus-score-editor/styles.css";

const initialTune = `X:1
T:Demo Tune
M:4/4
L:1/4
K:C
C D E F | G A B c |]`;

export default function App() {
  const [abc, setAbc] = useState(initialTune);
  const [status, setStatus] = useState<string>("");

  useEffect(() => {
    fetch("/api/tune")
      .then((r) => r.text())
      .then((text) => text && setAbc(text))
      .catch(() => {
        /* server not reachable (e.g. `vite dev` without the API) — keep default */
      });
  }, []);

  async function handleSave() {
    setStatus("Saving…");
    try {
      const res = await fetch("/api/tune", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ abc }),
      });
      const data = await res.json();
      setStatus(`Saved ${data.bytes} bytes to tune.abc`);
    } catch {
      setStatus("Save failed (is the server running? `npm start`)");
    }
  }

  return (
    <main style={{ padding: 24, fontFamily: "sans-serif" }}>
      <h1>@miadi/orpheus-score-editor demo</h1>
      <p>
        Minimal standalone app proving the published package works outside
        of any host project, in both dev and production builds.
      </p>
      <button onClick={handleSave} style={{ marginBottom: 12 }}>
        Save to tune.abc
      </button>
      {status && <span style={{ marginLeft: 12 }}>{status}</span>}
      <ScoreEditor
        value={abc}
        onChange={setAbc}
        theme="light"
        showAudioControls
      />
    </main>
  );
}

