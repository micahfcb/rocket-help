import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { createAudio } from "./audio/index.ts";
import { sceneCode, warmUp } from "./game/code.ts";
import { askToKeepStorage } from "./shell.js";
import "./styles.css";
import { LOADING_PICTURES, preload, watchBackgrounds, watchPictures } from "./ui/img.ts";

askToKeepStorage();
watchPictures();
// The scene is the biggest part of the code. The title is there before it.
warmUp();
createRoot(document.getElementById("root")!).render(<App makeScene={async (canvas, options) => (await sceneCode()).createScene(canvas, options)} makeAudio={createAudio} />);
addEventListener("load", () => setTimeout(() => { preload(LOADING_PICTURES); watchBackgrounds(); }, 800));
