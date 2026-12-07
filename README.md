# jamesgemayel.com

James Gemayel's portfolio site. It is plain HTML, CSS and JavaScript, hosted on GitHub Pages from the `gh-pages` branch. The custom domain is set in `CNAME`.

The site was first built in Mobirise. It is now edited directly in this repository. **Do not publish from Mobirise again**: a Mobirise publish would overwrite the fixes made here.

## Layout

- `index.html`: home page
- `page*.html`, `design-*.html`, `workshop-*.html`, and the other `.html` files: one file per page
- `privacy.html`: privacy policy, linked from the contact forms and the cookie notice
- `assets/images/`: all images, mostly `.webp`
- `assets/files/`: the downloadable CV and other files
- `assets/theme`, `assets/bootstrap`, `assets/mobirise`, and so on: styles and scripts shared by every page

## Making changes

1. Edit the page's `.html` file. To add an image, put it in `assets/images/` with a lowercase name made of letters, numbers and dashes (no spaces), then point the page at it, for example `assets/images/my-render-1024x576.webp`.
2. Commit and push to `gh-pages`. The live site updates within a minute or two.

Contact forms send messages through Mobirise's form service (`mobirise.eu`). The encrypted email value in each form tells that service where to deliver messages, so leave it unchanged.
