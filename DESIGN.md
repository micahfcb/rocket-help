# Rocket Help: design

A landscape 3D browser game for early readers, made for a low-cost 8 inch tablet, and also for phones, larger tablets and keyboards. A small rocket climbs through floating space, finds the fires on and inside little planets, puts them out with water, beats the planet's boss, and brings presents to the children.

**Must be excellent:** spraying water on fire. The jet has weight, the fire fights back, and steam shows that it worked.

## Fixed decisions

- Every level: the player launches, climbs, saves the planet, beats its boss, hands out presents, chooses a power from the children, launches again.
- Every planet hides its fire in another way, and every planet has its own boss with its own weakness. The player finds the weakness out. A wrong try gives a funny hint and is never a wall.
- Water is the largest button. Fire is there from the start. Two more things are found in space, each with its own button. Shooting fire at a planet's fire makes it bigger.
- Everything in space floats: pieces of land, Christmas ornaments, sprinkles, race cars, presents, space monsters.
- After the boss: snow, lights, and presents everywhere. Happy children make the rocket stronger.
- At zero hearts the same level starts again from the launch, without what was collected in it. Powers from earlier planets stay.
- Camera behind the rocket. Landscape. Medium scary, funny and physical, no blood. Original art, sound and music. No ads, real money, chat, links out or data collection.
- A player who only mashes must lose. A player who plans must earn more.
- Pressing everything without looking counts for nothing (`src/sim/wild.ts`). The game always shows it: the card "Slow down! Look!" stands and the buttons sleep. Two calm seconds end it, and it takes no heart in its first 15 seconds. No rule may stay hidden from the player.
- A won planet is saved when the gift page opens. If the page closes before the choice, the next start gives the first gift.

`src/contract.ts` is the interface between rules, picture, sound and screens. `ART.md` is the art direction.
