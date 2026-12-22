# Sky Printing

Independent management system for Sky Printing customer orders, design, production, finished-order storage, fulfillment, stock, purchases, and finance.

## Local setup

1. Copy `.env.example` to `.env` and use an independent database and `NEXTAUTH_SECRET`.
2. Install dependencies: `npm install`
3. Apply the Sky Printing baseline: `npx prisma migrate deploy`
4. Seed system configuration only: `npm run db:seed`
5. Start the app: `npm run dev`

The local development database used during implementation is isolated on port `54329` and is not the original retail database.

Default local administrator after seed:

- Username: `admin`
- Password: value of `SEED_ADMIN_PASSWORD`, or `2456` if unset

Change this password before any shared use.

## Notes

- Official logo, legal address, phone number, brand colors, and customer tax/invoice policy remain configurable and unconfirmed.
- The public website, customer portal, and automated website lead intake are outside the current scope.
- Attachments are stored in `STORAGE_DIR`, outside the public web root.
