# PheraOS website

The website for PheraOS, a study app for senior high school and university students. It's plain HTML, CSS and JavaScript, with no build step and no dependencies.

## Files

- `index.html`: the landing page, with an interactive preview of the app
- `privacy.html`, `terms.html`, `accessibility.html`: the legal and accessibility pages
- `404.html`: shown for old or mistyped links. It uses addresses starting with `/`, because it can appear at any address.
- `robots.txt`, `sitemap.xml`: help search engines. Add new pages to the sitemap.
- `assets/theme.js`: the 13 colour themes. Loads in `<head>`, without `defer`, so the page never flashes the wrong theme.
- `assets/base.css`: shared tokens and Liquid Glass parts, used by every page and by the preview
- `assets/site.css`, `assets/site.js`: the landing page's layout and behaviour
- `assets/legal.css`: the top bar, reading sheet, footer and print styles for the legal pages
- `assets/forms.js`, `assets/forms.css`: the support box and the beta tester box, on every page
- `assets/preview.css`, `assets/preview-study.css`: the preview's styles
- `assets/preview-core.js`: the preview's navigation, sample data and shared state
- `assets/preview-home.js`, `assets/preview-study.js`: the preview's pages
- `assets/logo.svg`: the logo
- `assets/touch-icon.png`: the logo for phone home screens (180 × 180, square corners because phones round them)
- `assets/share.jpg`: the link preview picture (1200 × 630). X and other apps keep old copies, so give a new picture a new file name and update the `og:image` tag on every page.

## View it locally

From the website folder, run:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765 in your browser.

## How the themes work

- `theme.js` sets CSS variables on `<html>`. Everything on the site takes its colours from those variables, so every theme works.
- The site is dark only, and the default theme is Aurora Sapphire. The app itself also has a light look.
- The text colours for each theme are calculated in code to reach at least 4.5:1 contrast against the background and cards.
- Your theme is saved in your browser's local storage under `phera.theme`. Nothing is sent anywhere. To reset it, clear this website's data in your browser's settings.
- The `theme-color` meta tag is updated for each choice.

## The forms

- `ACCESS_KEY` in `forms.js` decides which inbox gets the messages. It's public by design and doesn't show the address.
- Link to a form with `#support` or `#beta-tester` at the end of the website's address.
- If the form service or what the forms ask for changes, update `privacy.html` too.

## Security policy

Every page starts with a `Content-Security-Policy` tag. It only allows this site's own scripts and one outside address, the form service. So:

- Put scripts in a file in `assets`. A script written inside a page won't run.
- To use another outside service, add its address to the tag on every page.
- GitHub Pages can't send security headers. Stopping other sites from showing this one in a frame needs a host or proxy that can.

## Rules to keep

- No cookies, analytics, trackers, web fonts or CDNs. The only third-party request is sending a form to Web3Forms.
- No personal names, email addresses, local paths or tokens in the code or the text.
- Use the variables in `base.css` and `theme.js` for colour, so all themes work.

## Not legal advice

The legal pages are a starting point, not legal advice. Have them checked by a lawyer before PheraOS is sold. They don't name a legal operator, ABN or postal address yet, and those need to be added by the owner.
