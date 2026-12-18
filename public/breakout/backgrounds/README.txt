Breakout scene backgrounds
==========================

The game loads one image for each scene:

  neon.jpg     Neon Skyline
  space.jpg    Deep Space
  aqua.jpg     Aqua Ruins
  ember.jpg    Ember Forge
  aurora.jpg   Aurora Peaks
  grid.jpg     Cyber Grid

Use a landscape image of about 1248 x 832 pixels in JPG format.
Keep the center calm and a little dark, because the bricks sit there.
The border colors for each scene live in src/components/tools/Breakout.tsx.
To use your own art, replace the file with the same name.
If a file is missing, the game falls back to a dark gradient and the scene border.
