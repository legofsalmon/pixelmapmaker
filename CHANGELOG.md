# Changelog

Release notes for tagged versions. The release workflow reads the section
for the version in `package.json` and publishes it as the GitHub release
body, so this file is the source and the release is the copy.

## Unreleased

- **Seats that rise towards the back.** Where a job opened from Session Hire
  has a block of seats that rises, each row is drawn a step higher than the
  one in front, on the steps that carry it. A block with too many seats to
  draw each one slopes instead.
- **A line array stands as it really hangs.** Where a job opened from Session
  Hire has a speaker that is a line array, it is drawn as its own cabinets,
  each at its angle and cut shorter at the back as a real one is, with its
  frame and a motor over it when it is hung. A speaker with no boxes said is
  the plain stack it was.
- **Rigging points, sockets and doors found on a drawing's layers.** The shared
  venue code can now say which layers of a drawing are named for rigging
  points, power or doors, and where each symbol on them is. Nothing in Pixel
  Map Maker changes: it is there for Session Hire, which offers them as marks
  on a venue's plan.
- **An MVR that says what is in it.** A venue saved as an MVR now has a floor,
  each wall layer under its own name from the drawing, and classes (Walls,
  Stage, Floor, Screens, Truss and so on) that the program opening it can hide
  as a set. A job's screens, truss and projectors go in as MVR's own kinds, so a
  program that sorts a rig by kind can. Where the walls do not close a room, the
  floor is a rectangle to their outer size and its name says so.
- **Layer names are read by whole words.** A layer called STAGE LIGHTING or WALL
  SOCKETS is no longer stood up as a stage or as walls, and TEXTURED WALL PANEL
  no longer stays flat because of the "text" in it. Venues you already have keep
  their layer settings.
- **A warning when a drawing's units cannot be right.** A drawing made in
  millimetres and saved as inches comes in 25 times too big. When the building
  comes out under 5 m or over 300 m across, a line now says so and gives the
  size it would be in the likely units. Nothing is changed for you.
- **One tool's panel at a time in a venue.** Opening Layers puts Cut through's
  panel away, and the other way round, so the building keeps its room. A cut
  stays on and hidden layers stay hidden: the tool's button stays marked, and
  brings its panel back. The cut's three choices are now Top, Front and Side
  under "Cut from".
- **Open a venue with a job laid out in it.** Where a Session Hire link reads
  jobs' layouts, each job laid out in a venue is its own line in the list. It
  opens with that job's screens, stage, truss, sound, control and seats standing
  in the building, and the rigging points, power and doors marked on it. Layers
  turns any of them off. None of it is written into a venue file you save.
- **Bigger venue models.** A model now comes from Session Hire as the file it is,
  not written out as text, so it is a third smaller to fetch. A GLB saved from
  Session Hire opens with its size and name already right.
- **Measure in the 3D view.** Press Measure, then two points. It takes the
  nearest corner, and says how far along and how far up as well as how long.
  A press near a corner or an edge takes it, even from beside the building, and
  with a mouse you see where the end will go before you click. Between two walls
  the line is held square to them, whichever way the building stands. Drag an
  end to move it.
- **Cut through the building.** Take the roof off, or slice it from the front or
  the side, and slide the cut to where you want it.
- **Walls are solid.** Only a wall between you and what you are looking at thins
  out, so the room reads as a room from any side. The slider that made all of it
  see-through now says how much shows of a wall in the way.
- There is daylight, a floor and soft shadows, so what stands on the floor looks
  like it does.
- **DWG venues open directly.** Import the drawing a venue sends as it is, with
  no saving it as a DXF first. It is read on your computer and nothing is
  uploaded. AutoCAD files from 1994 on can be read. 3D solids, and the walls and
  doors drawn with AutoCAD Architecture, are counted but not drawn: export a GLB
  for those.
- **Very detailed drawings come in whole.** Where a drawing has more lines than
  can be shown, repeats and then the smallest lines are left out, and you are
  told how small. Before, whole layers could go missing.
- **Phone scans of a venue.** Scan the room with a phone app such as Polycam or
  Scaniverse, export a GLB and import it here. It is turned square to the stage,
  whichever way the phone was facing, and one of up to 250 MB is made small enough
  to use. A model whose walls stood at an angle is turned square too.
- Models that say nothing about being metal no longer come in nearly black.
- Double-line walls (multilines) are drawn, from a DWG or a DXF.

## 0.16.0

- **Save venue corrections to Session Hire.** Put a venue's size or layers right
  here, then save that to the venue library so the next person gets it that way.
  It needs a link a director has allowed to save corrections. If someone else
  has changed the venue since you opened it, theirs is kept and you are told.

## 0.15.0

- **Venues from Session Hire.** Under The venue in the 3D view, connect a venue
  library with a private link from Session Hire, then choose a venue and its 3D
  plan is brought in. The link is kept in your browser, never in a map. A venue
  you have opened stays in the browser, so it is there with no internet.

