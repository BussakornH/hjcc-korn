# SENTINEL: Korean War

The tracker for the Historical Special Operations Committee (HSOC) at KMIDS MUN III, set on 25 June 1950.
Static pages plus serverless functions in `api/`, on Vercel with a Neon Postgres database. PC only.

- `index.html`: sign in. A ring of glass cards, one for each type of access, turned with the dock at the bottom, the arrow keys, a drag or a swipe, or by pressing a card at the side (`js/signin.js`). The card only changes the words: the account decides what somebody gets. Behind it, 30 public domain photographs from the war (`photos/`, sources in `js/photos.js`) change once a minute.
- `app.html`: the console for chairs, administrators and Compliance. Map, Forces, Combat, Political, Directives, Characters, Summits, Admin for administrators and Log for Compliance (`js/app.js`, `js/pages/`).
- `delegate.html`: the delegate's own page (`js/delegate.js`, `api/delegate.js`).
- `viewer.html`: open to anyone, no account. The map fills the screen and shows who holds the ground and what is contested, and over it float the time in Bangkok, Korea and Washington and a card for each side, the Pact's on the left and the UN's on the right, with its political meter and its losses. Changes move to their new value. No troops on the map and no phase. It fills any screen, from an old projector to 4K.
- `core.js`: every game rule and every change to the game. The server runs it for each change; the pages load the same file for the rule checks.

The previous version of the site (the Hundred Years War and World War 1 topics) is kept whole on the branch `archive/hundred-years-ww1`.
Its game data in the database (keys without the `kw:` prefix) is left where it was, untouched.

## Access levels
| Level | Sees | Can do |
|---|---|---|
| Observer, no account | `viewer.html` only | Nothing. `/api/viewer` gives only what that screen shows (`viewerOf` in `core.js`): never a unit, the phase, tokens or the log. A small force behind enemy lines (up to 3 land units, no city) is left out altogether: its patch of ground is drawn as the enemy's and it makes nothing contested (`inPublic`). |
| Delegate | `delegate.html` only: their own character, their side's tokens and meter, the clock, what they sent and their cabinet's directives with the answers, and their side's booklet: the numbers of every type, its own special forces, and its own units by name and state (awaiting deployment, deployed, severely degraded, destroyed), never where a unit is (`delegateOf`). Nothing about the other side | Sends personal and cabinet directives and asks for troops, both of which wait for a chair, and spends tokens on research, which counts at once during a Deliberation (`applyFor`). Neutral characters only send personal directives. |
| Compliance | The whole console and the log | Nothing: the server refuses every change (`RUNS` in `api/_lib.js`), and the console leaves out the controls (`strip` in `js/app.js`). A new control that only changes what is on the screen has to be added to `LOOK` there. |
| Chair | Everything but Admin | Runs the game: phases, units, combat, meters, rulings. Approving a request for troops pays for them and raises them. |
| Administrator | Everything | Also accounts, overrides that skip the rules, backup and restore, starting over. |

A Delegate account plays one character, picked on the Admin page and kept in the game (`links` in `core.js`, account name to character). Which side and
character a delegate acts for always comes from there, never from what their page sends. Starting the game over clears the links.
Accounts saved as `operator` before this are Chairs. `delegate` accounts from the version before the Korean War can sign in, but see nothing until an administrator gives them a character.
Viewer accounts made earlier still sign in and land on the viewer screen; new ones are not offered.
On the Admin card, leaving the username blank tries the password against every Administrator account, so administrators who never had to type one still get in.

## Sessions and security
Passwords are checked on the server with scrypt. A sign-in returns a signed token that the tab keeps in `sessionStorage`, or `localStorage`
when "Keep me signed in" is ticked. It is not an HttpOnly cookie, so the CSP in `vercel.json` is what limits the damage of any XSS:
scripts only from the site's own files (`script-src 'self'`). Keep every script in a `.js` file and every handler in `data-act` /
`addEventListener`, never an inline `<script>` or `onclick=`. All text from the game is escaped (`esc` in `js/ui.js`) before it goes into HTML.
A token lasts 12 hours and is tied to the account's password hash: resetting the password ends its sessions.

