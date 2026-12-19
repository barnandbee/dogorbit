# Dog Orbit

Alfie and Junie are dog astronauts floating through the galaxy. Solve star puzzles to reach the space treats: moon cheese and planet tennis balls. Finish all 12 planets and Alfie's cone finally comes off.

Then Zeke joins the crew. Zeke's Galaxy has 6 more levels for all three dogs, with meteor meatballs and a final feast at the Meatball Nebula.

Finish Zeke's Galaxy and a secret level opens: a three-stop London tour (Big Ben, the London Eye and Tower Bridge) with crumpets to collect. Complete it and Sebbie arrives from London on the Tube.

Once Sebbie has joined, one last secret appears: **Space Walkies**. Each of the four dogs gets one launch, and each launch starts where the last dog stopped. Fly round planets on the gravity bend, bounce off the bouncy comets, and grab treats on the way. A dog stops when it lands on a planet or runs out of puff. The course goes on forever but is the same every time, so you can learn it and beat your best distance. Each dog flies in its own way: Alfie is the all-rounder, Junie is light and bends round planets more, Zeke is heavy with lots of power, and Sebbie gets extra bounce off comets.

Space Walkies also unlocks two more playable characters. Reach **300 m** and Baby Junie joins the crew: tiny, so she squeezes through gaps and bends round planets the most. Reach **600 m** and Mr Finn Boffington, everyone's favourite fun blue rectangle, floats in inside a space bubble: he hardly slows down. Once unlocked, they can fly on Space Walkies (still 4 launches, each one a different character) and fill any spot in the 🐾 Crew on every level. Baby Junie's colour is pink and Mr Finn's is green.

After the whole game is finished, the **🐾 Crew** button on the map lets you choose which dogs fly. There are three spots: the **+** booper, the **×** booper and the big-square booper. Any dog can fill any spot and brings its own colour with it (Alfie gold, Junie blue, Zeke red, Sebbie purple). The crew you pick is used on every level until you change it.

**Play:** https://barnandbee.github.io/dogorbit/

Built for kids on phones and tablets. It also works with a mouse.

## How to play

All the dogs are on screen at once. Tap a dog's button at the bottom (or tap the dog itself) to swap who's flying. Alfie's stars are gold, Junie's are blue, Zeke's are red and Sebbie's are purple.

There are three kinds of puzzle, and they take turns:

- **Constellations:** tap the stars in number order to draw a shape. Gold stars are Alfie's, blue stars are Junie's, so you have to swap dogs when the colour changes.
- **Slingshot:** pull back and let go to launch the dog. Planets pull you towards them with gravity. Each dog has to reach their own treat.
- **Sleepy stars:** tap a star to boop it and wake it up. Alfie boops in a **+** shape, Junie boops in an **×** shape, and Zeke (a big dog) boops a whole 3×3 square. Wake up every star.

The bone button gives a hint on every level. Progress, treat counts and the mute setting are saved in the browser.

## Files

- `index.html`: the page
- `css/style.css`: layout and buttons
- `js/walkies.js`: the Space Walkies course and physics
- `js/levels.js`: the 19 levels (12 for Alfie and Junie, 6 three-dog levels, and the secret London tour) and the slingshot physics
- `js/art.js`: drawing the dogs, treats, planets, stars, the London skyline and the Tube train
- `js/audio.js`: synthesised bleeps, barks and music (no sound files)
- `js/game.js`: screens, puzzles and controls
- `assets/`: Alfie's, Junie's, Zeke's, Sebbie's and Baby Junie's faces, and Mr Finn Boffington, cut out from photos

No build step. To run it locally, serve the folder (for example `python3 -m http.server`) and open http://localhost:8000.