## 0.14.0

### Added

- **Save a venue as an MVR**, for Light and other software that reads MVR. Walls
  and platforms go across standing where they stand here. Lines on the floor are
  left out, because an MVR only holds solid things.

### Changed

- GLB venues compressed with meshopt now open.

### Fixed

- The live video help names the right NDI tool for a Mac (NDI Virtual Input) as
  well as for Windows (NDI Webcam).

## 0.13.0

### Added

- **Live video on the screens in the 3D view.** Play Resolume, or anything
  else, on the walls: from NDI Webcam, OBS Virtual Camera or a capture card, by
  sharing a window, or from a video file. Each screen shows its own part of the
  map, so a wrong slice or a swapped screen shows up before the rig does. Say
  how the map sits in the picture (fitted, stretched, pixel for pixel or set by
  hand) and fade the map's own drawing over the video to check they line up.
  The video stays on your computer and is never saved with the map.

## 0.12.0

### Added

- **Bring the venue into the 3D view.** Import a DXF plan or a GLB model and
  stand the rig in it. Each layer of a plan can be lines, walls or a platform
  at a height you set, or hidden; layers named as walls or stages are stood up
  for you. Set the scale by unit or by one known width, then move and turn the
  building round the rig. Venues are kept in this browser for the next show, a
  downloaded map carries its venue with it, and "Save as a venue file" makes a
  file to pass on. DWG files are not read: save them as DXF, or export a GLB.
- **Dress the stage in the 3D view.** Add performers, a guitarist, a DJ, decks,
  a drum kit, a keyboard, mic stands, wedges, speaker stacks, risers, truss
  towers and plain boxes, each at a real size you can change. "DJ set-up" adds
  the riser, decks and DJ in one go. Anything put over a riser stands on it.
  They are saved with the map, and never appear on the pixel map or in the
  weights.
- **Drag things in the 3D view.** Click a screen or a prop to pick it, then
  move or turn it with its handles; a prop can also be dragged across the
  floor. Dragging a screen moves it in the room only, so gaps between screens
  stay off the pixel map.

### Changed

- The 3D view's PNG leaves out the selection outline and handles.

## 0.11.0

### Added

- **Edit the rig from the 3D view.** Its panel now sets each screen's
  position, turn, size and shape, everything in the support settings (method,
  truss, plates, ballast, wind, hang points, shared truss) and the audience
  distances. They are the same settings as the normal view and the support
  report, so a change in one shows in the others.
- **Moving a screen in 3D moves it on the canvas.** While a screen follows the
  canvas, "Across" and "Off the floor" change its place on the pixel map, and
  so its exports; "Forward" and "Turn", which a flat map cannot show, are kept
  with the screen. Untick "Follow the canvas" to place it without moving the
  map. If a move takes the rig outside the canvas, the panel says so and
  offers to fit the canvas to it.
- **"On stage" in the screen settings**, with the same position fields.
- Undo and Redo in the 3D view. Support settings can now be undone too.

### Changed

- Flying beams in the 3D view are drawn at the size of the truss chosen.

## 0.10.1

### Fixed

- **Maps saved in the browser could not be found from File → Open.** Open
  went straight to a file picker, and the saved maps were only listed inside
  the Save dialog. File → Open now shows the maps saved in this browser
  first, with "Open a file" underneath, and closes once a map is open.
- A map saved in the browser now comes back under the name it was saved as,
  instead of the name it had before saving.

## 0.10.0

### Fixed

- **MX40 Pro ports were sized at 450,000 pixels instead of 659,722.** A
  port's capacity was the device total split evenly across its ports, which
  undersells a processor whose ports together hold more than the box does:
  the MX40 Pro has twenty ports of 659,722 pixels and a device limit of nine
  million. Hand-drawn chains, the automatic plan and the pick list now use
  the published per-port figure, so MX40 Pro plans need fewer ports; the
  nine-million device limit still decides how many processors are needed.
  The MX30 moves from 650,000 to its published 659,722 for the same reason,
  which also makes its 10-bit figures match NovaStar's tables exactly.

### Added

- **Flown screens in line share one truss.** With Support set to
  "Hanging / flown", screens standing in one line are now hung from a single
  truss instead of one each. The report gives the truss length and weight,
  the number of hang points along it, and the load on every point, checking
  the worst one against the point capacity. Screens join when they face the
  same way on the same line and the gap between them is within "Join across
  gaps up to" (3 m to start with); a screen turned, set upstage, curved or
  without a published weight keeps its own. The 3D view draws the one truss
  with each screen hanging from it. It is on by default, so **existing flown
  projects with screens in line will show different point counts and
  loads**; untick "Screens in line share one truss" for the old behaviour.
