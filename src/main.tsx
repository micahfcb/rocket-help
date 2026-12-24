import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { get } from "./asset.ts";
import { createAudio } from "./audio/index.ts";
import { askToKeepStorage } from "./shell.js";
import "./styles.css";

askToKeepStorage();
// The scene is the biggest part of the code. The title is there before it.
const scene = import("./scene/index.ts").catch(async (e) => {
  // A browser may remember a failed piece of code. When the server answers again, one fresh start gets it.
  if (sessionStorage.getItem("fresh")) throw e;
  sessionStorage.setItem("fresh", "1"); await get(location.href); location.reload();
  return new Promise<never>(() => {});
});
createRoot(document.getElementById("root")!).render(<App makeScene={async (canvas, options) => (await scene).createScene(canvas, options)} makeAudio={createAudio} />);
