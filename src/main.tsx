import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { createAudio } from "./audio/index.ts";
import { askToKeepStorage } from "./shell.js";
import "./styles.css";

askToKeepStorage();
// The scene is the biggest part of the code. The title is there before it.
const scene = import("./scene/index.ts");
createRoot(document.getElementById("root")!).render(<App makeScene={async (canvas, options) => (await scene).createScene(canvas, options)} makeAudio={createAudio} />);