## The game, on the server
The whole game is one JSON document under the key `kw:game`. Every change is a POST to `/api/state` with an `op`; `core.js` checks it
against the rules, and the write only lands if nobody else wrote in between (otherwise it is run again on their version), so two chairs
working at once never erase each other. Pages ask for the game every 2.5 seconds with the version they have and get "same" back when
nothing changed. The last 25 changes can be undone; undo keeps only what each change touched. An Undo button names the change it
means, so it is refused, not applied to someone else's work, when another chair has made a newer change. A page ignores an answer
older than the game it already shows, and a button whose action is still on its way ignores more clicks (+/− steppers send a change
the server adds, so every click counts).
"Start the game over" and a restore keep the game they replace under `kw:before-reset`, the last 5, newest first (a game nobody has played is not kept).
The first change after new rules went live keeps the game in its old form there as well (`change` in `api/_game.js`, which every write to the game goes through).

## The Military Resources Booklets
The two KMIDSMUN III HSOC booklets, Communist Pact and United Nations, are the source for units since 26 December 2026. Where they and the site disagreed:
- The booklets win on attack, strength (their "defence"), price, size, mobility, what a type may attack, and the special forces. The numbers are in `KIND` and `POWER` in `core.js`, the special forces in `api/_booklet.js`, and the tests named "booklets" hold them. They are used as printed, also where they look odd: anti-aircraft guns cost twice as much as anti-air artillery and hit less, gunboats cost more than frigates, tanks are slower than infantry. Chairs can change attack, strength, range and price on Forces.
- Mobility is km a turn over hills. It used to be points of 20 km.
- What the booklets leave out stays as it was: terrain, rivers, attack ranges, how well a type does against another, transport spaces, a ship's built-in anti-air, 10 units a turn. Landing craft and electronic warfare planes are not in the booklets and stay, as house units.
- A submarine cannot be attacked while submerged. It is submerged until it attacks or a chair brings it up, and goes down again at the next Deliberation. Anti-air and fighters hit only planes; bombers hit ground units, ships and surfaced submarines.
- At most 6 special forces a side on the map, specialized ones included (`SF_MAX`). Only an administrator can go past it.
- Special forces: a unit takes one of its side's 5 specializations, for good (`sf.make`), and uses its ability once (`sf.use`), from Deliberation 1 on. House rules where a booklet is silent: "one round" is the rest of this turn when used in a Deliberation, otherwise through the next turn (`roundEnd`); an ability without a distance works anywhere. A certain sabotage or assassination still needs an approved directive and its tokens, and stays when the unit is lost.
- A specialized unit wears its unit's own emblem on the map and in every list, with its side's colour and shape next to it. Where no emblem could be found (Combat Swimmer, Unit 124, Unit 684) it shows its country's flag with "NAME - AGENCY" under it. The pictures are in `img/sf/`, which one goes with which unit is `logo` in `api/_booklet.js`, and their sources are in `NOTICE.txt`.
- Each booklet is reserved to its own side. Delegates get only theirs, on their page under Booklet; both are visible to chairs and Compliance, and to anyone who can read this repository.
- Games saved before are changed over by `toBooks`: a damaged unit keeps its share of strength, and numbers a chair set by hand stay.

