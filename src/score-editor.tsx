import { useEffect, useId, useRef, useState } from "react";
import { basicSetup } from "codemirror";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { AbcLanguageSupport } from "./abc_language";
import abcjs from "abcjs";
import { CursorControl } from "./audio-cursor";

export interface ScoreEditorProps {
  value?: string;
  initialValue?: string;
  onChange?: (value: string) => void;
  syncUrl?: boolean;
  className?: string;
  /** Visual theme for the built-in stylesheet. Defaults to "light". */
  theme?: "light" | "dark";
  /** Show abcjs's built-in play/pause/tempo transport controls under the score. */
  showAudioControls?: boolean;
  /**
   * Let the user click a note in the rendered score and drag it up/down to
   * change its pitch, rewriting the underlying ABC text automatically.
   * Defaults to true. Chords (multi-pitch notes) are not yet supported and
   * are ignored by the drag handler.
   */
  dragToEditPitch?: boolean;
  /** Called when abcjs fails to parse/render the current notation. */
  onRenderError?: (message: string) => void;
  /** Extra options merged into every abcjs.renderAbc() call (scale, staffwidth, etc). */
  renderOptions?: Partial<abcjs.AbcVisualParams>;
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

// abcjs represents pitch as a diatonic step integer where 0 is middle C,
// each unit is one staff line/space (7 per octave), positive is up. This is
// also the unit abcjs uses for ClickListenerDrag.step when a note is
// dragged, so `newPitch = abcElem.pitches[0].pitch + drag.step` gives the
// dragged-to pitch directly, with no transposition math needed.
const NOTE_LETTERS = ["C", "D", "E", "F", "G", "A", "B"];

/** Converts an abcjs diatonic pitch integer into a bare ABC note letter + octave marks (no accidental). */
function pitchToNoteText(pitch: number): string {
  const letter = NOTE_LETTERS[((pitch % 7) + 7) % 7];
  const octaveGroup = Math.floor(pitch / 7);
  if (octaveGroup === 0) return letter;
  if (octaveGroup > 0) return letter.toLowerCase() + "'".repeat(octaveGroup - 1);
  return letter + ",".repeat(-octaveGroup);
}

// Matches the leading [accidental]letter[octave marks] portion of a note
// token, e.g. "^c'2" -> "^c'". Everything after (duration, ties, etc.) is
// left untouched.
const NOTE_TOKEN_RE = /^([_^=]{1,2})?([A-Ga-g])([,']*)/;

export function ScoreEditor({
  value,
  initialValue,
  onChange,
  syncUrl = false,
  className,
  theme = "light",
  showAudioControls = false,
  dragToEditPitch = true,
  onRenderError,
  renderOptions,
}: ScoreEditorProps) {
  const editorParent = useRef<HTMLDivElement>(null);
  const scoreParent = useRef<HTMLDivElement>(null);
  const audioParent = useRef<HTMLDivElement>(null);
  const editorViewRef = useRef<EditorView | null>(null);
  const synthControlRef = useRef<abcjs.SynthObjectController | null>(null);
  const audioHostId = useId().replace(/:/g, "");
  const scoreHostSelector = `#${audioHostId}-score`;
  // Tracks the last value this component itself emitted via onChange, so that
  // external updates to the `value` prop (e.g. loading a saved melody) can be
  // told apart from the component's own edits and pushed into the CodeMirror
  // document without clobbering the user's cursor while they type.
  const lastEmittedValue = useRef<string | undefined>(undefined);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onRenderErrorRef = useRef(onRenderError);
  onRenderErrorRef.current = onRenderError;
  const renderOptionsRef = useRef(renderOptions);
  renderOptionsRef.current = renderOptions;
  const dragToEditPitchRef = useRef(dragToEditPitch);
  dragToEditPitchRef.current = dragToEditPitch;
  const [audioReady, setAudioReady] = useState(false);

  // Handles the end of a click-and-drag gesture on a rendered note: reads
  // the new diatonic pitch abcjs computed from the drag distance, rewrites
  // just that note's letter/octave in the CodeMirror document, and lets the
  // normal update listener (below) propagate the change (onChange, syncUrl,
  // re-render). Chords (multi-pitch notes) are skipped for now.
  function handleNoteDrag(
    abcElem: abcjs.AbcElem,
    _tuneNumber: number,
    _classes: string,
    _analysis: abcjs.ClickListenerAnalysis,
    drag: abcjs.ClickListenerDrag,
  ) {
    if (!dragToEditPitchRef.current) return;
    if (!drag || drag.step === 0) return;
    if (abcElem.el_type !== "note" || abcElem.rest) return;
    if (!abcElem.pitches || abcElem.pitches.length !== 1) return;

    const editor = editorViewRef.current;
    if (!editor) return;

    const currentPitch = abcElem.pitches[0].pitch as number;
    // drag.step is (mouseY - startY) / STEP; since SVG y grows downward,
    // dragging the note up (mouse y decreases) yields a negative step, but
    // pitch should increase, so we subtract rather than add.
    const newPitch = currentPitch - drag.step;

    const from = abcElem.startChar;
    const to = abcElem.endChar;
    const original = editor.state.doc.sliceString(from, to);
    const match = original.match(NOTE_TOKEN_RE);
    if (!match) return;

    const replacement = pitchToNoteText(newPitch) + original.slice(match[0].length);
    editor.dispatch({ changes: { from, to, insert: replacement } });
  }

  function renderScore(content: string): abcjs.TuneObject | undefined {
    if (!scoreParent.current) return undefined;
    try {
      scoreParent.current.replaceChildren();
      const tune = abcjs.renderAbc(scoreParent.current, content, {
        // "responsive: resize" stretches/squeezes the SVG to fit its
        // container, which breaks the 1:1 pixel-to-viewBox mapping abcjs's
        // own note-dragging math assumes (spacing.STEP is a fixed ~3.875
        // viewBox-unit constant) — in a squeezed container that can shrink
        // to a couple of real pixels per semitone step, making dragging feel
        // broken. Render at native fixed size (scrollable via CSS overflow)
        // instead whenever dragging is enabled, so a step always corresponds
        // to a comfortable, consistent number of real screen pixels.
        ...(dragToEditPitchRef.current ? {} : { responsive: "resize" }),
        ...(dragToEditPitchRef.current
          ? { dragging: true, clickListener: handleNoteDrag }
          : {}),
        ...renderOptionsRef.current,
      })[0];
      if (synthControlRef.current && tune) {
        synthControlRef.current.setTune(tune, false).catch(() => {
          // Playback priming can fail silently (e.g. no audio context yet);
          // the transport controls stay disabled until the user interacts.
        });
      }
      return tune;
    } catch (err) {
      onRenderErrorRef.current?.(err instanceof Error ? err.message : "Error rendering ABC notation");
      return undefined;
    }
  }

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
            renderScore(nextValue);
          }),
        ],
      }),
      parent: editorParent.current,
    });
    editorViewRef.current = editor;

    if (showAudioControls && audioParent.current && abcjs.synth.supportsAudio()) {
      const synthControl = new abcjs.synth.SynthController();
      synthControl.load(`#${audioHostId}-audio`, new CursorControl(scoreHostSelector), {
        displayRestart: true,
        displayPlay: true,
        displayProgress: true,
        displayClock: true,
      } as abcjs.SynthVisualOptions);
      synthControlRef.current = synthControl;
      setAudioReady(true);
    }

    renderScore(doc);

    return () => {
      editor.destroy();
      editorViewRef.current = null;
      synthControlRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncUrl, showAudioControls]);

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
    renderScore(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div
      className={`ava8-score-editor ${className ?? ""}`}
      data-ava8-theme={theme}
    >
      <div ref={editorParent} className="ava8-score-editor__input" />
      <div className="ava8-score-editor__preview">
        <div id={`${audioHostId}-score`} ref={scoreParent} className="ava8-score-editor__score" />
        {showAudioControls && (
          <div
            id={`${audioHostId}-audio`}
            ref={audioParent}
            className="ava8-score-editor__audio"
            data-ready={audioReady}
          />
        )}
      </div>
    </div>
  );
}
