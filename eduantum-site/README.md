# Eduantum company website

The site for **eduantum.online**. It is separate from Tutehop, which runs at tutehop.eduantum.online from `server/`. It has no dependencies and needs Node.js 20 or newer.

```bash
cd eduantum-site
npm run build   # writes the finished site to dist/
npm start       # serves dist/ on http://localhost:3000
npm test        # builds, then checks pages, links and redirects
```

- `src/site.mjs`: company facts (email, address, founder), services, kinds of platform, audiences, FAQs, learning plans and redirects.
- `src/pages.mjs`: the pages and their text.
- `src/ui.mjs`: the text logo and the interface pieces used as illustrations.
- `public/assets/`: styles, script, font, photo cutouts, app screens, and the logo mark (`mark.svg`) with the icons made from it. Photos and app screens are copies of the ones in `tutehop-web/img/`.

## Hosting

The site is a **Render Static Site** connected to this repository:

| Setting | Value |
|---|---|
| Root directory | `eduantum-site` |
| Build command | `npm run build` |
| Publish directory | `dist` |

It is separate from the `tutehop-api` service. A static site uses no free instance hours and does not sleep.

The domain's DNS is managed at Hostinger. The same domain carries the company email, so never remove its MX, SPF, DKIM or DMARC records.

`/work/`, `/domains/` and `/how-it-works/` belonged to the previous website and redirect to their new pages. So do the addresses from this site's first version, such as `/ideas/`.
