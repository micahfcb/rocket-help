/** The game without art, for judging the play alone. Only for development: plain.html is not built. */
import { createRoot } from "react-dom/client";
import type { AudioApi } from "../../contract.ts";
import { App } from "../../App.tsx";
import "../../styles.css";
import { createPlainScene } from "./scene.ts";

const quiet = (): AudioApi => ({ unlock() {}, prepare: async () => {}, update() {}, event() {}, ui() {}, setMusic() {}, setEffects() {} });
createRoot(document.getElementById("root")!).render(<App makeScene={createPlainScene} makeAudio={quiet} />);
