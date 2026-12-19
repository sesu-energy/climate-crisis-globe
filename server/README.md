# The board service of the arcade

Without this service every place of the arcade has a board that lives in one browser. With it, the fifty best lines of a place
are shared by everyone who plays: a name, a total, the stage reached and one line of words.

It is one Cloudflare Worker (`worker.js`) over one D1 database (`schema.sql`). It is not deployed yet: deploying it needs the
owner's own Cloudflare login.

## What it does

| | |
|---|---|
| `GET /b/<place>` | the fifty best lines of a place, kept at Cloudflare's edge for a minute |
| `POST /b/<place>` | a player's line `{ n, s, g, m, key }`; written only when it is better than the line kept under that name (or carries new words), and only when it would stand among the fifty best |
| `DELETE /b/<place>/<name>` | with the header `x-admin: <ADMIN_KEY>`: takes a line off a board |

To keep the load light the page reads a board at most once a minute, and sends a line only when a run has ended, when it is
better than the last one sent, and when it could stand among the fifty best. On Cloudflare's free plan (December 2026: 100,000
Worker requests a day; D1 with 5 million rows read and 100,000 rows written a day) a write costs two rows, so the free plan
carries some tens of thousands of new lines a day.

## What it cannot do

- The page reckons a score itself, so a board cannot be made proof against a player who alters the page. The service refuses
  what is plainly impossible (more than a ladder can bring by that stage), what is rude (a short list of words, and any the
  keeper adds in `BLOCK`), and what comes too fast (200 writes a day from one address).
- A name on a board belongs to the browser that wrote it first: the browser keeps a random key and the service a hash of it.
  Nobody checks that an Instagram name is the player's own, and a player who clears the browser's data cannot write under the
  old name on the boards where it stands.
- No address of a visitor is kept. The daily count of writes is held under a hash, salted once the keeper has set `SALT`, and
  deleted after two days.

## Deploying it

The database exists already (ccg-arcade, in the owner's Cloudflare account, with the tables of `schema.sql`; its id is in
`wrangler.toml`). What is left is the Worker itself:

```sh
npm install -g wrangler
wrangler login                                   # the owner's own Cloudflare account
cd server
wrangler deploy                                  # prints the address, https://ccg-arcade.<account>.workers.dev
wrangler secret put SALT                         # a long random text; set it before the site sends visitors here
wrangler secret put ADMIN_KEY                    # optional: a long random text, needed to take a line off a board
```

The service runs without either secret. `SALT` only salts the daily counts and can be set or changed at any time; names on the
boards do not depend on it. Without `ADMIN_KEY` nothing can be taken off through the service (the keeper can still delete a row
in the database).

Then put that address in `src/app.js` (`ARC_API`), build and publish the site. A route such as `arcade.sesu.ai` can be set
in the Cloudflare dashboard instead of the workers.dev address. Since names and lines written by visitors are then shown to
everyone, the site should say so where the board asks for them (it does) and in its notes on data.

Taking a line off a board:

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
