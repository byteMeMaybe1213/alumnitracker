# Alumni Gridiron

A hobby fan site that shows how six schools' alumni are doing in the NFL. The numbers come from [nflverse](https://github.com/nflverse/nflverse-data) (CC-BY 4.0).

## For Josiah

**Live site:** https://bytememaybe1213.github.io/alumnitracker/

Open that link for the home page. The Ohio State dashboard is:

https://bytememaybe1213.github.io/alumnitracker/app.html#/school/ohio-state

The site shows original school roundels, crests and logo-free helmets, plus player initials. ESPN logos and NFL headshots are off unless you add `?logos=official` to a link. Standalone SVG exports of those marks live in `assets/marks/svg/` and are not loaded by the page.

**It updates itself** every Tuesday and Friday at 10:00 AM Eastern Standard Time (11:00 AM when daylight saving time is in effect). That is 3:00 PM UTC. Tuesday is after Monday Night Football stats usually show up. If the new numbers match what is already published, it leaves the site alone.

**To update it yourself:**

1. Open the repository on GitHub.
2. Click the **Actions** tab.
3. Click **Update data and publish site** in the left sidebar.
4. Click **Run workflow**, leave the season as **2026** (or type another year), then click the green **Run workflow** button.
5. Wait until the run shows a green check. Refresh the live site.

**One-time setup, if the site is not live yet:**

1. On GitHub, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Also open **Settings → Actions → General → Workflow permissions** and choose **Read and write permissions**. The Tuesday and Friday job needs that so it can save the new stats file. Then save.

Scheduled updates only run from the `main` branch, after this workflow file is on `main`.

## What's in this folder

- `index.html` is the landing page. `app.html` is the dashboard. `sidebyside.html` shows both color themes.
- `data/data.js` is the stats the pages read. Paths are relative, so the site works at `/alumnitracker/` on GitHub Pages.
- `build_data.py` rebuilds `data/data.js`. It downloads public nflverse files into `--raw` (that folder is not committed). If a download fails or the result looks empty, the script stops with an error and does not replace a good `data/data.js`.

```
pip install pandas pyarrow
python build_data.py --season 2026 --raw raw
```

Counting rules: final school (the most recent one), any school listed, or an exact one-school match.