- **Longest chain can be set where chains are drawn.** The hand-cabling
  section of a screen's settings now has the "Longest chain" input beside
  the data chains it limits. It is the same setting as the one on the pick
  list, so changing either changes both.
- **Click a screen in the 3D view to select it.** Clicking a wall picks it in
  "Where each screen stands", as the Screen list already did, and outlines it
  in the view. The canvas selection follows, so the same screen is in hand
  when the 3D view closes. Dragging to turn the view does not select.

## 0.9.0

### Added

- **Screen names and pixel sizes on PNG exports.** A new option writes each
  screen's name and its size in pixels on the map: "Add screen names and
  sizes" in the export menu, or "Screen names and pixel sizes" under View.
  It applies to the whole-canvas export and to "Export this screen", and
  the canvas shows the same labels so the export holds no surprises. Small
  screens are handled in steps: a wide, shallow strip gets the name and size
  on one line; a screen too small to hold its label has it placed beside the
  screen in empty canvas; failing that the name is shortened, then only the
  size is written, and a screen too small for even that is left clean.

## 0.8.0

### Fixed

- **NovaStar ports were planned too full at 10-bit and 12-bit.** The app
  scaled a port in a straight line with colour depth, so 10-bit kept 80% of
  the 8-bit figure. NovaStar do not pack it that tightly: their published
  formula spends 48 bits on a 10-bit pixel with most Armor receiving cards
  and 32 with the A10s Pro or A8s Pro, and 48 at 12-bit either way. A port
  now carries 50% of its 8-bit load at 10-bit (75% with those two cards) and
  50% at 12-bit, which lands within 2% under NovaStar's own tables for the
  MX30 and MX40 Pro at every frame rate they list. **Existing NovaStar plans
  set to 10-bit or 12-bit will ask for more ports than before.** 8-bit plans
  do not change.

### Added

- **Receiving cards** choice on the pick list, shown for the NovaStar COEX
  controllers (MX30, MX40 Pro, MX2000 Pro, MX6000 Pro). It starts on the
  cautious figure; pick A10s Pro / A8s Pro to get the larger 10-bit load.
  The note under it says how many bits each pixel costs on the wire.

### Notes

- Brompton were checked against their own capacity calculator and are
  exactly linear, so their figures are unchanged, as are Megapixel's.
- NovaStar's older controllers (VX, MCTRL and similar) publish no per-depth
  table. They are given the same padding as the Armor cards, which is the
  cautious reading, not a published one.

## 0.7.0

- **ROE's newer panels, without losing the older ones.** Beryl BR3.9 and its
  half panel, and the twelve Topaz panels from 1.5 to 2.6 mm, are in the
  library. Refreshing ROE would also have dropped the original Carbon CB3, CB5
  and CB8 and the Jasper JA2.6 and JA3.9, because ROE no longer list them. A
  manufacturer taking a panel off their site does not take it out of anybody's
  warehouse, so the library now keeps a panel its maker has delisted instead
  of deleting it, and says so: those twelve carry a Delisted label in the
  library, since their figures are the last ROE published and will not be
  refreshed. A few existing ROE figures moved with the
  refresh: the CB3 MKII is now given at 7680 Hz and the Vanish Air VAI at
  8.7 kg.
- **ROE's Vanish ST is in the panel library.** The V4ST (4.6 mm) and V6ST
  (6.94 mm), each as the full 1000 × 1000 mm panel and its horizontal half,
  vertical half and quarter: eight entries, read off ROE's own spec table.
  They were missing because ROE keep that page at the root of their site
  rather than with the other products, and the scraper only followed the
  product index. The series is filed as outdoor rather than transparent: it
  carries the Vanish name, but ROE list it as a solid panel, and the library
  now takes a spec sheet's word on that over the name.
- **Printing a report gives all of it.** Print / PDF on the specification
  sheet, the pick list and the support structure report produced one page and
  stopped, however long the report was: anything past the first screenful was
  cut without a word. The app's shell is one viewport tall and clips what does
  not fit, which is right on screen, and the print stylesheet never let go of
  it, so the browser had a single page's worth to paginate. It does now. A
  five-screen specification sheet that printed as one page with its last
  screen, the viewing table and the brightness table missing prints as two
  with everything on them. Pages also break between table rows instead of
  through them, and a table that runs over repeats its header.
- **Aspect ratios lead with the decimal and keep the name.** The status bar
  and the inspector used to give a shape only as a reduced pair — 16:9, 4:3 —
  switching to a decimal just when the pair came out as something nobody says
  out loud, like 427:240. The trouble is that two screens a hair apart in
  shape then read as unrelated: 1920 × 1080 was 16:9 and 854 × 480 was
  1.78:1, which is the same wall twice. Width over height comes first now, to
  two places, with the pair after it in brackets — `1.78:1 (16:9)`,
  `1.33:1 (4:3)`, `1.67:1 (5:3)` for the ten-by-six wall of 176-pixel
  cabinets. Where reducing leads nowhere the brackets are dropped rather than
  filled with noise, so 854 × 480 is just `1.78:1`. A square reads
  `1.00:1 (1:1)` and a portrait screen goes below one at `0.56:1 (9:16)`
  instead of flipping. The extent of a multi-screen build is given the same
  way.