## What the rules say, and where the draft is silent
- Tokens: 120 a side, refilled at the start of every Deliberation; unspent tokens are lost. Every 3 tokens of research add 1 to every later Deliberation, and a side can put in 30 a turn at most. Prices are in `KIND`; chairs can change them on Forces.
- Resupply takes a damaged unit back to full strength for half its price times the strength it lost. It needs an open supply line.
- 10 units a side per turn when bought with tokens. Character abilities and conscription do not count toward the 10. Conscription is free, 20 to 40 militia and infantry at once, at most half of it infantry, once per side in the whole game, costs 10% on the political meter, and needs the entire cabinet (the chair ticks a box). "Set-up" is free placement for the starting positions.
- Directives: delegates send them from their own page, or a chair adds one on the Directives page, personal (one delegate) or cabinet (the whole faction), then approves, rejects, or approves it with changes. The original wording is kept.
- Overt actions are buttons on the Political page: 3 press releases a side per Deliberation (+1% each) and propaganda once (6 tokens; +3% for the own side, or −3% for the other).
- Covert actions (`ACTS` and `covert` in `core.js`) carry out one approved directive, once. The server rolls the 20-sided die, and a chair can add 1 to 3 for a detailed plan. The tokens are gone whether it works or not. A 1 always fails and is found out.
  - Espionage: 10 tokens, needs 8, twice per Deliberation, only from a cabinet directive. Shows enemy troops within 40 km of a place, the other side's tokens, or one of its directives.
  - Sabotage: 14 tokens, needs 10, once per Deliberation. Halves 1 to 3 units within 40 km of each other, closes a port or supply route for the next turn, or takes 20 tokens off the next Deliberation.
  - Assassination: 20 tokens, needs 15, once a day, one character and never a cabinet. The abilities are off for 2 turns and the side loses 10%.
- Characters: a passive ability, an active ability with how often it can be used, and secret win conditions. The site counts the uses; the chairs apply the effects.
- Summits: 2 delegates from each faction at most, 5 to 30 minutes. Approving one starts its clock, which also shows under the top bar.
- Tokens spent during Initial Deliberation are not given back: they count against Deliberation 1, and so do those units against its 10.
- No clock starts by itself. A new game shows 40:00 until a chair presses Start Initial Deliberation, and every later phase starts on its own button.
- Phase changes must be at least 1.5 seconds apart, so a second click cannot skip a phase.
- Combat: every type has an attack and a strength (`POWER` in `core.js`); chairs can change them on Forces, for both sides at once.
  - Damage (`fight`): each unit fires first at what it hits hardest, and what is left of its fire goes to the next target. A hit is attack × matchup (`HITS`) × morale, and morale is the side's political meter. The defenders strike back; one that is destroyed strikes back at half.
  - Attack range (`FIRE`, `fireOf`), agreed with the owner on 26 December 2026, sized for the map and not after the real guns: troops, tanks, landing craft and transports 20 km; destroyers, frigates, gunboats and submarines 30 km; artillery, both kinds of anti-air and a ship's built-in anti-air 40 km; cruisers and battleships 50 km; planes 100 km. A unit only hits what is inside its own range, so one side can hit without being hit back. House rules on top: a plane that attacked has flown to its target, so whatever covers the target can hit it back; guns are only safe behind troops the shooter can reach; a ticked unit that can neither hit nor be hit takes no part, and standing next to somebody it cannot hurt (a bomber over a submarine) is not being in range: the estimate says why each unit does nothing; electronic warfare works on anti-air within its range. Chairs change ranges on Forces with the attack and strength (`fire` in the game).
  - Artillery, anti-aircraft guns and anti-air are safe while troops or tanks of their side stand in the battle, except from planes and other guns.
  - Capital ships (carriers, battleships, cruisers) have 2 anti-aircraft guns built in and light ships 1 (`flak`), used only against planes. A carrier has no attack besides that: it carries planes, and they fight. Electronic warfare planes halve the other side's anti-air.
  - Rules of the owner, 26 December 2026: on the ground only anti-air artillery and anti-aircraft guns hit planes (ships and fighters still do), and they hit nothing else. Close air support flies low: each time it attacks or strikes back, it loses 10% of the attack of the strongest unit it hit (`CAS_FIRE`), whatever that unit's morale. Several targets do not add up, and anti-air comes on top.
  - What is on board a destroyed transport of any kind is lost with it (`bury`), planes that fight from a carrier too. Taking a transport out by hand (Remove) is no loss: its units stay.
  - Planes need no ground units or ships next to them: a bomber can strike alone. The older limit (no more planes than ground units and ships) was taken out on 26 December 2026 at the owner's word.
  - A unit at 75% of its strength or less attacks at 80%, at 50% or less at 60%, at 25% or less at 20%, and under 10% not at all.
  - There are no separate battles to open, close or number. One board (`combat` in the game: who is ticked, which side attacks) is always there, the same for every chair, and fighting locks nothing: a ticked unit can be moved, removed or destroyed at any time. "Fight" on the Map ticks the selected units, with enemies within 45 km. Games saved while battles were opened and closed are changed over by `toBoard`.
  - The page only estimates. Nothing changes until a chair presses Apply damage, as often as they like. Destroyed units leave the map at once. Ticking is not logged and not undone; applied damage is both. A tick shows at once and is sent in the background, in order (`ctx.lineup` in `js/app.js`). Apply damage and a meter change carry what the chair was looking at (`seen`), and the server refuses them if another chair changed it meanwhile. The meters stay as they are.
  - Destroyed units are listed at the bottom of Forces, where Bring back returns one at a tenth of its strength, to be placed again.
