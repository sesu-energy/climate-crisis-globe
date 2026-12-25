# The board service of the arcade

Without this service every place of the arcade has a board that lives in one browser. With it, the fifty best lines of a place
are shared by everyone who plays: a name, a total, the stage reached and one line of words.

It is one Cloudflare Worker (`worker.js`) over one D1 database (`schema.sql`). Since 19 December 2026 it runs at
`https://ccg-arcade.jazzson.workers.dev` (Worker `ccg-arcade` and database `ccg-arcade` in the owner's Cloudflare account). The
preview page (`/next/`) used it first; the live page has used it since the late evening of the same day. The two pages share
their boards.

## What it does

| | |
|---|---|
| `GET /b/<place>` | the fifty best lines of a place, kept at Cloudflare's edge for a minute |
| `POST /b/<place>` | a player's line `{ n, s, g, m, key }`; written only when it is better than the line kept under that name (or carries new words), and only when it would stand among the fifty best |
| `DELETE /b/<place>/<name>` | with the header `x-admin: <ADMIN_KEY>`: takes a line off a board |
| `POST /own` | with the header `x-admin: <ADMIN_KEY>` and `{ key }`: names the browser that has this key as one of SESU's own (twenty at most) |
| `DELETE /own` | with the header `x-admin: <ADMIN_KEY>`: forgets every browser named so |
| `GET /wx?lat=..&lon=..` | the weather of a point for the hours about now, from MET Norway's Locationforecast; one question a point of the 0.05° grid, the answer kept at Cloudflare's edge until MET Norway's own `Expires` (a minute at least, an hour at most) |

The relay of the weather is there for MET Norway's sake and for the visitors'. MET Norway's terms ask a site with more than a few
visitors to pass its requests through a server of its own that identifies the site and keeps the answers; and with the relay
MET Norway sees this service and not the connection of each visitor. It answers the site's pages only (the same list of
origins as the boards), sends `climate.sesu.ai github.com/sesu-energy/climate-crisis-globe` as its User-Agent, passes on only
the hours from two before now to seven after, rests ten minutes when MET Norway refuses (429 or 403) and one minute when it
cannot be reached, and asks MET Norway at most four times a second and 120 times a minute from one instance. A single address
gets at most 60 new questions in ten minutes; for that count the address is held in memory under a mark made with a salt that
is drawn anew whenever the instance starts, and nowhere else. When the relay answers 503, 429, 403 or 404, or does not answer,
the page reads the global model instead for ten minutes.

To keep the load light the page reads a board at most once a minute, and sends a line only when a run has ended, when it is
better than the last one sent, and when it could stand among the fifty best. On Cloudflare's free plan (December 2026: 100,000
Worker requests a day; D1 with 5 million rows read and 100,000 rows written a day) a write costs two rows, so the free plan
carries some tens of thousands of new lines a day.

## SESU's own name

