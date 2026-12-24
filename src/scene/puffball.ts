/** The puffball of the autumn climb: it sniffs, breathes in, and sneezes leaves out of the hole in its head. */
import { Quaternion, Vector3, type Object3D } from "three";

const X = new Vector3(1, 0, 0), turn = new Quaternion(), clamp = (x: number) => Math.max(0, Math.min(1, x));
/** Where the leaves come out, in the space of the model. */
export const PUFF_AT = [0, 0.5, 0] as const;
/** `alert` 0 to 1: it breathes in. `puff` 1 at the sneeze, then down to 0. `t`: seconds. Costs a few turns of bones and no memory. */
export function posePuffball(copy: Object3D, { alert, puff, t }: { alert: number; puff: number; t: number }): void {
  const bone = (n: string) => copy.getObjectByName(n), rest = (o: Object3D) => o.userData.rest as { position: Vector3; quaternion: Quaternion };
  const sniff = (1 - alert) * (1 - puff) * Math.max(0, Math.sin(t * 2.1)) * Math.abs(Math.sin(t * 13)), shake = alert * alert * Math.sin(t * 47) * 0.012, wide = 1 + 0.16 * alert - 0.10 * puff, high = 1 + 0.10 * alert - 0.24 * puff;
  copy.children[0]?.scale.set(wide, high + shake, wide);
  const nose = bone("nose"), mouth = bone("mouth"), crown = bone("crown");
  if (nose) { nose.position.copy(rest(nose).position); nose.position.y += 0.05 * alert - 0.05 * puff + 0.012 * sniff; nose.position.z += 0.05 * puff; nose.quaternion.copy(rest(nose).quaternion).multiply(turn.setFromAxisAngle(X, -0.55 * alert + 0.5 * puff - 0.16 * sniff)); nose.scale.setScalar(1 + 0.16 * alert + 0.10 * puff + 0.05 * sniff); }
  if (mouth) mouth.scale.set(0.75 + 0.35 * alert + 0.9 * puff, 0.55 + 0.9 * alert + 1.5 * puff, 1);
  if (crown) { crown.position.copy(rest(crown).position); crown.scale.set(1 - 0.35 * alert + 0.5 * puff, 1 + 0.35 * alert + 0.4 * puff, 1 - 0.35 * alert + 0.5 * puff); }
  // The eyes grow round while it breathes in, and just before the sneeze they squeeze shut.
  const blink = Math.sin(t * 0.9) > 0.985 ? 1 : 0, shut = clamp(Math.max(clamp((alert - 0.82) / 0.16), puff * 1.6, blink)), open = clamp(alert / 0.5) * (1 - shut);
  for (const n of ["lidL", "lidR"]) { const lid = bone(n); if (lid) lid.quaternion.copy(rest(lid).quaternion).multiply(turn.setFromAxisAngle(X, 1.30 * shut - 0.42 * open)); }
}