- Political meter: starts at 80%. Chairs change it on the Political page, one side or both in one step, with a reason that only they see. The viewer screen asks every 5 seconds, while it is on show, and draws the meters as sliders of its own (`side` in `js/viewer.js`). Vercel's network answers for 2 seconds from its own copy, so a full room costs hardly more than one viewer. Taking a city and a surrender move the meters too, once a chair confirms them. Under 50% a side raises 5 units a turn instead of 10 and its personal directives roll 2 lower (`LOW`; a house rule, the rules only say that a low meter hurts both). Below 15% a red banner lets a chair declare the collapse: the other side wins and the clock stops. It can be taken back.
- Losses (`losses` in `core.js`) are counted in people and machines, not units: everything in a destroyed unit, and the share of strength missing from the ones still in the field. A unit a chair removes from the game is no loss.
- Starting forces and characters are not in the draft: nothing is there until the chairs set it up.
- Movement: each type has its km a turn from the booklets (`mob` in `KIND`), and the terrain decides how far that goes (`trip`, `area`, `PACE` in `core.js`). Anti-air does not move. Before Deliberation 1 placement is free, except on ground closed to the unit. An administrator is asked and can set the limits aside. House rules, set on 26 December 2026 when the owner asked for terrain:
  - What 1 km costs: plains 0.8, hills 1; mountains 1.5 for troops, 2 for vehicles and guns, 1 for special forces; high peaks (from 1,200 m) 2 for troops, 1.25 for special forces, closed to vehicles and guns, which only a helicopter can put there. Crossing one of the big rivers on the map costs 10 km. Outside Korea the land counts as hills.
  - Troops do not cross the sea on their own, only straits one square (about 5 km) wide, at double cost. Ships stay on the water and sail around the coast. Planes fly straight over everything.
  - A unit takes the cheapest way by itself, around mountains if that is quicker, and takes enemy ground along that way. The way is found on the 5 km grid of `LAND`, with the kinds of ground in `TERRAIN` and the river crossings in `FORDS`; both are made from `js/geo.js` by `scripts/terrain.js`.
  - The map outlines what the picked unit can still reach (a circle for planes). Layers, then Terrain, colours the map by kind of ground.
