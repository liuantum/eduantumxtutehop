# Eduantum company website

The site for **eduantum.online**. It is separate from Tutehop, which runs at tutehop.eduantum.online from `server/`. It has no dependencies and needs Node.js 20 or newer.

```bash
cd eduantum-site
npm run build   # writes the finished site to dist/
npm start       # serves dist/ on http://localhost:3000
npm test        # builds, then checks pages, links and redirects
```

- `src/site.mjs`: company facts (email, address, founder), services, FAQs, learning plans and redirects.
- `src/pages.mjs`: the pages and their text.
- `public/assets/`: styles, script, fonts, logo and images. The logo files are traced from the logo on the previous site.

## Publishing on Hostinger

Take a backup of the current site first. Only the website changes; leave the domain's DNS records alone, because the same domain carries the company email.

- **As a Node.js app** (how the previous site ran): root directory `eduantum-site`, build command `npm run build`, start command `npm start`.
- **As plain files**: run the build and upload everything inside `dist/`, including `.htaccess`, to `public_html`.

The old addresses `/work/`, `/domains/` and `/how-it-works/` redirect to their new pages either way.
