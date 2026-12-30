# The venue module

Reads a venue from a DWG or DXF plan, a GLB model or a venue file, and draws it with
three.js. It imports nothing from the app round it, so several apps can use it.

This is the copy to change. Other apps carry a copy made by:

    npm run venue:sync -- ../throwcalc/src/venue

(with `--checked-here` when that app's TypeScript is stricter than ours, and
`--no-drawing` for an app without three.js), which also writes `SOURCE.json`, a hash of the files. Each app tests its copy
against that hash, so a change made in the wrong place fails there.

- `types.ts`: what a venue is.
- `importVenue.ts`: a file in, a venue out, or an error that says what to do.
- `dxf.ts`, `plan.ts`: reading a drawing and making sense of its layers.
  A layer's name is read by the whole words in it (`layerSays`), with what is
  drawn on a building (dimensions, lighting, sockets, doors) checked before
  walls and stage, so STAGE LIGHTING stays flat. Add a word to its lists, never
  a pattern that matches inside a word. A drawing's stated units are doubted
  when they make the building under 5 m or over 300 m across (`doubtUnits`):
  it says so and never changes the size.
  `marksOnLayers` finds the layers named for rigging points, power or doors
  and where each symbol on them is, for an app that keeps marks on a venue to
  offer. It gives places only: no load, no supply, no size of opening, because
  a drawing's layer says none of those. Nothing here uses it; Session Hire
  does.
- `dwg.ts`: the same for a DWG. It needs `@node-projects/acad-ts` (MIT, about
  1 MB) in the app's own `package.json`, at the version this one has. It is
  only fetched when a DWG is chosen, so keep it in a file of its own when the
  app is built, out of anything loaded or saved for offline at the start. Try a DWG in the
  built app, not only in tests: the library's files import each other in circles,
  and Turbopack starts them in the wrong order (see our `next.config.ts`).
- `scan.ts`: a GLB made ready to keep, for scans made with a phone. Its walls are
  turned square to the stage and, if it is over what the app can keep (the last
  thing `importVenue` is told), close corners are joined and its photographs made
  smaller until it fits. No three.js and no WebAssembly. Only fetched for a model.
- `file.ts`: the venue file, `letissier/venue` version 1.
- `feed.ts`: a company's own library of venues, read by a private link. Session
  Hire is the one that has it; the shape is `letissier/venue-feed` version 1.
  A link that allows it also takes corrections to a venue's settings back.
- `draw.ts`: draws it with three.js.
- `look.ts`: how it looks everywhere: solid walls that thin out only where they
  are in the way, a cut, its layers, daylight, a floor and soft shadows.
- `tools.ts`: the tape measure, the cut and the layers, with buttons of their
  own that need no framework. Each app styles `.venue-tools` and `.venue-length`.
  One tool's panel shows at a time: a tool still at work with its panel away
  has `data-on` on its button, and `.venue-tools` has `data-open` while a
  panel shows.
- `snap.ts`: where a press lands when measuring: the corner nearest it, else an
  edge, else straight along the building from the last point.
- `mvr.ts`, `zip.ts`: a drawn venue as an MVR scene, for lighting, previs and
  sound prediction software. Walls and platforms go by their layer's name, a
  plan gets a floor (`floorsOf` in `draw.ts`: a floor layer's outline, else the
  rooms the walls close, else a rectangle named as a guess), each kind of thing
  is an MVR class, and a job's screens, truss and projectors are MVR's own
  kinds. Something drawn as several shapes is one object: mark its group with
  `userData.venueKit`.
- `library.ts`: the browser's own store of venues. Not copied, since each app
  keeps its files its own way.

Stage space is metres, x to the audience's right, y up, z toward the audience.
