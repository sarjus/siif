# SIIF

## Database setup

The application stores its data and user accounts in MySQL 8.0.16+. Incubatee
photos are stored on the local filesystem.

1. Create a database using `utf8mb4`, for example:

   ```sql
   CREATE DATABASE siif CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Apply [`mysql_schema.sql`](./mysql_schema.sql) to that database using the MySQL
   client or MySQL Workbench.
3. Copy [`.env.local.example`](./.env.local.example) to `.env.local` and set the
   MySQL connection values and other required service settings. Configure SMTP
   to enable password recovery emails.
4. Install dependencies, create the initial admin account, and start the app:

   ```bash
   npm install
   # Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD in the environment first.
   npm run create-admin
   npm run dev
   ```

The MySQL schema creates a fresh database and default ledger categories. It does
not import or recover application, fee, or user records from the previous
database. Existing users must create accounts or receive new passwords.

For an existing database, apply [`receipt_verification_migration.sql`](./receipt_verification_migration.sql)
before deploying receipt verification. The first download of each existing receipt assigns
its verification code without changing its receipt number.
The admin bootstrap command is only for the first administrator and refuses to
run once an active admin account exists.

To restore a missing incubated company, sign in as admin, open **Applications**,
and choose **Add Company**. Enter the company name, contact person, and login
email; the remaining company details are optional. The app creates an approved
company record and a first-login account together, then emails the temporary
credentials when SMTP is configured. If the email cannot be sent, the admin
screen displays the temporary password once so it can be shared securely. An
existing application or account with that email must be resolved first rather
than creating a duplicate.

On **Fee Management → Monthly Invoices**, an administrator can use **Edit
Amount** to change an individual pending or overdue invoice with no recorded
payments. This changes the issued invoice itself, not the company's fee
configuration or other invoices. Partially paid, paid, and void invoices cannot
be edited this way. Setting an unpaid invoice to zero marks it paid.

Attendance tracking and its biometric-device integration have been removed.
For an existing MySQL installation, back up the database and run
[`remove_attendance_tables.sql`](./remove_attendance_tables.sql) to delete the
attendance records and tables.

Company payment submissions (proof-of-payment uploads and admin verification)
have been removed. For an existing database, back up and run
[`remove_payment_submissions_table.sql`](./remove_payment_submissions_table.sql).

Set `UPLOAD_DIR` to a persistent writable directory in production. Its default
is `uploads`, with photos stored in `uploads/incubatee-photos`. Filesystem
uploads require a persistent disk and are not suitable for ephemeral serverless
instances without a persistent volume.

For an existing database, run
[`workspace_allocations_migration.sql`](./workspace_allocations_migration.sql)
before using **Admin → Workspace Allocation**. Fresh installs already include
the workspace tables in `mysql_schema.sql`.

If a database import omitted `siif_ledger`, use the MySQL command-line client to
apply [`reports_ledger_migration.sql`](./reports_ledger_migration.sql) to the
imported database. The migration creates the table if missing. Import any
historical ledger entries from the original backup separately.

## Build

```bash
npm run build
```
