# Running Tutehop

## Deployments
`main` deploys to Render only after every GitHub check on the commit passes (`autoDeployTrigger: checksPass` in `render.yaml`). If the Render service is not synced from the blueprint, set it by hand: service → Settings → Auto-Deploy → **After CI Checks Pass**, and make sure `DISABLE_JOBS` is `0`.

The parent and tutor web app is prebuilt. After changing anything in `flutter_app/`, run `./build-tutehop-web.sh` with Flutter 3.50.0 and commit `tutehop-web.tar.gz`.

## Tests
- `npm test`: server, money and concurrency tests. Needs `TEST_DATABASE_URL` (PostgreSQL with PostGIS).
- `npm run test:app`: books, pays for and teaches a class in a real browser. `SHOTS=<folder>` saves screenshots.
- `test/backup.sh`: backs up a database, restores it and compares every table.

## Scheduled jobs
Jobs run once per India date, on the first minute the server is awake that day, so they still run when the free server has slept. A failed job is tried again after 30 minutes.

## Going live with Razorpay
1. Admin console → Settings → Payments: enter the key ID, key secret and a webhook secret of your choice, and switch on online payments.
2. Razorpay dashboard → Webhooks: add the address and the events shown on that same settings page, with the same webhook secret.
3. Pay ₹1 into a parent wallet and check that it appears.

A payment is credited once, whether the app, the webhook or the daily check confirms it first.

## Backups
`ops/backup-workflow.yml` makes an encrypted backup every night, restores it into a scratch database to prove that it works, and keeps it for 30 days. It must live in a separate **private** repository; the file explains the two secrets it needs.

To restore, create a new empty database and run:

    DATABASE_URL=<new database> BACKUP_PASSPHRASE=<passphrase> scripts/restore-db.sh tutehop.dump.gpg

Then set Render's `DATABASE_URL` to the new database. Keep the same `SETTINGS_KEY` in Render: without it, the Razorpay, email and other secrets saved in the admin console can't be read and must be entered again.

For a mistake noticed within 6 hours, Neon's own restore is quicker.

## Uptime
`.github/workflows/uptime.yml` checks both sites every 10 minutes from about 6:30 AM to 11:30 PM India time. If a site is down, it opens a GitHub issue assigned to the repository owner, and closes it when the site is back. The night gap keeps the server within Render's 750 free hours a month.