- **The NovaStar MX30 joins the processor list.** Ten Gigabit ports and 6.5
  million pixels across the device, taken from NovaStar's own specification
  rather than inferred from a sibling: the MX40 Pro's limit of 512 cabinets a
  port appears nowhere in the MX30's sheet, so the entry claims no cabinet
  limit and lets the chain length decide. The two 10G optical ports add no
  capacity either — OPT 1 carries the data of ports 1 to 10 and OPT 2 is a
  copy of OPT 1.
- **The processor library has tests now, and they found something.** Every
  refresh rate NovaStar publish for the MX30 is pinned against what the app
  derives, with the check written so the app can come in under the published
  figure but never over it — planning more pixels onto a port than it carries
  is the failure that costs a site visit. All eight rates pass. The tests also
  record the one place the app and the manufacturer part company, which is
  colour depth: hardware pads colour that does not fill a byte, so NovaStar
  quote 494,792 pixels a port at 10-bit on an A10s Pro and 329,861 on other
  Armor cards, where the app's straight-line model says 520,000. Which of the
  two you get is the receiving card's doing, not the processor's, and there is
  no receiving-card field yet — so 10-bit port counts read high, by a
  twentieth at best and three fifths at worst. Written down in the test, in
  `signalScale` and here, rather than left to be discovered on site.
- **A ratio for an arrangement, not just for one screen.** A single screen has
  always carried its aspect ratio under its resolution on the status bar. Put
  two on the canvas and the row vanished: there is no one resolution to give,
  because two screens are two outputs and adding their widths together
  describes nothing. What they share is an extent — the box the arrangement
  occupies, which is the frame it has to be fed into and the shape a client
  sees — so that is what is shown, with its ratio under it and labelled as
  what it is, since the megapixel figure beside it is the real pixel count.
  Hidden screens do not stretch it. `aspectRatio` also gained its first tests.
- **What holds the wall up, and who is looking at it, in 3D.** The 3D view
  now draws the support the Support structure report works out: truss
  uprights where it puts them, each on its baseplate with a block of
  ballast that weighs what the report asks for, or a flying beam with a
  motor and chain at every hang point. A curved wall is assessed as flat in
  the report, and the view says its uprights are that flat answer laid
  along the curve. The audience from the Viewing section is marked on the
  floor, nearest and furthest lines with a viewer at each, and two new views
  look from a standing viewer's eye in the front and back rows. Unplaced
  screens now stand at the report's wall height instead of on the floor, so
  the two agree.

- **A 3D view, with the back of the wall.** "3D view" in the toolbar shows
  every screen standing on a floor beside a 1.8 m figure. Each cabinet column
  is a flat box hinged where the curve controls put the joints, so an arc, an
  L, a U or a box is the shape the plan view and the spec sheet already
  describe, and the front carries the real pixel map with any test pattern
  running. Turn it round, or press Back, and the cabinets show their backs:
  numbered as seen from behind (first column on the right), with every data
  run, its port and its direction, and every power circuit and its breaker,
  drawn from the same plan as the pick list and the canvas whether it was
  generated or drawn by hand. The back always shows the cabling, even with the
  canvas overlays off. Screens stand where the canvas puts them, converted to
  metres at each one's own pitch, until you place one by hand: across, toward
  the audience, off the floor and turned, which is how a side wall angled in
  is set. That placement is stored with the screen and moves nothing on the
  pixel map. three.js loads only when the view is first opened, so the editor
  starts as fast as before.

- **The rest of the studio's design system: type, corners, states and
  motion.** The interface is set in IBM Plex Sans, bundled so it works
  offline, and the numbers that change as you drag (the status bar, the zoom
  and coordinates, number fields) in IBM Plex Mono, so they stop jittering.
  Corners tighten from 8px to 4px on controls, 6px on cards and 8px on menus
  and dialogs, and the small capitals over fields and panels are one size. A
  selected screen, a chosen pattern or segment and a favourite now all look
  the same: a cyan wash with a cyan edge (the favourite star was amber, which
  elsewhere means something needs a look). Disabled controls are a known grey
  rather than see-through, buttons no longer stay lit after a tap on a phone,
  and menus and dialogs fade in briefly. Export no longer flickers a busy
  state on a quick PNG: it says "Rendering the PNG…" only once the render has
  taken a second, and opening a file now says that instead. A playing test
  pattern names itself on its button. With reduced motion, menus and dialogs
  still fade (briefly) and the busy spinner still turns; nothing slides.

