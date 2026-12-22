# NFL playoff bracket

A playoff bracket for a small group of friends. Plain files, no build step. GitHub Pages hosts the site and Firebase (free Spark plan) stores the brackets.

- `index.html` is the bracket. `admin.html` is for running it. `check.html` tests the database rules.
- Try it with no database: add `?demo=open`, `?demo=early` or `?demo=mid` to the address. The demo admin code is `demo`. The demo admin page walks through a whole mock playoff.

## Set up

### Firebase
1. Go to console.firebase.google.com, choose **Create a project**, and name it. Analytics isn't needed.
2. **Authentication > Get started > Anonymous > Enable.** This is only used to remember which device is the admin's.
3. **Firestore Database > Create database.** Pick a US location and production mode.
4. In Firestore, open the **Rules** tab, replace everything with the contents of `firestore.rules`, and choose **Publish**.
5. In the **Data** tab, start a collection called `secrets`. Give the document the ID `admin` and one field: `code`, type string, set to the admin code you want.
6. **Project settings > Your apps > Web (`</>`).** Register an app, then copy the values inside `firebaseConfig` into `js/config.js`. These values are meant to be public.

### GitHub Pages
**Settings > Pages > Deploy from a branch > main, / (root).**

### Check it
Open `check.html`, enter the admin code, and make sure every line passes.

## Run it
1. When the 14 teams are known, open `admin.html`, set the teams and seeds, check the kickoff time, and open entries.
2. Send friends the main link. Entries close by themselves at kickoff, and everyone's picks appear.
3. Tap winners as games finish. After the Super Bowl, enter the total points for the tiebreaker.

To reach admin from the bracket on a phone, tap the red title five times quickly.

## Seasons and practice
- **Practice round:** `admin.html?practice` and `index.html?practice`. Same database, separate season. Clear it and run it again as often as you like.
- **Next year:** in admin, choose **Start the next season**. The main link switches for everyone, and the old season stays at `index.html?season=2026`.
- **Clear a season:** at the bottom of each admin page. The real one asks you to type the year.

## Scoring
1, 2, 4 and 8 points per correct winner by round. A pick counts if that team won in that round, whoever it played. Ties go to the closest guess of total Super Bowl points, over or under.

Test the scoring with `npm test`. Fonts are Bevan and Archivo Narrow (SIL Open Font License).
