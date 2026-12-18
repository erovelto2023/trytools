Header pictures for tool pages
==============================

Each tool page has a header section (breadcrumb, icon, title, description).
When the tool has a headerImage, that picture fills the header behind the
text. The left side fades into the page colour so the text stays easy to read.
The picture shows most on the right side on a computer, and softly behind the
text on a phone. It works in light and dark mode.

Naming rule for new apps
------------------------
1. Save the picture as public/headers/<tool-slug>.svg (or .jpg), 21:9 wide
   (1568 x 672), dark and calm on the left third, with the main art in the
   centre-right. Keep it light: an SVG under about 6 KB is ideal, because the
   picture loads with every page view.
2. Add one line to the tool entry in src/lib/tools.ts, next to `slug`:

     headerImage: "/headers/<tool-slug>.svg",

Word Lab, card and board makers get the path from their catalog entry helper,
so they only need the picture file in this folder.

Every tool in the catalog (all 195) has a header picture now. To swap one for a
different picture, replace the file with the same name. To use a JPEG or WebP
file, keep the same name with the new extension and update the path.

Current pictures
----------------
- Games (16): hand-drawn scenes for each game, such as breakout.svg,
  crystal-crush.svg, chess.svg and solitaire.svg.
- Other tools (179): one illustrated scene per tool, drawn in the tool's
  category colours. Examples: a paper with word chips for Word Counter, a
  code window for JSON Formatter, a colour wheel for Color Converter, a
  padlock for Password Generator, a QR block for QR Code, a calendar for the
  Habit Breaker, a letter grid for Word Search Maker, a crossword grid, a
  sudoku grid, a maze, a logic grid, playing cards, a bingo card, a race
  track and a treasure map. Most are about 5.5 KB each; the largest is about
  11 KB.