- Transport: every transport has spaces, and a type takes one or more of them (`hold` in `KIND`, `sizeIn`). The owner's numbers, 26 December 2026: a carrier has 20 spaces, and a transport helicopter takes 2, a fighter or close air support 4, a bomber 8, a transport plane 12. A transport plane carries 4 units of troops, or 1 of tanks, or 1 of artillery; a transport helicopter 2 of troops, or 1 of tanks, or 1 of artillery. Mechanized infantry counts as troops. House rules: an electronic warfare plane takes 4 spaces, as a fighter does, and a landing craft carries 5 land units of any type. A transport loaded under the older limits keeps what it has, but takes nobody else while it is over. Units get on and off within 30 km, and what is on board goes along. Land units on board do not fight; planes on a carrier do. A new transport asks right away, in a pop-up on Forces, what it carries: new units, raised at the usual price and limit, or ones already there (Load, on its line, opens it again). A transport that is not on the map yet takes only units that are not either, and is placed together with them.
- Cities and supply are house rules, agreed with the owner on 22 December 2026, because the draft has none. `survey` in `core.js` runs at the start of every Reaction and only lists what it found (`check`); a chair confirms or leaves each one on the Map page, under Ground. Taking a city needs a land unit within 15 km and no defending land unit for two Reactions in a row, and moves the meters 5 and 3 (10 and 5 for Seoul and Pyongyang). Units cut off from supply are held in place, then attack at half, then surrender. Chairs can also hand a city over by hand.
- The ground is held cell by cell (5 km) in `ground`, and nobody draws a front line: `claim` in `core.js` runs when a land unit moves and gives its side what it enters (a unit it only drives past keeps the 8 km around it), `sweep` clears closed-off patches with nobody on them, and the map draws the result (`js/ground.js`). Red and blue are the side that holds the ground, yellow is contested, the thick line is the front and the dashed one the 38th parallel. The "Paint ground" tool lets a chair correct it. Destroyed units hold and contest nothing. Being cut off means having no way back to supply over ground of one's own side.
- Provinces are those of June 1950, put together from today's borders, so their edges are approximate where borders moved since.
- Units have a name and a type, one unit per record, under **Communist Pact** or **United Nations Joint Task Force**. There are no countries. A new unit has no position: it waits in the panel on the right of the Map page until a chair ticks it and clicks the map, or drags it there. Several put down together line up about 10 km apart. A group that is moved keeps its shape, except that troops stay on land when the group goes to land, and ships always stay on the water or in a port.
- Every unit has a marker of its own on the map, moved aside a little where it would cover another; only more than eight of one side and type in one place share a marker with a count. Select units by clicking them in the list beside the map, or on the map with "Select units" on (or with Shift held). The list stays open and its foot has what they can do together: move, or fight. A plain click on the map opens one unit. The All, Pact and UN buttons shorten the list only: the map always shows every unit, unless the Units layer is off, and then it says so. A unit let go outside the map stays where it was.

## Vercel setup (once)
1. Project → Storage → add a **Neon Postgres** database (Marketplace). It injects `DATABASE_URL`.
2. Project → Settings → Environment Variables: add `SESSION_SECRET` = a long random string (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
3. `vercel env pull .env.local`, then create the accounts in the production database:
   ```
   npm run account -- admin <password> admin
   npm run account -- backroom <password> chair
   ```
   Run the same command again to reset a password. Passwords must be at least 10 characters; very common ones, a single repeated
   character, or one containing the username are refused (here and on the Admin page).

## Local development
`npm run dev` serves the site and the API on http://localhost:5173 using a file store in `.data/` (git-ignored, not deployed).
Seed local accounts with the same `npm run account` command when no `.env.local` is present.
`DEV_DB_LATENCY=15 npm run dev` delays every local database call by up to 15 ms, like a network database does.
`npm test` runs the rule tests in `test/`.

## The map
`scripts/map.py` makes the relief pictures (`img/map-*.jpg`, `img/relief/`), the shapes in `js/geo.js` and the land grid in `core.js` (`LAND`); `scripts/terrain.js` then makes `TERRAIN` and `FORDS`. It is only needed again to change them.
Borders, rivers and lakes: © OpenStreetMap contributors and Overture Maps Foundation, ODbL. Heights: Terrain Tiles on AWS (Mapzen; SRTM, GMTED2010, ETOPO1).

## Design
The look and the UI rules are in `.ux-profile.md`. The approved screens are on the design canvas the owner keeps.

## Limits
Vercel's Hobby plan deploys at most 12 serverless functions, and every file in `api/` that does not start with `_` is one. There are 7 now
(accounts, delegate, login, me, state, status, viewer). To add a route, fold it into an existing file or put shared code in a `_` file; past 12 the deployment fails to build.
Forty wrong passwords from one address (a whole room can share one wifi address, so this is generous), or ten against one account from one address, lock sign-in for that address for 15 minutes.
Sixty wrong passwords against one account from all addresses combined lock that account for 15 minutes (a brute-force ceiling), but only for
addresses the account has never signed in from: an address it has signed in from before is still let through (and still held to ten wrong guesses),
so strangers filling the ceiling from many addresses cannot keep the owner, or every administrator at once, out.
An IPv6 address is counted by its /64 network, so one connection cannot start a fresh count by changing address.
Off Vercel the caller's address is the socket address; set `TRUST_PROXY=1` only behind a proxy of your own that sets `X-Forwarded-For`.
