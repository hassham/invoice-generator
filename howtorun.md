# How to Run

Instructions for running Bevorly locally: the database, the backend API and the website. Sections
1 to 4 are all you need. Commands are for PowerShell and start from the repository root.

## Prerequisites

Installed on this machine:

- .NET SDK 8.0.300
- `dotnet-ef` global tool 8.0.11 (`dotnet tool install --global dotnet-ef --version 8.0.11` if missing)
- Docker Desktop (for local Postgres)
- Node.js 24.x, npm 11.x

## 1. Start the database

```
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

Binds Postgres to host port **5433**, not 5432 — deliberate, so it never collides with an
unrelated project's Postgres container that might already be running on this machine.
`appsettings.Development.json` already points at 5433, so no extra configuration is needed.

Check it's up:

```
docker ps --filter "name=invoiceapp-postgres"
```

## 2. Apply database migrations

```
cd backend
dotnet ef database update --project src/InvoiceApp.Infrastructure --startup-project src/InvoiceApp.Api
```

Run this after pulling changes that add a migration; it is safe to re-run. The API will not work
properly against a database that is missing one.

## 3. Run the backend API

In the same terminal (still in `backend/`):

```
dotnet run --project src/InvoiceApp.Api
```

Starts on **http://localhost:5094** (`ASPNETCORE_ENVIRONMENT=Development`, set automatically via
`Properties/launchSettings.json`). The terminal will print the actual bound URL — use that if it
differs.

A browser tab may auto-open to `http://localhost:5094/swagger` — **ignore the 404 there**,
Swagger/OpenAPI isn't wired up in `Program.cs` yet; that's a stale default from the project
template, not a bug. Use the health checks or `curl` below instead.

### Check it's alive

```
curl http://localhost:5094/health/live
curl http://localhost:5094/health/ready
```

Both return JSON like `{"status":"Healthy","checks":[...]}`. `/health/ready` may show `Degraded`
on the very first request after startup (cold DB connection-pool latency) — that's expected, not
a failure; it settles to `Healthy` on subsequent requests.

### Optional: smoke-test the auth API

You don't need this to use the app. The `curl` examples in this and the next section are for Git
Bash, not PowerShell.

All auth endpoints are under `/api/v1/auth`. Session is a cookie, so use `curl`'s cookie jar
(`-c`/`-b`) to carry it between requests:

```
# Register (also signs you in — cookie is saved to cookies.txt)
curl -i -c cookies.txt -X POST http://localhost:5094/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"smoke@example.com","password":"Password1","confirmPassword":"Password1","name":"Smoke Test"}'

# Who am I (should be 200, with your account details)
curl -i -b cookies.txt http://localhost:5094/api/v1/auth/me

# Log out
curl -i -b cookies.txt -X POST http://localhost:5094/api/v1/auth/logout

# /me again (should now be 401, with a "session has expired" message body)
curl -i -b cookies.txt http://localhost:5094/api/v1/auth/me

# Log back in
curl -i -c cookies.txt -X POST http://localhost:5094/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"smoke@example.com","password":"Password1","rememberMe":false}'

# Delete the account (requires current password as confirmation)
curl -i -b cookies.txt -X DELETE http://localhost:5094/api/v1/auth/account \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"Password1"}'

# /me again (should now be 401 — account is deleted)
curl -i -b cookies.txt http://localhost:5094/api/v1/auth/me

# Logging back in with the same credentials should now fail (401, generic "incorrect email or
# password" message — a deleted account's state is never revealed)
curl -i -X POST http://localhost:5094/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"smoke@example.com","password":"Password1","rememberMe":false}'
```

Registering/logging in more than 10 times within 60 seconds from the same client will start
returning `429 Too Many Requests` (rate limiting) — expected, not a bug; wait a minute or use a
different email if you hit it while testing repeatedly.

### Password reset and other emails

Emails are only sent if `Email__Host` and the related settings are filled in in
`backend/src/InvoiceApp.Api/.env` (see `backend/README.md`, "Secrets"). If `Email__Host` is blank,
nothing is sent: the API terminal prints the email details, and for a password reset the token, in a
line containing `log stub only`.

To test the reset flow from the command line:

```
# Register a fresh account to test against (or reuse one from above)
curl -i -c cookies.txt -X POST http://localhost:5094/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"reset-smoke@example.com","password":"Password1","confirmPassword":"Password1","name":"Reset Smoke"}'

# Request a reset — always 200, whether or not the email exists (does not leak account existence)
curl -i -X POST http://localhost:5094/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email":"reset-smoke@example.com"}'

curl -i -X POST http://localhost:5094/api/v1/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email":"someone-who-does-not-exist@example.com"}'
```

With email not set up, copy the token from the API terminal (the long string after
"log stub only): ") and replace `<TOKEN>` below with it exactly (it may contain `/` and `+`):

```
curl -i -X POST http://localhost:5094/api/v1/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"email":"reset-smoke@example.com","token":"<TOKEN>","newPassword":"NewPassword1","confirmPassword":"NewPassword1"}'

# Old password should now be rejected
curl -i -X POST http://localhost:5094/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"reset-smoke@example.com","password":"Password1","rememberMe":false}'

# New password should work
curl -i -X POST http://localhost:5094/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"reset-smoke@example.com","password":"NewPassword1","rememberMe":false}'

# Reusing the same token again should now fail — it's single-use
curl -i -X POST http://localhost:5094/api/v1/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"email":"reset-smoke@example.com","token":"<TOKEN>","newPassword":"AnotherPassword1","confirmPassword":"AnotherPassword1"}'
```

Reset tokens expire after 1 hour — no need to test that manually, it's covered by automated tests.

### Smoke-test Google sign-in

Requires the Google Cloud OAuth Client ID/Secret to already be set locally (`dotnet user-secrets`,
`Authentication:Google:ClientId`/`ClientSecret` — see `backend/README.md`'s Secrets section). This
one needs a real browser, not `curl`, since it involves an actual Google consent screen:

1. With the API and website running, open **http://localhost:3000/login** and use the Google button.
2. Sign in and approve on Google's screen.
3. You should land back in the app, signed in.
4. Sign out and repeat with the same Google account: it should open the same account, not a new one.

If you cancel on Google's consent screen instead of approving, you should land back on
`/api/v1/auth/google/callback?error=remote_failure` with a clean 400 JSON error, not a raw
crash/500.

## 4. Run the website

In a second terminal, from the repository root:

```
cd frontend
npm.cmd install
npm.cmd run dev
```

Open **http://localhost:3000** and sign up at `/signup`.

The website must be on port 3000. If that port is taken, Next.js picks another one and the API then
blocks the website's requests, so free up port 3000 and start it again. The website calls the API at
`http://localhost:5094` unless `NEXT_PUBLIC_API_BASE_URL` says otherwise.

## Stopping everything

```
docker compose -f infrastructure/docker/docker-compose.yml down
```

Run it from the repository root.

(Add `-v` to also delete the database volume, if you want a completely clean slate next time.)
Stop the backend/frontend dev servers with Ctrl+C in their terminals.
