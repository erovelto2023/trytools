# Quest Forge — Point & Click Adventure Studio

A modern, browser-based studio for building point-and-click adventure games, inspired by
[Adventure Game Studio](https://adventuregamestudio.github.io/ags-manual/v3/index.html) and the AGS 3.6.2 editor.

The studio ships with three playable adventures: **The Clocktower Key**, a six-scene clockwork mystery; **Sisterhood of the Rising Phoenix**, a five-chapter story about a young witch finding her place in the Craft; and **The Witch's Path**, a nine-scene academy opening with spellcasting, potion-making, a talking familiar and the Courtyard, Observatory and Moonwell. All are available from **New from template** and demonstrate the studio's title screen, saves, NPC schedules and animations, inventory, portraits, branching choices, transitions, depth scaling, typed variables, journals, quests and activities.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5199. Production build: `npm run build` (the game runtime is copied from
`public/runtime/` and the exported HTML uses it, so keep that file).

## The demo adventure

Mira has one night to bring the town clock back to life. The six scenes are:

1. **Clocktower Square** — find a way into the tower and search the bench.
2. **Clocktower Hall** — open the cabinet and discover the workshop and archive passages.
3. **Clock Workshop** — meet Ada, sort through the scrap bin and climb to the belfry.
4. **Archive Library** — talk Elowen through a branching choice to earn the fine oil.
5. **The Belfry** — open the chest, fit the repaired cog and release the roof hatch.
6. **The Rooftop** — a 960×540 scrolling scene with the tower seal and two possible endings.

The intended route is: crowbar → cabinet → brass key and note; bent cog + oil can → oiled cog; brass key → belfry chest → tower seal; oiled cog → clock mechanism; tower seal → rooftop bell. Talk to every character for optional context and score.

The demo also starts with journal objectives and tracks `clock_gears` and `bell_rings` variables. Press `J` in play mode to read the journal, or `Q` for the quest log. The optional **Bench Trial** activity in the workshop demonstrates a reusable ordered-sequence puzzle, and **Wake the clocktower** is a three-stage quest that advances from finding the cog to fitting it and finally using the tower seal. The quest's stage changes also update the journal.

## Sisterhood of the Rising Phoenix

A complete five-level game for witches, Wiccans and anyone drawn to the Craft. Rowan Vale arrives at the Lantern House to learn from elder witch Maren Ash, tend a moonlit garden with Briar, recover a page from Ione's ash archive, and face the Keeper in the crystal grotto. The story treats the Craft as a practice of listening, consent, memory and mutual care rather than spectacle.

The five chapters are:

1. **The Lantern House** — meet Maren, take the moonstone and find the garden shears.
2. **The Moonlit Garden** — gather rosemary, lavender and mugwort, combine them in the inventory into a moon blend, then brew moon tea in the cauldron.
3. **The Ash Archive** — trade the tea to Ione for the ashen page from the Book of Becoming.
4. **The Crystal Grotto** — restore the crystals to the moon's order: new, waxing, full, waning.
5. **The Phoenix Circle** — enter the Veil, restore the four realms and face the Shadow Guardian.

The garden chapter uses real inventory combinations: rosemary + lavender makes a herb bundle, the bundle + mugwort makes a moon blend, and using that blend on the cauldron brews the moon tea. Clicking the cauldron without the finished blend only gives a hint.

The climax is **The Veil**, a playable tarot adventure. Every card has an ability, an energy cost and a reversed power. Wands strike, Cups mend, Swords grant insight and Pentacles raise Ward; matching the encounter's suit doubles the card's power, and Major Arcana are wild. The Seeker has health, energy and a shared Shadow track, and the four realms end with the Shadow Guardian. The activity is authored entirely in the studio: card abilities, deck composition, starting hand, health, energy, reversed chance and each encounter's realm, suit, difficulty, damage, Shadow and reward. The older scoring-set mode remains available for other card activities.

Ione's desk also holds **The Hollow Manor**, an optional tarot deduction case and the first second game mode built on the same card activity system. The manor hides one suspect, room, object and motive. Choose one card in each category and accuse; every accusation reports how many choices are correct, never which. The High Priestess reveals a true card, the Hermit rules out a false one, and the Wheel of Fortune grants another accusation. Each ability can be spent once, and the case closes after eight accusations.

## The Witch's Path

The first three playable chapters of a larger point-and-click fantasy. A young witch accepts an invitation to a half-forgotten academy, meets the librarian Thistle, and begins restoring the place one small mystery at a time.

The nine scenes are:

1. **The Grand Library** — find the translation page, learn Spark of Sight and restore the five-symbol index.
2. **The Academy Entrance** — read the plaque, reveal the statue marks and light the gate with Knowledge before Wisdom.
3. **The Alchemy Laboratory** — help Professor Rowan recover her recipe and brew the Elixir of Clarity.
4. **The Spellcraft Classroom** — learn the three parts of a spell and arrange the elemental runes.
5. **The Familiar's Garden** — identify the right mushroom and brew a restoration potion for Nyx.
6. **The Greenhouse** — help Pip clear the branches, water the moonflower and wake the sleeping sunflower.
7. **The Academy Courtyard** — read the ancient map, examine the four pedestals and set the sundial to reveal the sunken stair.
8. **The Observatory** — reveal Elowen's star chart with the Elixir of Clarity, align the celestial clock and look through the great telescope.
9. **The Moonwell** — reveal the lunar rhyme, set the four lunar lilies to the correct moon phases and wake the water beneath the academy.

Spells are inventory items with a **spell** flag and a discipline (**Alchemy**, **Elemental Magic**, **Enchantment**, **Divination** or **Spiritcraft**). Select one in the inventory and use it on a hotspot or character just like any other item; the cursor reads **Cast**. The first three chapters include Spark of Sight, Whisperwind, Identify Ingredient, Speak with Nature and Star Sight. The alchemy puzzle uses inventory combinations (lavender + moonflower, mushroom + vial), and the library, gate, rune-table, sundial, celestial-clock and lunar-lily puzzles are authored sequence activities. The courtyard introduces **Restore the Four Pedestals**, a long-running quest whose four elemental stone objectives continue into Chapter Four. The game ends after all three chapters are complete and the player returns to Thistle.

## What you can build

| AGS concept | In Quest Forge |
| --- | --- |
| Room + background | Rooms with image backgrounds, start markers and a walkable floor |
| Walkable areas | Polygon tool; the runtime builds a navigation grid and A* paths |
| Walk-behind masks | Background cut-outs with a baseline; characters above the baseline walk behind foreground scenery |
| Hotspots | Polygon areas with cursor-specific responses |
| Interactions / events | Look, Interact, Talk and Use-item responses built from visual actions |
| Characters | Player and NPCs with per-direction individual images, walk animations, optional legacy sprite sheets, placement and facing |
| Dialogs | Per-character reply topics with conditions, once-only flags and actions |
| Inventory items | Individual icons, look text, starting inventory, optional spell/discipline metadata and use-on-target responses |
| Scripting | Declarative actions: say, give/take item, set flag, set/add variable, if flag/variable/item, journal update, room change, score, wait, sounds, music, movement, animation, transitions, choice prompts and endings |
| Variables | Global typed values (`boolean`, `number`, `text`) for puzzle state, counters and branching; compare them in conditions and dialogue |
| Activities | Reusable interactive surfaces with text, number, choice, sequence and grid widgets, plus equals/sequence/grid checks and retry rules |
| Card games | A `cards` activity with three modes: scoring sets, adventure encounters, or mystery deduction with hidden-solution categories, one-use abilities and an accusation limit |
| Quests | Ordered stages with objectives, authored hints, journal links, entry/completion actions and reward actions; available in the player quest log with `Q` |
| Journal | Authored objectives and notes revealed or completed by actions, available to the player with `J` |
| Dialogue history | Every spoken line is recorded automatically and can be reviewed with `L` |
| Title and saves | Configurable title screen, three save slots, Continue and autosaving player preferences |
| Audio | Project audio library for music, ambience, sound effects, voice and footsteps |
| Presentation | Scrolling rooms, depth scaling, portraits, named animations, custom cursors, fades, wipes and screen shake |
| Accessibility | Adjustable text speed, auto-advance, reduced motion and touch/pointer controls |

## Controls (editor)

- `V` select · `W` walkable · `H` hotspot · `B` walk-behind · `S` start marker
- Click points to draw a polygon; `Enter` or click the first point closes it; `Esc` cancels
- `Delete` removes the selected hotspot
- `Ctrl+Z` / `Ctrl+Shift+Z` undo/redo · `Ctrl+S` save · `Ctrl+Enter` play

## Walk-behind masks

Draw a **Walk-behind** polygon over background scenery that should cover a character — a pillar, counter, tree or
bench. Each mask has a **baseline** in the room inspector. Characters whose feet are above the line are drawn behind
the cut-out; characters below it draw in front. That is the same baseline rule AGS uses.

Masks and hotspot outlines are editor guides only. Running games show a soft hover wash and the verb label, never
dashed polygons; the exported HTML behaves the same way.

## Character sprites

Each character can use individual images instead of a sprite sheet:

- **Forward**, **Left**, **Right** and **Back** each have an idle image and any number of walk frames.
- Walk frames animate while the character moves, at the per-character **walk animation speed**.
- Missing directions fall back to another direction, then to the procedural figure.
- Individual images take priority; a legacy sprite sheet is still available under **Advanced**.

Images are scaled to the character's **Height**, preserve their aspect ratio and support transparency. Click a walk frame
in the inspector to reuse it as the idle image. Item icons are individual images too and are fitted without stretching.

## Controls (game)

- Click the floor to walk
- Pick a cursor with the buttons or `1`–`4` (walk, look, interact, talk)
- Right-click cycles cursor modes
- Click an inventory item to select it, then click a target to use it, or click a second inventory item to combine them
- `Tab` / `I` toggles the inventory · `J` opens the journal · `Q` opens the quest log · `L` opens dialogue history
- **Need a hint?** in the game dock shows the current incomplete objective's authored hint
- `Esc` opens the pause menu or closes dialogue/help/overlays
- `F5` saves to slot 1 · `F9` loads slot 1 · `M` mutes audio
- The pause menu has save/load slots, restart, title screen, fullscreen, sound, reduced motion and a debug overlay
- On the title screen choose New Game, Continue or Load Game

## Actions

Everything an event does is a stack of ordered actions:

- **Say** — narrator, player or a character speaks (click to skip)
- **Give / take item**, **set flag**, **set variable**, **add to variable**, **add score**, **wait**
- **If flag / if variable / if item** — branches with their own nested action lists
- **Journal entry** — reveal or complete an authored journal objective
- **Open activity** — show a reusable activity and branch into separate success, failure and cancel action lists
- **Set quest state / advance quest / complete objective** — drive a quest's stages and objectives; completing all required objectives advances the stage
- **Go to room** — optional entry coordinates
- **Play sound / music** — from the project audio library
- **Move character / face direction / animate** — NPC blocking and named animations
- **Fade, wipe or shake** — presentation effects
- **Choice** — a prompt with nested action lists per option
- **End game** — ending screen with a final score

## Saving and sharing

- Autosaves to IndexedDB in the browser (falls back to localStorage)
- **Export → Project file** writes a `.questforge.json` backup that can be imported later
- **Export → Playable game** bundles the project and the runtime into one self-contained `.html` file that
  runs anywhere, including from disk

## Project layout

```
public/runtime/questforge-runtime.js   standalone canvas game engine (also used by Play)
src/types.ts                            project data model
src/demo.ts                             six-scene demo project and puzzle chain
src/demoArt.ts, demoScenes.ts           procedural room backgrounds
src/demoAssets.ts                       portraits, directional sprites and cursors
src/demoAudio.ts                        procedural music, ambience and effects
src/demoIcons.ts, demoIconsExtra.ts     inventory artwork
src/sisterhood.ts                       five-chapter Sisterhood game, quest and tarot trial
src/sisterhoodArt.ts                    high-resolution Sisterhood backgrounds and item icons
src/sisterhoodCardArt.ts                illustrated faces for all 38 tarot cards
src/witchsPath.ts                       The Witch's Path three-chapter, nine-scene academy opening
src/witchsPathArt.ts                    high-resolution academy rooms and item icons
src/store.tsx                           state, undo/redo, autosave
src/components/RoomEditor.tsx           SVG room mask editor
src/components/ActionEditor.tsx         visual event action builder
src/components/StateEditors.tsx         project variables and journal editors
src/components/ActivityQuestEditors.tsx reusable activities and quest-stage editors
src/components/Inspector.tsx            property + interaction + dialogue editors
src/components/PlayView.tsx             in-editor play mode
src/exporter.ts                         standalone HTML export
```

## Notes and limits

- The runtime is 2D canvas based and uses the project resolution as its coordinate space; rooms can be larger than the resolution and scroll with the camera.
- Dialogue topics show up to seven replies at a time; the oldest are hidden if more are added.
- Responses are declarative actions rather than a general-purpose scripting language.
- Variables are global to the project; journal entries are authored in **Game settings** and revealed or completed by actions.
- Activities and quests are authored in **Game settings**. Activity checks can require every check or any one check, and activities can allow retries or close after a fixed number of attempts. Quests are declarative state machines: stages have optional journal links, required or optional objectives, and action lists that run on entry or completion.
- Each quest objective can include an optional **hint**. The in-game **Need a hint?** button shows the hint for the first incomplete objective in the active stage, falling back to the objective text and then the stage description.
- A card activity is authored with **kind: Card game**. Define cards by label, suit, value and optional color, then set a count for each card in the deck and the optional opening hand. Add scoring sets whose card labels match exactly, then set a hand size, target score, turn limit and whether to shuffle. A played set is removed, scored, and replaced from the deck. With shuffle off, a top-to-bottom deck-order panel lets you move or remove individual copies; opening-hand copies are removed from that order first. Reaching the target wins the activity; running out of turns closes it as a failure.
- Set a card game's type to **Adventure encounters** to give it health, energy, Shadow, reversed-card chance and an ordered encounter list. Each card has an ability, power, energy cost, reversed power and optional text; each encounter has a realm, preferred suit, Resolve, Strike, Shadow and reward. Major Arcana are wild, and matching the encounter's suit doubles power. Set the type to **Mystery deduction** to author at least two categories of possible cards, an accusation limit and one-use abilities that reveal a true card, eliminate a false card or grant an extra accusation. The runtime picks one hidden card per category and never reveals the solution until the final accusation succeeds.
- Activity and quest conditions are available on dialogue replies: active quest, completed quest, current stage, completed objective and solved activity.
- Sprite sheets remain supported under a character's **Advanced** section; individual direction images are preferred.
- Browser autoplay rules can delay music until the first click; player saves and preferences live in this browser's localStorage. Save slots include variables, journal state and dialogue history.
