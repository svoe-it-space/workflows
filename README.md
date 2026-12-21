# Shared workflows

`site.yml` checks a student site (links, titles, HTML, leaked keys) and publishes `site/` to
GitHub Pages. Every site calls it from `.github/workflows/publish.yml`, so a change here affects
all sites on their next push.
