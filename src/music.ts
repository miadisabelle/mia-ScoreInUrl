import abcjs from "abcjs";
import { CursorControl } from "./audio-cursor";

const options: abcjs.AbcVisualParams = {
  responsive: "resize",
};

const controlOptions = {
  displayRestart: true,
  displayPlay: true,
  displayProgress: true,
  displayClock: true,
};

export function processScore(target: HTMLElement, content: string): abcjs.TuneObject {
  return abcjs.renderAbc(target, content, options)[0];
}

export function loadAudioController(audioElement: string, visualElement: string) {
  if (abcjs.synth.supportsAudio()) {
    const synthControl = new abcjs.synth.SynthController();
    synthControl.load(
      audioElement,
      new CursorControl(visualElement),
      controlOptions
    );
    synthControl.disable(true);
    return synthControl;
  } else {
    return null;
  }
}

export function setAudio(synthControl: abcjs.SynthObjectController, visualObj: abcjs.TuneObject) {
  synthControl
    .setTune(visualObj, true)
    .then(() =>
      document.querySelector(".abcjs-inline-audio")?.classList.remove("disabled")
    );
}
