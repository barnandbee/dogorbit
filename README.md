# Dog Orbit

Alfie and Junie are dog astronauts floating through the galaxy. Solve star puzzles to reach the space treats: moon cheese and planet tennis balls. Finish all 12 planets and Alfie's cone finally comes off.

Then Zeke joins the crew. Zeke's Galaxy has 6 more levels for all three dogs, with meteor meatballs and a final feast at the Meatball Nebula.

**Play:** https://barnandbee.github.io/dogorbit/

Built for kids on phones and tablets. It also works with a mouse.

## How to play

All the dogs are on screen at once. Tap a dog's button at the bottom (or tap the dog itself) to swap who's flying. Alfie's stars are gold, Junie's are blue and Zeke's are red.

There are three kinds of puzzle, and they take turns:

- **Constellations:** tap the stars in number order to draw a shape. Gold stars are Alfie's, blue stars are Junie's, so you have to swap dogs when the colour changes.
- **Slingshot:** pull back and let go to launch the dog. Planets pull you towards them with gravity. Each dog has to reach their own treat.
- **Sleepy stars:** tap a star to boop it and wake it up. Alfie boops in a **+** shape, Junie boops in an **×** shape, and Zeke (a big dog) boops a whole 3×3 square. Wake up every star.

The bone button gives a hint on every level. Progress, treat counts and the mute setting are saved in the browser.

## Files

- `index.html`: the page
- `css/style.css`: layout and buttons
- `js/levels.js`: the 18 levels (12 for Alfie and Junie, 6 three-dog levels) and the slingshot physics
- `js/art.js`: drawing the dogs, treats, planets and stars
- `js/audio.js`: synthesised bleeps, barks and music (no sound files)
- `js/game.js`: screens, puzzles and controls
- `assets/`: Alfie's, Junie's and Zeke's faces, cut out from photos

No build step. To run it locally, serve the folder (for example `python3 -m http.server`) and open http://localhost:8000.
