import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { AbcLanguageSupport } from "./abc_language";
import abcjs from "abcjs";

export interface ScoreEditorProps {
  value?: string;
  initialValue?: string;
  onChange?: (value: string) => void;
  syncUrl?: boolean;
  className?: string;
}

const DEFAULT_SCORE = `X: 1
T: Example Melody
M: 4/4
L: 1/4
K: C
C D E F | G A B c |`;

function readUrlScore(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const encoded = new URLSearchParams(window.location.search).get("s");
  if (!encoded) return undefined;
  try {
    return window.atob(encoded);
  } catch {
    return undefined;
  }
}

function writeUrlScore(value: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("s", window.btoa(value));
  window.history.replaceState(null, "", url);
}

export function ScoreEditor({
  value,
  initialValue,
  onChange,
  syncUrl = false,
  className,
}: ScoreEditorProps) {
  const editorParent = useRef<HTMLDivElement>(null);
  const scoreParent = useRef<HTMLDivElement>(null);
  const editorValue = useRef(value ?? initialValue ?? readUrlScore() ?? DEFAULT_SCORE);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!editorParent.current) return;

    const editor = new EditorView({
      state: EditorState.create({
        doc: editorValue.current,
        extensions: [
          basicSetup,
          AbcLanguageSupport,
          EditorView.lineWrapping,
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return;
            const nextValue = update.state.doc.toString();
            editorValue.current = nextValue;
            onChangeRef.current?.(nextValue);
            if (syncUrl) writeUrlScore(nextValue);
            if (scoreParent.current) {
              scoreParent.current.replaceChildren();
              abcjs.renderAbc(scoreParent.current, nextValue, { responsive: "resize" });
            }
          }),
        ],
        }),
      parent: editorParent.current,
    });

    if (scoreParent.current) {
      abcjs.renderAbc(scoreParent.current, editorValue.current, { responsive: "resize" });
    }

    return () => editor.destroy();
  }, [syncUrl]);

  return (
    <div className={`ava8-score-editor ${className ?? ""}`}>
      <div ref={editorParent} className="ava8-score-editor__input" />
      <div ref={scoreParent} className="ava8-score-editor__score" />
    </div>
  );
}