- **The colours are the studio's shared design system's.** The chrome moves
  from cool navy greys to the neutral greys every app now shares: the ground
  lifts from `#05070b` to `#141415`, panels and text go neutral, and the
  selection cyan is `#39c2ff` where it was `#38bdf8`. The pitch pill in the
  cabinet library goes neutral too, since blue there was borrowing the
  selection's colour. The verdicts and the error banner keep their meaning on
  the shared soft fills. Still dark only; corners, type and the map's own
  colours are unchanged.

- **The signal overlay costs what it shows, not what the wall holds.**
  Switching the run overlay on took a 40,000-cabinet wall from 49.7 frames a
  second to 6.6, blocking the main thread 79% of the time — which is why it
  had never shown up: it is off by default, so none of the earlier profiling
  touched it. A quarter of that frame turned out to be port labels. There is
  one per chain, so a wall that size draws two and a half thousand of them
  every frame, each costing a font parse, a `measureText` and a rounded
  rectangle, at a size the zoom made a pixel high. They now stand down when
  they are too small to read, as the cabinet numbers already did, and come
  back on the way in. Chains nowhere near the window are skipped whole, and
  the signal ordering — forty thousand pairs, rebuilt twice a frame — is
  worked out once and kept. The wall now runs at 36.1 frames a second with
  the overlay on, blocking 1%, and the cost no longer grows with the wall.
  Exports are untouched and checked: they pass no window, so they keep every
  chain and every label however the viewport happened to be zoomed.

## 0.6.0

- **Cabling can be drawn by hand, against a running total.** The automatic
  plan cuts the wall into equal chains, which is right until the room has an
  opinion — the distro is stage left, a cable has to cross a walkway, two
  cabinets hang off a different truss. Drag across the cabinets to trace a
  chain and it is patched in the order you touch them; the arrow keys do the
  same from the keyboard. Each chain shows how full it is as you draw —
  "12 of 16 cabinets, 480,000 of 650,000 px" — and names which ceiling that
  is, the port's pixels, what the processor will address, or the chain length
  you set. Power circuits work the same way against watts on the breaker. A
  chain over its limit turns red on the canvas and in the list rather than
  being quietly truncated.
  The drawing aids are the rules, not a separate mode: a cabinet that does
  not touch the last one is refused, so dragging fast cannot make the chain
  leap a gap behind the pointer, and dragging back along the chain retracts
  it. Ctrl is the deliberate override for a chain that really does cross the
  wall. A cabinet already on another chain is refused outright, because
  double-patching is the mistake the whole view exists to catch.
  What is drawn is kept beside the automatic plan rather than replacing it,
  and a switch on the screen says which one the overlays and the pick list
  read. Nothing is lost by trying something.
- **A recording is one loop long, and no longer.** The length was a number
  you typed, defaulting to ten seconds, and every frame past the first loop
  was one the file already had: a bigger file of the same video. Every
  pattern here runs on the same clock, so a loop is one over the speed —
  four seconds at the default — and that is now what it records. Where a
  centre image is turning it waits for both to come round, so the join does
  not jump; where the two would only agree minutes apart it records the
  pattern's loop and says the image will jump, rather than writing a minute
  of 4K to keep a joke in step. Typing a length still works and the panel
  offers the loop back.
- **A wall of any size now costs the same to draw.** The canvas drew every
  cabinet on every frame, whether or not it was on screen — and a big wall is
  mostly off screen, because 200 cabinets across is 38,400 pixels against a 4K
  canvas. Drawing is now limited to the cabinets the viewport actually covers.
  The second half was the numbering: working out which cabinet is which built
  the whole signal run and a lookup of it, forty thousand entries, every
  frame, to label the few hundred on screen. A cabinet's place in the run is
  arithmetic, so it is worked out per cabinet instead. Measured on a
  six-times-throttled machine with a test pattern playing: a 40,000-cabinet
  wall went from 4.8 to 29.4 frames a second, and from blocking the main
  thread 63% of the time to 5%. 8,040 cabinets went 18.4 to 28.7. Frame cost
  no longer grows with the wall — every size now sits at the same ceiling.
  Exports are untouched: they draw the whole wall, as they must, and are
  checked to still do it while the viewport is zoomed into a corner.

## 0.5.0

- **The corner handles resize the screen.** They were always drawn and never
  did anything: four grab targets on a selected screen whose whole message was
  "this is selected". Dragging one now adds and removes cabinets with the
  opposite corner held still, so a wall can be sized on the canvas and not
  only in the fields. It counts in whole cabinets because a wall is built from
  whole cabinets — the drag takes the nearest, never fewer than one, and going
  past the far corner stops there rather than turning the screen inside out.
  Handles are now drawn only where they work: a locked screen, or one too
  small on screen to leave anywhere to grab it by, shows the outline and no
  corners. A painted handle that ignores the pointer is the same lie the other
  way round.
