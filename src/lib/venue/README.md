# The venue module

Reads a venue from a DXF plan, a GLB model or a venue file, and draws it with
three.js. It imports nothing from the app round it, so several apps can use it.

This is the copy to change. Other apps carry a copy made by:

    npm run venue:sync -- ../throwcalc/src/venue

(with `--checked-here` when that app's TypeScript is stricter than ours, and
`--no-drawing` for an app without three.js), which also writes `SOURCE.json`, a hash of the files. Each app tests its copy
against that hash, so a change made in the wrong place fails there.

- `types.ts`: what a venue is.
- `importVenue.ts`: a file in, a venue out, or an error that says what to do.
- `dxf.ts`, `plan.ts`: reading a drawing and making sense of its layers.
- `file.ts`: the venue file, `letissier/venue` version 1.
- `feed.ts`: a company's own library of venues, read by a private link. Session
  Hire is the one that has it; the shape is `letissier/venue-feed` version 1.
  A link that allows it also takes corrections to a venue's settings back.
- `draw.ts`: draws it with three.js.
- `mvr.ts`, `zip.ts`: a drawn venue as an MVR scene, for lighting software.
- `library.ts`: the browser's own store of venues. Not copied, since each app
  keeps its files its own way.

Stage space is metres, x to the audience's right, y up, z toward the audience.
