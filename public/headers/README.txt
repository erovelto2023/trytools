Header pictures for tool pages
==============================

Every tool page shows a wide picture behind its header text. The left side
fades into the page colour so the text stays easy to read, in light and dark
mode. The picture shows most on the right side on a computer, and softly
behind the text on a phone.

The page uses the path /headers/<slug>.svg for each tool (the slug is the last
part of the page address, e.g. "word-counter" in /tools/word-counter).
There is nothing to add in code.

To add or replace a picture
---------------------------
1. Save an SVG as public/headers/<tool-slug>.svg.
2. Make it 21:9 wide (1568 x 672), with a calm, dark left third and the main
   art in the centre-right.
3. Keep it light. Most pictures are about 3–6 KB; the largest is about 21 KB.
   The picture loads on every page view.

Always use .svg and the exact tool slug, or the page will not find the file.

What is there now
-----------------
All 198 tools have a picture: 19 game scenes and 179 illustrated scenes for
the other tools, drawn in the tool's category colours. Examples: a paper with
word chips (Word Counter), a code window (JSON Formatter), a colour wheel
(Color Converter), a padlock (Password Generator), a QR block (QR Code), a
letter grid (Word Search Maker), a maze, playing cards, a bingo card and a
treasure map.
