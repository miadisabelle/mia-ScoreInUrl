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
  const editorViewRef = useRef<EditorView | null>(null);
  // Tracks the last value this component itself emitted via onChange, so that
  // external updates to the `value` prop (e.g. loading a saved melody) can be
  // told apart from the component's own edits and pushed into the CodeMirror
  // document without clobbering the user's cursor while they type.
  const lastEmittedValue = useRef<string | undefined>(undefined);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!editorParent.current) return;

    const doc = value ?? initialValue ?? readUrlScore() ?? DEFAULT_SCORE;
    lastEmittedValue.current = doc;

    const editor = new EditorView({
      state: EditorState.create({
        doc,
        extensions: [
          basicSetup,
          AbcLanguageSupport,
          EditorView.lineWrapping,
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return;
            const nextValue = update.state.doc.toString();
            lastEmittedValue.current = nextValue;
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
    editorViewRef.current = editor;

    if (scoreParent.current) {
      abcjs.renderAbc(scoreParent.current, doc, { responsive: "resize" });
    }

    return () => {
      editor.destroy();
      editorViewRef.current = null;
    };
  }, [syncUrl]);

  // Sync externally-driven `value` changes (controlled usage) into the
  // CodeMirror document, without disturbing edits that originated from
  // this component's own onChange.
  useEffect(() => {
    const editor = editorViewRef.current;
    if (!editor || value === undefined) return;
    if (value === lastEmittedValue.current) return;

    const currentDoc = editor.state.doc.toString();
    if (value === currentDoc) return;

    editor.dispatch({
      changes: { from: 0, to: currentDoc.length, insert: value },
    });
    lastEmittedValue.current = value;

    if (scoreParent.current) {
      scoreParent.current.replaceChildren();
      abcjs.renderAbc(scoreParent.current, value, { responsive: "resize" });
    }
  }, [value]);

  return (
    <div className={`ava8-score-editor ${className ?? ""}`}>
      <div ref={editorParent} className="ava8-score-editor__input" />
      <div ref={scoreParent} className="ava8-score-editor__score" />
    </div>
  );
}