- **REDOT is in the library, and brings the first bend rating in it.** Nine
  carbon-fibre panels from redotled.com, 541 cabinets to 550. The interesting
  part is one field: REDOT publishes a maximum bend per joint, and no other
  brand here does, so the curve check has only ever been able to say the angle
  was unchecked. Put a REDOT panel on a curve too tight for it now and the app
  says "the wall bends 9.0° at a joint but the panel is rated to 5°". Where
  two ratings are quoted the tighter one is kept, because this check exists to
  fail a curve the panel cannot make.
- **Two REDOT panels were left out, on purpose.** The transparent pair are
  quoted "3.9mm(H) 7.8mm(V)" — the pixels really are twice as far apart
  vertically — and a cabinet here carries one pitch, which the app spends on
  working out how close an audience can stand before the pixels separate.
  Either figure would make that confidently wrong in one axis, so they are
  refused and the run says why rather than flattening them. One of the two
  also lists a 1000x5000mm cabinet, which its own resolution and pitch put at
  1000x500; the source cross-checks those three against each other now, so a
  digit typed twice is caught where it is published rather than by the
  validator at the end.
- **The scraper's browser can borrow Node's TLS trust.** Chromium carries its
  own root store, so behind a proxy that re-signs TLS it has no idea who
  signed anything and every page dies before it parses — which looks exactly
  like the site being down. `SCRAPE_FETCH_VIA_NODE=1` has Node make the
  requests and hands the browser the replies, so the certificate is still
  checked, against whatever Node trusts. It moves where the check happens; it
  does not remove it, and there is deliberately no flag here for ignoring
  certificate errors.
- **Unilumin is still out, for a new reason.** It used to be unreachable. It
  is reachable now, and a full crawl found that 38 of 41 product pages no
  longer carry a specification table: they have been redesigned into marketing
  copy, with pitches in prose and no cabinet size, resolution or weight
  anywhere, and no datasheet to follow. The parser is not broken in a way a
  selector fixes — the figures are not published. The run audit refused the
  near-empty result and left the library alone, which is the behaviour that
  matters. Desay remains unreachable, and Brompton's site still answers a
  crawl with a challenge page.
- **A file that is not a project says so.** Opening one that would not parse
  handed the JSON parser's own words to the user — `Unexpected token '', "PNG"`
  — which names the byte it choked on and not the mistake, which is almost
  always that this is not a project file. It now says which file, that it is
  not one, and what to open instead. A file that parses but holds no screens
  is told apart from one that does not parse at all, because those are two
  different mistakes.

## 0.4.0

- **Screens fed over ST 2110 can be planned.** A new ST 2110 tab in the pick
  list works out what each screen's feed costs on the network, uncompressed
  under ST 2110-20 or as JPEG XS under ST 2110-22. Packets are cut exactly as
  the st2110 project's sender cuts them, and the tests hold the counts to that
  sender's for ten formats; a 2304 × 1152 wall in 10-bit RGB at 60 fps comes
  to 8,064 packets a frame and 5.11 Gb/s on the wire. It counts the ports the
  sending side needs with Ethernet's framing included, cuts a screen that
  outgrows one link between cabinets, gives every flow a multicast group (and a
  second for ST 2022-7), warns about groups a switch may send to every port,
  and downloads an SDP file for each receiver as one zip. st2110's linter finds
  no errors in those files, and a capture of its sender's stream arrives whole
  against them. Once the feed is planned, the spec sheet carries it too.

## 0.3.0

Two strands of work landed together: the wall described in more of the ways a
job actually asks about it — where the audience stands, the light in the room,
a curve in plan, the three-phase service — and the app made to hold up under
the size of project that comes with them.


- **Big walls stay usable on an ordinary laptop.** Drawing was fine on a fast
  machine and fell apart on anything slower: a 3,600-cabinet wall with a test
  pattern running held 19.6fps while blocking the main thread for 869ms in
  every 2,000. Almost all of it was text — the font was being re-parsed for
  every tile, and cabinet numbers were drawn at a 6px floor even when zoomed
  out far enough that nobody could read them. Numbers now disappear when they
  would be illegible on screen, and everything constant is set once. The same
  wall now blocks for 91ms. Exports are drawn untransformed, so they keep their
  numbers whatever the viewport was zoomed to.
- **Work is no longer lost at the storage ceiling.** A single logo took a saved
  project to 2.31MB against the browser's ~5MB limit for the kind of storage
  the app was using, so three screens with a logo each — ordinary for a
  multi-screen show — quietly stopped saving while you carried on working.
  Projects and named saves now live in IndexedDB, which has room for hundreds
  of times that, and logos are stored as images rather than as text, which is a
  third smaller again. Anything already saved moves across on first load. If a
  save does fail, it now says so instead of failing silently.
