# jamesgemayel.com

James Gemayel's portfolio site: hand-written HTML and one stylesheet, hosted on GitHub Pages from the `gh-pages` branch. The custom domain is set in `CNAME`. There is no framework and no build step.

The site was first made in Mobirise and has since been rebuilt by hand. **Do not publish from Mobirise again**: it would overwrite the site.

## Layout

- `index.html`: home page (opening, work index, about, contact)
- `page27.html` (CO-LAB), `page26.html` (research), `design-*.html`, `workshop-*.html`, `algeco.html` and the other `.html` files: one page per project
- `privacy.html`: privacy notice
- `page2.html` to `page25.html`, `educational.html`: redirects kept so old links still work
- `assets/site.css`: every style on the site
- `assets/theme/js/viewer.js`: full-screen image viewer (click any image; arrows, swipe, Esc)
- `assets/theme/js/hires.js`: maps each image to its high-resolution version in `assets/images/full/`
- `assets/images/`: images (`.webp`); `assets/files/`: the CV and other downloads; `assets/fonts/`: Bebas Neue and Archivo

## Adding images to a project

Inside a page's `<div class="jg-gallery">`, add one figure per image:

```html
<figure class="jg-tile" style="--r:1.5"><img src="assets/images/name.webp" alt="What it shows" width="1500" height="1000" loading="lazy"><figcaption><span class="jg-tile__title">Caption</span></figcaption></figure>
```

`--r` is the image's width divided by its height. Rows fill the width automatically without cropping. Commit and push to `gh-pages`; the live site updates within a minute or two.