The page gives [@sesuai0918](https://www.instagram.com/sesuai0918/) as SESU's account, so a line under that name on a board
would read as SESU's word. The service therefore writes that name only for the browsers the keeper has named as SESU's own,
and answers everybody else `409 { "error": "reserved" }` before anything is written or counted. The same holds for every
name that reads like it or holds it: the name is compared in small letters, without dots, lines and other marks, with the
letters of other alphabets that look like the Latin ones turned into those, with `o` read as `0` and `i` and `l` read as `1`
(`alike` and `reserved` in `worker.js`; `OWN_NAMES` is the list of names kept, one at present). So `SESUAI0918`,
`sesu.ai_0918`, `sesuaiO9l8` and `real_sesuai0918` are refused, and `sesu`, `sesuai` and `sesuai0919` are names like any other.

The keeper names a browser in the keeper's view of the page (`?keeper=1`): type the `ADMIN_KEY`, press "LET THIS BROWSER
WRITE AS @sesuai0918". The page sends the arcade's own key of that browser with the `ADMIN_KEY`; the service keeps a hash of
the browser's key in the table `owners`, which it makes itself the first time, and the browser remembers that it was named.
From then on that browser writes under the name like under any other, on every board, and so does every other browser named:
the name belongs to SESU, not to the browser that wrote it first. "FORGET EVERY BROWSER" in the same view empties the list
(for a browser that is lost or given away); lines already written stay until they are taken off. A browser whose data is
cleared has a new key and must be named again.

What this does not do: it does not prove to a visitor that a line under @sesuai0918 is SESU's (the board shows no mark), it
does not look at names already on the boards, and a look-alike that the comparison does not know (a letter of yet another
alphabet, `v` for `u`) still passes. The keeper's view lists every line and takes off what should not stand.

## What it cannot do

- The page reckons a score itself, so a board cannot be made proof against a player who alters the page. The service refuses
  what is plainly impossible (more than a ladder can bring by that stage), what is rude (a short list of words, and any the
  keeper adds in `BLOCK`), and what comes too fast (200 writes a day from one address).
- A name on a board belongs to the browser that wrote it first: the browser keeps a random key and the service a hash of it.
  Nobody checks that an Instagram name is the player's own (one name is kept for SESU, see above), and a player who clears the
  browser's data cannot write under the old name on the boards where it stands.
- No address of a visitor is kept. The daily count of writes is held under a hash, salted once the keeper has set `SALT`, and
  deleted after two days.

## Deploying it

The Worker was first put up through the Cloudflare dashboard: a Worker named `ccg-arcade`, the code of `worker.js` pasted into
its editor, the database bound as `DB`, stored logs turned off. The code that runs was then read back from Cloudflare and
compared with `worker.js`: the same, sign for sign. It was put up again the same way on the evening of 19 December 2026, when
the ladders became ten to twenty stages long (commit 367a5c1: at most twenty stages, and at most 8000 points a stage before
its worth is reckoned in), and read back and compared again. On 25 December 2026 it was put up a third time, with the relay
of the weather (commit c6b88de; Cloudflare's version 561dc43d, after 52089bc0): read back and compared, the same sign for
sign, and then asked from the site for Seoul (an answer of eight hours, the second question served from the edge in a tenth
of a second), for a point that is no place (refused), and for a board (unchanged). That evening it was put up a fourth time,
with the rule that keeps SESU's own name (commit b4f9a5a; Cloudflare's version 60d34909, after 561dc43d): read back and
compared, the same sign for sign, and then asked from the site: a line under @sesuai0918 and under four names that read like
it (refused, the board unchanged), the naming of a browser without the keeper's key and with a wrong one (refused), and the
weather of Seoul (answered). The dashboard's editor indents and completes typed text by itself, which would change the code
on its way in: for the typing its own settings file was given `editor.autoIndent` `none` and the closing of brackets and
quotes `never`, and was emptied again afterwards. `wrangler.toml` states the same settings,
so a later change can go up either way:

```sh
npm install -g wrangler
wrangler login                                   # the owner's own Cloudflare account
cd server
wrangler deploy                                  # https://ccg-arcade.jazzson.workers.dev
wrangler secret put SALT                         # a long random text; set it before the site sends visitors here
wrangler secret put ADMIN_KEY                    # optional: a long random text, needed to take a line off a board
```

The service runs without either secret. The owner set `SALT` on 19 December 2026 (in the dashboard; the repository cannot see
whether a secret is there); and `ADMIN_KEY` on 20 December 2026 (the dashboard lists both as secrets; only the owner knows their values). `SALT` only salts the daily counts and can be set or changed at any time;
names on the boards do not depend on it. Without `ADMIN_KEY` nothing can be taken off through the service (the keeper
can still delete a row in the database).

No logs are stored. Cloudflare's invocation logs keep the headers of every request, and with them visitors' addresses, so they
are off; to look into a fault, the live log view of the dashboard shows requests as they come.

The page takes the address at build time: a public build carries the one written in `build.py` (`BOARDS`), `--api https://...` gives another and `--api none` builds a page without shared boards. A route such as `arcade.sesu.ai` can be set
in the Cloudflare dashboard instead of the workers.dev address. Since names and lines written by visitors are then shown to
everyone, the site should say so where the board asks for them (it does) and in its notes on data.

Taking a line off a board: open the page with `?keeper=1` (the keeper's view, `src/keeper.js`). It reads every board, lists every line, newest first, and
takes off the ones chosen, with the key typed into it; a button tries the key without taking anything off. Or by hand:

```sh
curl -X DELETE -H "x-admin: <ADMIN_KEY>" https://<address>/b/<place>/<name>
```

## Trying it on this machine

```sh
node tests/test_server.js                        # the Worker's own code against SQLite, behind a stand-in for D1
node server/dev.js                               # the same, served at http://127.0.0.1:8787
```

The private build of the page takes the address from `?api=http://127.0.0.1:8787`; the public build does not read it from the
address bar.