- **A project that cannot be read no longer takes the app down with it.** A
  half-written save used to crash on load, and because every way back in
  reloaded the same data the crash repeated forever. A save that does not make
  sense is now refused, with an empty canvas and an explanation; the crash page
  behind that has a way out of its own.
- **Runs can be made to finish at the edge of the screen.** A run that stops
  mid-wall leaves its tail cable hanging on the face of it. Ending on an edge
  puts every termination where the racks and the distro already are. Separate
  toggles for data and for power. It costs ports — a run has to shorten to a
  whole number of rows, and on a 10-wide wall a 16-cabinet chain becomes ten
  and four ports become six — and the table says so rather than leaving it to
  be noticed.
- **Port capacity moves with colour depth and refresh rate.** A pixel costs
  three channels of colour on every refresh, so 120Hz halves what a port
  carries and 10-bit costs a fifth of it. Quoted capacities assume a baseline
  and manufacturers do not share one — Brompton quote the SX40 at 12 bits a
  channel where NovaStar's familiar 650,000 a port is 8-bit — so each processor
  is now scaled from its own. Which makes a real planning point visible:
  running an SX40 at 8-bit rather than its quoted 12-bit buys half as much
  capacity again.
- **Power circuits can be drawn on the canvas.** They were numbers in a table
  while data runs had an overlay, so there was no way to see a circuit cross a
  screen the way you can see a port. Power draws warm, thicker and dashed,
  nudged off the centre line, so both can be on at once and still be read.
- **Data runs can be closed to a backup port.** A chain fed from one end dies
  entirely at the first dead panel or pulled cable. Close the loop and a second
  port picks up the tail, so a break anywhere is covered from the other side
  and the processor swaps over within a frame — Brompton pair two outputs for
  it, NovaStar call it hot backup, and it is the same cabling either way. The
  cost is stated rather than buried, because it is the whole decision: two
  ports per run, and a long cable from the far end of each chain back to the
  rack. Four runs become eight ports and four returns, the patch names both
  ends of each loop, and the processor count is worked out from ports occupied
  rather than runs — sizing a redundant system off the run count would specify
  half the kit it needs.
- **The exported diagrams carry the cabling plan.** They never had. An exported
  PNG drew one unbroken chain through the whole screen, with no port labels and
  no power circuits, whatever the settings said — reported as the edge toggles
  not reaching the diagrams, which was right about the symptom and too kind
  about the cause. Turning a project into run overlays was written inside the
  canvas component, so the live view had it and the three export paths did not;
  it now sits in one place that the viewport, both PNG exports and the video
  all read. The per-screen export draws power too, which it never could. This
  was the worse half to have wrong: the screen is checked by the person who set
  it, and the export is what goes to site.
- **A Union Jack palette**, which is a joke and also genuinely useful: a flag
  stretched over a whole wall only meets its corners when every cabinet is
  where the map says, so a mis-patch shows up across a room in a way a colour
  swatch never does. The centre image can be set to turn slowly, for no
  defensible reason at all.

- **Viewing distance.** Set where the nearest and furthest of the audience
  stand, and every screen says how it reads from both: arcminutes per pixel,
  the distance at which pixels stop being separable, how much of the field of
  view it fills, and how much of its own resolution reaches the back of the
  room. It also says when a pitch is finer than anyone present can resolve, and
  what pitch would look the same — the most expensive thing to get wrong on a
  quote. On the spec sheet too, so it goes out with the price.
- **Brightness against the light in the room.** A panel's nit figure says
  nothing on its own: what decides whether an image survives is the light
  bouncing off the screen face, because it lands under the blacks and no panel
  can emit negative light. Set the ambient level and each screen reports the
  floor reflection puts under it, the contrast it actually reaches there, the
  peak brightness that would hold the contrast you need, and the brightest room
  it holds that in. The required ratio is yours to set — the app computes the
  physics and does not invent the requirement.
- **Curved and angled walls.** A screen can be set on a radius or folded into an
  L or a U, with a plan view of the footprint beside the controls and the span,
  depth, turn and radius on the spec sheet. The pixel map does not change: a
  curved wall unrolls a flat rectangle, and any warping belongs in the media
  server. No manufacturer in the library publishes a maximum bend per joint, so
  the check says the angle is unchecked rather than claiming a pass; enter one
  on a custom panel to have it tested.
- **Three-phase power and distro balancing.** The app gave current at 230 V and
  120 V single-phase, which is the wrong question for a wall of any size: the
  venue hands over a three-phase service and somebody has to decide which way
  sits on which leg. Pick a supply — 400/230 V, 208/120 V, 480/277 V, or either
  single-phase — and the circuits are dealt across L1, L2 and L3 heaviest-first
  onto the lightest leg, with per-leg load and current, the neutral the
  imbalance actually returns, how far apart the legs come out, the smallest
  stocked feed that holds the worst one and the connector it lands on, and a
  way-by-way patch. It is on the spec sheet as well as the pick list, because
  the service is the part a venue has to be asked for weeks ahead.
