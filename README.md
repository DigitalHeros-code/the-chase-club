# The Chase Club — Delhi's Community Running Crew

> Run. Sweat. Connect. Belong.

Next.js site for The Chase Club: free member sign-up, upcoming runs that unlock per person once Club Admin approves their request to join, a public run log, approval-gated club games, and an admin panel.

## Access rules
- **Sign-up is free and instant.** No approval is needed to create an account or sign in.
- **Runs:** an upcoming run's poster and details are public. Tapping **Register** (after a free sign-in) opens the on-site registration form: name, WhatsApp number, Instagram ID, emergency contact, gender, how they heard about us (optional), the liability waiver, and for paid runs the payment screen (from **/admin > Payment Details**) plus a mandatory payment screenshot. There are no Google Forms. Club Admin checks each registration and screenshot in **/admin > Join Requests** and approves it; only then does the server send that person the venue, meet point and map link. Payment screenshots are admin-only (`/api/requests/proof`).
- **Free runs:** leave the price blank in /admin. The form then has no payment step and the card shows "Free".
- **Limited slots:** a run's **Spots** is a hard cap. Everyone sees "N of M spots left". Club Admin can't approve more than M (the server refuses). Once all M are approved, new registrations are closed and anyone still pending shows as *Waitlisted*. Revoking an approved runner frees their spot.
- **Approved runners only (the run pass):** venue, meet point, Maps link, exact map pin (`lat, lng`), reach-by time, activity plan (`06:15 | Warm-up`, one per line), on-ground contact and a runner note. The server strips all of these from `/api/events` unless that person is approved for that run. Approved runners get a **Run pass** button on the card that shows the timings, an embedded Google map with directions, the plan and the contact.
- **Live location on run day:** in /admin > Active Events, **Share live location** sends the admin phone's GPS every ~15 s (`/api/run-location`). Only runners approved for that run can read it; it shows as "Live crew" on their run pass map. Keep the admin page open with the screen on. A position older than 10 minutes is hidden.
- **Emails go only to approved runners:** approving someone emails them the full run pass. **Email approved** in Active Events (`/api/run-notify`) sends an update or reminder with the latest details to that run's approved runners only, in BCC. Pending, waitlisted and rejected people never get a run email.
- **Games:** anyone approved for a run can play. Members can also send a games-only request from the Games page. The game links come from `/api/games` and are only sent to approved members, each with a signed pass that expires after 6 hours.
- **Locking the game app itself:** the game app (a separate project) reads the `#pass=` it is opened with and its server calls `GET https://thechaseclub.in/api/games/verify?pass=...`. It returns `{ valid: true, name, admin }` for approved members and 401 otherwise. Until the game app does this, anyone who knows its address can still open it directly.
- Only the club admin gets the Host (organizer) links; members get Play only.
- Set `GAME_APP_URL` to change where the games live (defaults to the Vercel address).

## Run data
- Everything about runs is managed from **/admin**: post a run with its poster, edit it, or remove it. Posters are shrunk in the browser (about 1350px, under 450 KB), stored under their own key and served from `/api/posters/<id>`.
- A run moves from **Upcoming** to the public **Run Log** automatically 6 hours after its start time (Delhi time). You can also set its status to *Completed* by hand.
- Homepage numbers (runs hosted, upcoming runs) are counted from the run log; nothing is typed in by hand.
- The countdown follows the earliest upcoming run, unless the admin sets a manual "Next Run" override.
- The club's run history up to Nov 2026 lives in `lib/runs.js` (`CLUB_RUNS`) and is seeded into the store once. After that the admin panel owns the list.

## Running locally
```bash
npm install
npm run dev
```
Without Redis env vars, data is stored in `/data/*.json`.

## Deploying (Vercel)
Set the env vars from `.env.local` in the Vercel project, plus a Redis/Upstash integration (`KV_REST_API_URL`, `KV_REST_API_TOKEN`) so data persists across serverless instances.