- **Six outdoor panels were in the library at 5 and 50 nits.** Absen's spec
  PDFs break a number across two runs of glyphs, and the parser joined every
  run with a space, so `num()` read the first piece: 5000 became 5. Runs are
  now rejoined by whether they sit flush. The same bug had been quietly taking
  a digit off three cabinet depths and two weights, and had been dropping ten
  cabinets whose dimensions it mangled past the validator. The library is
  rebuilt: 246 cabinets to 256, with 13 corrected figures.
- **Checks run on every push, and releases cut themselves.** There was no CI
  at all: `npm test`, the linter and the typechecker existed and ran when
  somebody remembered. They now run on GitHub for every push and pull request,
  and on main a passing run publishes a release for whatever version
  `package.json` names, with the body read out of this file. Cutting a release
  by hand was a tag, a title and a paste into a browser form, which only the
  repository's owner could do; it is now a version bump and a push. The notes
  cannot drift from the changelog because there is only the one copy of them,
  and `npm test` fails if a version is bumped without any written.
- **The first tests in the repo.** `npm test` finds and runs every
  `scripts/test-*.mjs`, checking each piece of maths against the published
  figures it claims to reproduce. No framework: Node strips the types and a
  thirty-line loader resolves the app's own imports, so a test exercises the
  module that ships.
- **Unilumin and INFiLED, read with a headless browser.** Both publish their
  specs only to a JavaScript client, which is the whole reason neither was in
  the library: fetch a product page and you get every label and not one value.
  `scripts/scraper/browser.mjs` drives Chromium so a source can read what the
  page actually draws. INFiLED brings 285 cabinets, 256 to 541. The Unilumin
  source is written and covered by tests but has no records in yet — its
  product pages have not stayed reachable long enough to finish a crawl.
- **Desay is still out**, and not for want of JavaScript: no name the company
  trades under answers at all.
- **A scrape that goes wrong no longer overwrites a good library.** A run now
  counts pages that never loaded apart from pages that loaded without their
  spec table — the first is a short run, the second is the site having moved
  under the parser — and stops before writing when a brand's count collapses.
  A spec that merely changed trips none of that and lands in the diff, which is
  where someone should read it. Scraping one source now tops that brand up
  instead of truncating the library to it.
- **Figures no cabinet has are dropped rather than shipped.** INFiLED writes
  "8,09kg" where Absen writes "20.4kg", and read the old way that panel weighed
  809kg. Weight, power and brightness are now checked against what a cabinet
  can physically be, and a figure outside that is dropped and logged rather
  than quietly rigged.

## 0.2.0

Pixel Map Maker plans LED video walls: drag screens on a canvas, size them in cabinets or metres, and get the cabling, processors, support structure and paperwork that follow from the layout.

Live at **https://pixelmap.letissier.ie**

This is the first tagged release. The app has been in production throughout, so the tag marks a point in the history rather than the first time anything shipped.

### What it does

- **Drag screens on the canvas** — multi-select, marquee, nudge, align and distribute, snapping to edges, centres and the tile grid
- **246 real cabinets** scraped from ROE Visual, GLOSHINE and Absen spec pages and datasheets, filterable by brand, pitch and indoor/outdoor
- **Size in cabinets or in metres** — a wall is asked for in metres and built in cabinets, so both are typeable and either drives the other
- **Cabling and processors** — data and power runs, a pick list, and 13 processors from Brompton, Megapixel and NovaStar
- **Support structure** — ballast, wind loading and hanging, reusing the MIT-licensed tipping-point solver
- **Test patterns** — sonar, line, pulse, scan, ripple, waves and screen lines, playing live on the canvas and recordable to video
- **Exports** — PNG (whole canvas or per screen, transparent optional), project JSON, and a printable spec sheet

### Recent work

- **Data runs respect what can actually be cabled.** Runs were sized on pixel capacity alone, which put 200 cabinets on one port. A run is now the smallest of pixel capacity, the maker's per-port limit and the longest chain you will rig — and the report names whichever one bound.
- **The signal overlay is a patch diagram.** One colour per run, labelled with its port, with the patch list carrying matching swatches. Ports are dealt out across the whole project rather than numbered from 1 inside each screen.
- **Test patterns are picked from thumbnails** rendered by the effect functions themselves, because "Sonar" and "Ripple" are names for things nobody can picture.
- **Interface rebuilt around a three-tier hierarchy**, documented in `UX.md`, with WCAG 2.2 AA fixes and a 4pt spacing scale that is actually obeyed.

### Known limits

- Cabinet specs are scraped; confirm against the current datasheet before ordering.
- Unilumin, INFiLED and Desay cabinets are not included — their specs are JS-rendered with no reachable PDFs.
- Fixture-level pixel mapping is deliberately out of scope; that is a playback engine, a different product.
