# Current Delivery Handoff

## Authority

Jira project `IG` is the authoritative delivery backlog. This file is a local handoff summary only; it does not replace Jira status, priority, assignment, hierarchy or acceptance criteria. Requirements and architecture are authoritative under `docs/` as described in `AGENTS.md`.

Jira project: <https://appitometechnologies.atlassian.net/jira/software/projects/IG>

**Compressed 2026-10-15.** The full execution history up to this date (per-issue logs, files changed, verification detail) is preserved verbatim at `archive/backlog-2026-10-15.md`. The earlier pre-2026-09-09 history is at `archive/backlog-2026-09-09.md`. Jira issue comments and git commit messages are the record of *what happened and why*; this file only tracks current state, open decisions and standing lessons.

## Six more invoice templates (2026-12-20, Claude)

- User asked for more templates, in the styles offered by invoicehome.com. Original designs, no artwork copied. No Jira issue; no Jira changes.
- Added Bold, Grid, Bookends, Masthead, Margin and Typewriter (12 in total): screen preview, PDF, thumbnails and migration `AddMoreInvoiceTemplates` (**run `dotnet ef database update`**; already applied to the local database).
- Verification: backend Release build 0 warnings; API 536, Infrastructure 272, Architecture 14 passed; frontend 919/919, type check and ESLint (invoice, templates) passed before a small thumbnail colour fix, after which the invoice and template tests passed 353/353 on a second run (4 failed on the first, run beside the backend tests; cause not captured). All six PDFs rendered and inspected; screen preview checked for Masthead and Grid only.
- Follow-up the same day, on request: four decorative designs (Wave, Heritage, Orbit, Bloom; 16 in total) with original SVG artwork in `documentArt.json` (one copy in the frontend, an identical one embedded in the Documents module; a test fails if they differ), migration `AddDecorativeInvoiceTemplates` (applied locally). API 541, Infrastructure 272, Architecture 14 passed; frontend 922/928 with 6 editor tests timing out under load, then that file 94/94 alone; type check and ESLint passed. All four PDFs inspected; screen preview checked for Heritage and Orbit.
- Classic, Modern and Minimal retired at the user's request (13 templates offered): set inactive, not deleted, so saved documents still resolve them (migration `RetireOriginalTemplates`, applied locally). Studio is now the starting design; a restored draft on a retired one moves to it. The landing page shows Studio, Wave and Heritage, scaled to stop amounts wrapping.
- Verification after retiring: backend 541 + 272 + 14 passed; frontend 929/929; after the landing scale change, type check, ESLint and 31 landing/page tests passed. Landing samples checked in the browser.
- Not deployed.

## Code changes for low-cost hosting (2026-12-19, Claude)

- User chose the cheaper hosting route (part of IG-322): Cloud Run in Sydney, Neon Postgres, a bucket for logos. No Jira changes (the last Jira read was refused: API token access).
- Added: job endpoints `POST /api/v1/jobs/{reminders,recurring-invoices}` with `Jobs:Secret` and `Jobs:RunInProcess`; `GoogleCloudLogoStorage` behind `LogoStorage:Provider`; data protection keys in the database (migration `AddDataProtectionKeys`, **run `dotnet ef database update` before running the new build**); `ForwardedHeaders:ForwardLimit`. Settings are described in `.env.example`; defaults keep the old behaviour except where the keys are stored.
- Login cookie not renamed: Firebase Hosting would also drop the Google sign-in and Stripe state cookies. Use a proxy that passes all cookies (e.g. a Cloudflare Worker) that sends `X-Forwarded-Host`.
- Verification: full backend run 800 passed, 14 skipped, then new in-process job test (Infrastructure 262 passed). On a throwaway Postgres database: migration applied, both job endpoints 204, login survived an API restart. Real-database tests passed after applying the migration to the local database. Google Cloud Storage tested with a fake client only. Frontend unchanged and not retested. Pushed; not deployed.
- Not done: Dockerfiles, the proxy, scheduler and cloud accounts. Before deploying: confirm the proxy hop count, and stop direct access to the Cloud Run URL or a caller can forge their address and dodge the rate limit. Data protection keys are not encrypted at rest in the database.

## Send-email request with a missing recipient list (2026-12-06, Claude)

- User asked to fix the last of the known defects listed in the handoff. No Jira issue; no Jira changes.
- Cause: a request that left out `to` or `cc` (or sent null, or a null address inside the list) reached `InvoiceEmailRequestValidator` as null and threw, giving HTTP 500 on both invoice and estimate send-email. `InvoiceEmailRequest` now turns a missing or null `to`/`cc` into an empty list, so a missing `cc` sends normally and a missing `to` returns 400 "At least one recipient is required." The validator also rejects a blank or null address with 400 ("An email address is blank.").
- Verification: 6 new API cases failed first (all 6 raw-JSON shapes), then 21/21 send-email tests passed; 2 new validator unit tests. Full backend run: 0 failures (Architecture 14, Infrastructure 258 passed/10 skipped, API 516 passed/4 skipped). Backend only; Pushed; not deployed.

## Estimate editors no longer show Amount Due (2026-12-06, Claude)

- Follow-up to the item above, on the user's request. No Jira issue; no Jira changes.
- Estimates have no amount due, but both the New estimate editor and the saved estimate page showed the invoice-only line. Both now pass `showAmountDue={false}` to `InvoiceTotalsSection`.
- Verification: two new tests failed first (`CreateEstimateEditor.test.tsx`, new `EstimateDetail.test.tsx`). ESLint, type check, 911/911 frontend tests and the production build passed. Frontend only; Pushed; not deployed.

## Failed "Mark as Issued" now shows an error (2026-12-06, Claude)

- User asked which open item to fix first; this one. No Jira issue; no Jira changes.
- Cause: `InvoiceDetail.handleMarkIssued` set `saveError`, which only renders when `saveStatus === "error"`, so a failure was silent. It now has its own `issueError` alert beside the action buttons, with a Retry that repeats Mark as Issued (not Save).
- Verification: new test failed first; `InvoiceDetail.test.tsx` 28/28, type check and ESLint on the folder clean. Full frontend suite (909/909), ESLint and production build passed before the push. Frontend only; Pushed; not deployed.

## Reminders button, Sent status, cancelled amount due, money and date formats (2026-12-01, Claude)

- User request: fix the Reminders button; a sent invoice staying Draft (the user had found this too); a cancelled invoice showing Amount Due; make money and date formats consistent. No Jira issue; no Jira changes.
- Reminders: "Initialize Default Rules" returned 401 to everyone. The service now checks business access itself (another account gets 404). Switched-off rules stay listed so they can be switched back on. **Reminder emails now go only for invoices that were sent, marked as issued or part-paid**; before, any unpaid draft qualified, which mattered once rules could be created.
- Sent: computed like Overdue from `IssuedAt` (no migration, so invoices already sent show Sent). Applied to lists, detail, dashboard, documents, hosted page, reports and the status filter; the invoice screen updates right after sending. Mark as Issued also shows Sent.
- Cancelled: no Amount Due on the detail page, lists, dashboard, hosted page or credit note picker. Stored figures are unchanged.
- Formats: `AUD 2,387.00` and `26 Nov 2026` through `frontend/app/lib/format.ts` and `Application/Formatting/DisplayFormat.cs` (screens, PDFs, emails, error messages). CSV exports and date inputs unchanged. **Confirmed by the user on 2026-12-01**; FSD sections 113/114 now state these formats in place of locale dates and currency symbols.
- Also fixed on the way: amounts, status labels and View buttons breaking mid-word in tables.
- Verification: 794 backend tests, 908 frontend tests, type check, lint and build passed (new tests failed first). Checked against local Postgres and in a browser at 1360px and 390px; table layouts also at 1024px and 820px. The full 160-capture audit was not rerun. Not deployed.
- Local API on 5094 now runs this build (scratchpad `api-runtime-status`). The synthetic audit account gained test invoices and the five default rules.
- Still open: reminder emails carry no invoice number or link; reminders cannot be disabled per invoice (FSD section 122); the outstanding and overdue reports still include unsent drafts.

## IG-339 to IG-343: acceptance check and gap fixes (2026-11-30, Claude)

- User request: check these five Subtasks of IG-329 against their criteria (brand restyle, 390px; IG-343 also contrast and accessibility), fix gaps and say which can close. Jira read only; no writes.
- Checked 160 captures at 390px and 1360px with a new synthetic account (every document status, long names, large amounts): no page errors, no horizontal page scroll, no axe colour-contrast failures.
- Fixed: receipts, credit notes and recurring lists showed "nothing yet" when loading failed (now an error with Try again); payment and email history tables could not be scrolled by keyboard; phone field labels were 10 to 11px (now 12px, dashboard included); "BankTransfer" shown as "Bank transfer"; missing headings on record lists and on hosted loading and error states.
- Verification: TypeScript, ESLint on changed files, 883/883 frontend tests (9 new, failed first) and the production build passed. Fixed screens checked in screenshots. **The automated audit re-run on the fixes did not finish** (stopped for low system memory). Frontend only; not deployed.
- Ready to close as restyles: IG-339 to IG-343. Receipts and credit notes have no detail pages, although IG-339 mentions them. No real-device check (IG-332).
- **Found, not fixed:** "Initialize Default Rules" on Reminders always returns 401 (`ReminderRuleEndpoints.InitializeDefaultsAsync` looks up a random rule id to check ownership, and "not found" maps to Unauthorized), so reminder rules cannot be created from the app.
- Needs a product decision: some input borders are below 3:1 contrast. (The Draft status, cancelled amount due and format findings were fixed on 2026-12-01.)
- Also seen: receipts and credit note create forms list invoices of the selected business even with `?businessId=`; report loading and error states drop the page heading.

## IG-344: old product name replaced (2026-11-30, Claude)

- [IG-344](https://appitometechnologies.atlassian.net/browse/IG-344), Subtask of IG-329. Done in Jira on the user's approval (comment 10406). Commit `4057b35` was not pushed at that time.
- Replaced the old name in the password reset email (subject, text, HTML), the business invitation email ("on Invoice Generator"), the default sender name, `.env.example`, README headings and `howtorun.md`. The local untracked `.env` sender-name line was changed too.
- Kept on purpose: code and infrastructure identifiers (`InvoiceApp.*` namespaces and solution, database and container names, the npm package name, the `invoiceGenerator.*` browser-storage keys, which would lose saved drafts), the "Invoice Generator" menu link (the FSD name of the tool, not the product), and requirement documents.
- Verification: 772/772 backend tests (3 wording checks failed first); 44 served page routes contain no old name. Deployed environments that set `Email__FromName` must change it themselves. Not deployed.
- Seen, not changed: `.claude/agents/qa-engineer.md` still calls the app Ledgerly.

## Saving a document could move it to another customer (2026-11-30, Claude)

- User asked to reproduce and fix this. No Jira issue yet; no Jira changes.
- Reproduced through the Save button in the running app: saved invoices and estimates send no customer id, and the server re-matched the first line of Bill To against `BusinessName`. Saving unchanged moved a contact-only customer's document to a new duplicate; renaming the customer, or typing a line above the name, did the same.
- Fixed in the new `Infrastructure/Customers/BillToCustomerResolver.cs`, now shared by invoices and estimates. A saved document keeps its customer while the first line is unchanged, or while the saved name is still in Bill To and the new first line names nobody saved. A typed name also matches the contact name of a customer with no business name.
- Unchanged on purpose, for the user to confirm: replacing the name with an unknown one (including correcting a typo in it) creates a new customer, as creating a document does.
- Verification: 18 new API cases (8 failed first), 770/770 backend tests, and all 8 browser scenarios keep their customer. Local API on 5094 restarted with this build (scratchpad `api-runtime-custfix`).
- **Data repair not done:** documents already moved and duplicate customers created by the old behaviour remain in any database that saw them, and a leftover duplicate can capture a document if its name is typed first. The synthetic local account holds such records from the reproduction.

## Logged-out screen (2026-11-29, Claude)

- User request: logging out left the dashboard on screen. No Jira issue and no Jira changes.
- Logout now replaces the page with the new `/logged-out` screen (confirmation, Sign in again, Go to home page, note that the tab can be closed; noindex). No close-tab button because browsers block scripts from closing a tab the user opened.
- A failed logout (network error or server error) now stays put and says the user is still signed in; before, the response was ignored. A 401 counts as already logged out.
- Verification: TypeScript, ESLint, 874/874 frontend tests and the production build passed. In the running app at 1360px and 390px: failed and successful logout, session ended (401), both links, no overflow or page errors. Frontend only. Pushed 2026-11-30 on the user's request (`68feb5b`, CI passed); not deployed.

## IG-345: recurring schedules can be created from the screen (2026-11-29, Claude)

- [IG-345](https://appitometechnologies.atlassian.net/browse/IG-345), Story, High, no parent, unassigned. Jira writes authorized by the user, both made 2026-11-29: created, then moved To Do → In Progress. No comment added; not moved further.
- The create form now loads customers (archived ones hidden) and, once a customer is picked, only that customer's invoices, all pages. Schedule cards show the customer's name. Loading, empty and retry states added. `listCustomers`, `listInvoices` and `businessRoute` take an optional business id so `?businessId=` links list the right business.
- Why filtered by customer: a generated invoice takes `CustomerId` from the schedule but copies the source invoice's `CustomerSnapshot`. On the user's approval, `RecurringScheduleService.CreateAsync` now also rejects a mismatched pair (HTTP 400). Backend 751/751 passed (the new case failed first). Local API on 5094 restarted with this build (scratchpad `api-runtime-ig345`, same environment as below); a mismatched create returned 400 and a matching one 201, then cancelled.
- On the user's approval, `RecurringInvoiceGenerationService` repeats the check on every run, covering older schedules and a source invoice that later moves to another customer: no invoice or email, a `RecurringGenerationFailure` is recorded, `NextRunDate` stays and retries stop at the existing limit. Backend 752/752 passed (the new case failed first). Local API restarted with it (scratchpad `api-runtime-ig345b`). The synthetic account's seed-made mismatched schedule should record that failure on its 2026-12-03 run.
- Not built: no screen shows generation failures (API only: `RecurringGenerationFailureEndpoints`), so the user of the app is not told a schedule was blocked.
- Moved to Done on 2026-11-30 with a summary comment, on the user's request.
- Related customer reassignment on save: reproduced and fixed on 2026-11-30 (above).
- Verification: TypeScript, ESLint, 869/869 frontend tests (5 new, failed before the fix) and the production build passed. Created and cancelled a far-future schedule in the running app at 1360px and 390px with no errors or overflow. Committed locally; not deployed, not pushed.
- Found, not fixed (pre-existing): a failed schedule-list load shows "No recurring schedules yet."

## Saving a part-paid invoice kept resetting its balance (2026-11-29, Claude)

- User asked to fix the saved invoice's in-form "Amount Due" ignoring payments. Tracing it found the larger defect: `InvoiceService.SaveAsync` stored `AmountDue = Total` on every save, so editing any invoice with payments erased them from the balance (dashboard, reports, hosted page and online-payment amount all read it). No Jira issue yet; no Jira changes.
- Fixed: a save now stores Total minus Amount Paid (FSD section 28) and moves status between PartiallyPaid and Paid; Cancelled stays Cancelled. The form figure subtracts payments too.
- New rule, for the user to confirm: a save that takes the total below the amount paid is rejected ("Remove a payment first"), following FSD section 70's overpayment rejection.
- Verification: 750/750 backend tests (6 new cases failed before the fix), 864/864 frontend tests, TypeScript and ESLint passed. Checked against local Postgres through a temporary API on port 5095 (since stopped). Production build not rerun.
- The local API on 5094 was restarted on the user's request with a Release build of `85bf492`, published to the Claude session scratchpad (temporary; republish after a reboot), content root `backend/src/InvoiceApp.Api`, `ASPNETCORE_ENVIRONMENT=Development` and `Frontend__BaseUrl=http://localhost:3001`. Without that last variable, local email and payment links point to port 3000, which belongs to another project.
- Email investigation: the earlier HTTP 500s came from a test script that omitted `cc`; the app always sends it. Invoice and estimate sends from the UI returned 204. The `InvoiceEmailRequestValidator` missing-`cc`/`to` defect found here is fixed (2026-12-06, below).
- With `Email:Host` blank (as locally), `LoggingEmailSender` only logs, yet the app reports "sent". Production configuration (`IG-321`) must set it.
- **Data repair not done:** invoices saved after a payment under the old code still hold a wrong `AmountDue` until re-saved or corrected (`AmountDue = TotalAmount - AmountPaid`). Check each deployed database. The synthetic local sample INV-2002 was re-saved and is correct. Not deployed, not pushed.

## Saved invoice, estimate editors match New invoice (2026-11-29, Claude)

- User feedback on the rollout below: View invoice and New estimate still did not follow the guidelines (they kept the old stacked editor). Falls under IG-329. No Jira changes.
- New estimate, saved invoice and saved estimate now use the New invoice layout: compact editor card, live preview (Edit/Preview tabs on phones) and folded-away template settings, via new `invoice/create/components/DocumentEditorParts.tsx`. Use it for further document editors. Payments and email history sit below. Save moved from the page heading to the foot of the form.
- Behaviour change: New estimate has the Basic/Advanced switch and starts in Basic (Expiry Date, Reference, Ship To, discounts and notes/terms are under Advanced); a failed save on a hidden field opens Advanced. Saved documents show every field.
- Verification: TypeScript, ESLint, 863/863 frontend tests and the production build passed. 98 route captures at 1360px and 390px showed no page errors or horizontal overflow; save, validation, template and preview states checked in the browser. Not deployed, not pushed.
- (The in-form "Amount Due" found here is fixed above.)

## Full Bevorly component rollout (2026-11-28, Sydney, Claude)

- User request: carry the accepted dashboard, register, record-form and Settings design to every remaining page, form and card. Falls under IG-329 and its To Do Subtasks IG-339 to IG-343. Jira was read (all five unassigned) and not changed.
- Documents, estimates, purchase orders, saved estimate and invoice sections, receipts, credit notes, recurring, reminders, reports, businesses, onboarding, templates, sign-in and password screens, invitations, hosted link states, 404, a new `app/error.tsx`, and all dialogs now use shared components: `WorkspaceCollection`/`Panel`/`Metrics`/`State`, `RecordFormLayout`, new `AuthShell` and `Doodle`, and the shared classes at the end of `app/globals.css`. The shallow `.workspace-polish` layer was removed. Use these for new screens.
- `ConvertToInvoiceDialog` now uses the shared `Dialog`, which adds the missing dialog role, focus trap and Escape. No API, PDF, calculation or business-rule changes.
- Verification: TypeScript, ESLint, 861/861 frontend tests and the production build (41/41 pages) passed on Node 24.18.0 (Engineering Note 48 did not reproduce). Backend untouched and not retested. Playwright captures of 98 route views at 1360px and 390px against a synthetic local account showed no page errors or horizontal overflow; dialogs, create tabs, empty, error and loading states were captured separately.
- Not covered: backend email bodies and PDF documents. Not deployed, not pushed.
- Next: user review on desktop and a physical phone. The Recurring create form defect found here is fixed under IG-345 (above), and the send-email HTTP 500s seen while seeding are explained below it.

## Cross-screen branding pass (2026-11-28, Sydney)

- User-requested combined review under IG-329 (In Progress), covering remaining screens from IG-341 and IG-342 and customer links and frontend copy from IG-343/344. Jira was read but not changed. Retained the accepted dashboard, invoice header, recent Business Profile and Team settings, and existing customer and item forms.
- Extended the shared paper, ink and pastel styling to onboarding, business management, invitations, estimates, purchase orders, receipts, credit notes, recurring schedules, reminders and all report routes. Replaced remaining legacy frontend brand copy and restyled the privacy, terms and not-found pages without changing policy text other than the brand name.
- Hosted invoice and estimate pages now use a minimal Bevorly header and branded merchant, totals, status and action layout. Preserve noindex/nofollow, bearer-link access, download endpoints, payments and estimate decisions. No changes to API, PDFs or business rules.
- Local HTTP smoke check passed all 43 page routes plus the expected 404. Hosted route checks used synthetic invalid tokens to verify the page shells and robots metadata, not customer data. Local API and database were healthy. TypeScript, changed-file lint and 32 focused customer-link/onboarding tests passed. Next: signed-in visual check at desktop and phone widths, including an existing invoice or estimate share link. Backend email branding is separate. No production deployment.

## Settings form branding (2026-11-28, Sydney)

- User-requested Settings-only pass on IG-341 (To Do under IG-329, In Progress, checked 2026-11-28 Sydney). No Jira changes. Onboarding and business management routes are not part of this pass.
- Business Profile and Team now share branded sections, active-page links and notices. Business Profile adds direct section links, a clearer number preview and Save feedback next to the action. Fields, logo upload, invoice defaults, Stripe and team permissions use the existing APIs and rules.
- Settings and logo regressions (35), TypeScript and targeted lint passed. Both local settings routes served the new styles, and the API and local database were healthy. Next: signed-in visual smoke test on desktop and at 390px. Nothing deployed to production.

## Create Invoice workflow follow-up (2026-11-28, Sydney)

- Direct user follow-up to IG-338 (Done, under IG-329 In Progress). Jira read on 2026-11-28 Sydney; no Jira changes. Use the Invoice Home reference for a short billing workflow without redesigning the restored page heading.
- Basic reads as one form: From and Bill To with entry hints, compact number/date/currency, Description/Amount/Tax, Add Item, Total and a clear completion action. Saved lookups, routine row operations, print/review and invoice appearance open on demand. Wide screens retain the live preview beside the form; narrower screens retain Edit/Preview tabs. Saved invoice and estimate screens keep their original shared-component defaults.
- Advanced retains detailed line fields, invoice discount, terms, shipping, references and payment instructions. Basic does not discard them, and output validation reopens Advanced when a hidden value needs attention. No changes to API, calculations, numbering, draft handling or account gating.
- Changed CreateInvoiceEditor and its tests, InvoiceCreation styles, and opt-in shared field, header, line-item and totals presentation. TypeScript, targeted ESLint and invoice-create regressions passed. Local Create Invoice returned 200 and served the simplified form. Next: visual smoke test at desktop and phone widths. No production deployment.

## Invoice template collection (2026-11-28, Sydney)

- [IG-330](https://appitometechnologies.atlassian.net/browse/IG-330), standalone Story, To Do when read. No Jira changes. Studio adds a serif editorial panel, Ledger adds a compact ruled document, and Horizon adds a split header and full-width total. Existing template codes, identifiers and defaults stay in place.
- Template cards, editor and print preview, and the PDF renderer now support the three layouts. The additive template-catalogue migration seeds free catalogue entries with stable IDs. No change to invoice calculations, account gating, numbering, or the existing saved-logo limitation.
- Verified the template migration on the local PostgreSQL database, checked the gallery and editor routes, and visually reviewed the three PDFs produced by the local API.
- Follow-up: smoke-test template selection and printing on a physical phone. Production has not been deployed; apply the additive migration as part of the next approved deployment.

## Dashboard-style invoices, customers and items (2026-11-28, Sydney)

- Scope: IG-329, invoice portions of IG-339 and customer/item portions of IG-340. User approved the dashboard as the visual reference, then requested a shorter invoice filter bar and a deeper redesign of both create forms. Jira was read but not changed.
- The invoice register, customer directory and item catalogue use dashboard-style headings and table surfaces with one semantic table that stacks labelled rows on narrow screens. Invoice Search, Status and Sort remain immediately available; Customer, Date and custom dates live under More filters. URL filters, sorting and paging are retained.
- New Customer and New Item use coloured, numbered form sections and a live preview based on input. Optional customer address, tax and notes can be expanded; item prices and tax accept decimals. Existing create/edit APIs and routes are kept. Saved invoices have dashboard-style totals and a clearer action hierarchy; the signed-in editor gets a branded heading and preserves dashboard navigation and existing document output.
- Final focused regressions (61), targeted lint and all 41 production route builds passed. The live local routes served the compact filter and form styles, and the API database check was healthy.
- Before moving on to other sections, smoke-test the three lists, both create forms, and invoice filters at desktop and phone widths. No backend or production deployment changes. The local app remains running for Hasham's review.


## Signed-in dashboard brand pass (2026-11-28, Sydney)

- IG-329 dashboard only. Reapplied the approved lavender/mint/yellow/pink summary tiles and large Space Mono figures. The four cards label period activity separately from the current balances. Added a lime primary action, paper Recent Invoices section, distinct focusable row links, responsive labelled rows, and branded loading, first-invoice, and retry states.
- Retained all eight recent-invoice columns, per-invoice currency, API calculations, period presets, and routes. Prevented requests for reversed custom dates without relabelling the last valid totals. No backend, other workspace route, data, production or Jira changes.
- Dashboard regressions (19), targeted ESLint, and the production build passed; verified that the dashboard stylesheet and its phone layout rules are included in the generated route. User requested both Windows web servers stopped for this pass. Verify the signed-in desktop and phone layouts during the next smoke test after explicitly restarting the app.


## Interior workspace theme pass (2026-11-27)

- Scope: IG-329 with its interior subtasks IG-339 to IG-342. Read Jira; did not change it. Customer-facing token links under IG-343 and the separate app-name sweep under IG-344 are not covered by this pass.
- Replaced old colours, headings, and page spacing across documents, customers, items, templates, settings, businesses, onboarding, reports, recurring and reminders. Shared workspace styles cover actions, field focus, scrollable financial tables, tabs and state panels. Also treated remaining invoice editor picker controls without changing document preview colours.
- Receipts, credit notes, recurring and reminders now use the main workspace header and footer. Recurring and reminders resolve the selected or default business from normal navigation while preserving explicit deep links. Added regression tests for that resolution. No change to calculations, payment processing, PDFs or the marketing homepage.
- Verification: frontend lint, TypeScript and production build passed. Full frontend run passed 729 tests; 13 files could not start workers under local load, then all passed in a 16-file, 114-test replay. Backend Release passed 741 tests; Debug output was in use by the running dev API. Confirmed the new CSS and representative prerendered route shells.
- Signed-in browser follow-up: using a local synthetic account and draft invoice, checked 12 representative routes at 1440px and 390px, plus mobile onboarding and the 1280px desktop header breakpoint. Verified no page-level horizontal overflow, with populated dashboard, invoice and customer tables scrolling locally on mobile. Recurring and Reminders opened from the mobile menu without a business query parameter. Added spacing to the authenticated desktop header and a branded mobile business switcher; confirmed switching between two local businesses changes the populated invoice list. Header tests (18), TypeScript and targeted lint passed. Real-device QA remains a separate launch check.

## BEVORLY redesign ownership (2026-11-26)

- Reviewed IG-326 through IG-330 and the completed auth/editor subtasks IG-337 and IG-338. No Jira mutations. Retained the existing brand mark, fonts, auth and editor work.
- Redesign: public homepage and real template samples; core workspace layout, navigation, branded surfaces and dashboard attention states; customer-owned invoice preview and PDF hierarchy, tables and totals. Document calculations, payment rules and contract fields are unchanged.
- PDF proof: generated and visually checked a synthetic Bordered invoice from the local Release API. Regression tests cover Banner, Bordered and Plain with long documents. Full backend passed 741 tests. Frontend lint and production build passed. The full frontend run passed 826 tests with three timing-sensitive editor failures; all three passed in an isolated rerun. Local public homepage, dashboard, invoice list/editor and settings returned HTTP 200. Browser extension did not complete the live responsive check.
- Publish scope: source only. A production deployment, live-device QA and go-live checklist are separate. Keep Claude on non-redesign work.

## IG-328 homepage design pass (2026-11-26)

- Scope: go-live Story [IG-328](https://appitometechnologies.atlassian.net/browse/IG-328), no parent reported. Read Jira; it was To Do with no assignee. No Jira changes.
- Applied the approved Playful Professionalism direction to the public homepage: split hero, real editor invoice preview with sample data, quote-to-payment walkthrough, expandable template previews, and matching pricing and FAQ treatments. Kept existing authentication, CTA routes and analytics. Replaced the unconfirmed Pro price with a preview label, not a purchasable plan.
- Changed only homepage composition and landing components/tests. The signed-in dashboard, invoice editor and generated PDFs were not changed. Preserved prior work at 8da5dae.
- Verification: homepage and invoice editor returned HTTP 200 locally; TypeScript passed. Four focused suites (10 tests) and lint for changed frontend areas passed. The earlier full run had 822 passing tests; the two metadata-suite failures were corrected and rechecked in focused tests. Full-repo lint still flags the pre-existing ref assignment in the shared Dialog. Browser automation did not complete rendered desktop/mobile checks.
- Next: review the homepage on desktop and phone, then tackle app screen/PDF branding separately under IG-329/IG-330. Nothing pushed or deployed.

## Current Status (as of 2026-11-22)

Jira was read on 2026-11-22. Writes made that day: 21 go-live Stories created (`IG-316` to `IG-336`) and 4 priority changes to Low.

- Jira project `IG` has **19 non-Done issues** (as of 2026-11-25): the 4 pre-existing items (`IG-211` Epic, `IG-241` Story, `IG-301` and `IG-302` Subtasks, all Low priority and `on-hold`) plus 15 go-live Stories (`IG-320` to `IG-336`, except `IG-324` and `IG-331`). `IG-316`, `IG-317`, `IG-318`, `IG-319`, `IG-324` and `IG-331` are Done. `IG-325` and `IG-345` were moved to Done on 2026-11-30. Everything else is Done in Jira.
- All Done work is committed and pushed. `origin/main` matches local `main` after the 2026-11-22 push. Recent commits this session: Jira keys for the go-live plan, the closure checklist update, the IG-319 regression test, and this handoff update. Earlier Done commits, including `d185391` (IG-246 handoff) and `f5c19e3` (IG-315), are in `main`.
- Verification run 2026-10-14 (this file's author, on the current tree):
  - Frontend: `tsc --noEmit` clean; `vitest run` 820/820 across 106 files.
  - Backend: `dotnet test InvoiceApp.sln`: Architecture 14/14; Infrastructure 242 passed, 10 skipped; API 468 passed, 4 skipped; no failures.
  - Not run in this pass: `npx eslint .` and `npm run build`.
- Working tree clean after `0d2ae22`. `frontend/next-env.d.ts` is a generated Next.js file and is tracked (see `closure.md`).

## Open Jira Work

Priority was set to Low on 2026-11-22 for `IG-211`, `IG-241`, `IG-301` and `IG-302`. The status and code-state columns below are from the 2026-10-14 read.

| Jira | Type | Jira status | Code state (verified 2026-10-14) |
|---|---|---|---|
| `IG-211` | Epic | In Progress | Closes after `IG-241` closes. |
| `IG-241` | Story | In Progress, labelled `on-hold` (2026-10-16) | Parked for a later release. Language work is paused by product decision: do not start language tasks until the label is removed. Criterion 2 (language per account) is decided as per-account. The second language is not chosen. Message catalogue `app/lib/messages/en.ts` (commit `e40debb`) covers the team, invitation and combined-report pages. |
| `IG-301` | Subtask | In Progress, labelled `on-hold` (2026-10-16) | Paused by product decision. Audit done: about 80 of 130 non-test frontend `.tsx` files have hard-coded English (heuristic). Reports area converted (Revenue, Outstanding/Overdue, Revenue by Customer, Tax Summary; `reports.*` keys in `en.ts`). Documents, forms, hosted pages and `lib/*.ts` error strings remain. |
| `IG-302` | Subtask | To Do, labelled `on-hold` (2026-10-16) | Paused by product decision, and blocked. Cannot test language switching until a second language exists. |

## Current Focus / Next Task

**Focus (2026-11-12): go-live with the current feature set.** Second-language work is parked by product decision (see Open Jira Work). The go-live plan is in the next section. Its 21 Jira Stories were created on 2026-11-22 as `IG-316` to `IG-336`.

Exact next steps, in order:

1. **Remaining go-live items, in order.** Closed as Done: `IG-316` (password reset entry point), `IG-317` (Google sign-in entry point and callback), `IG-318` (detail-page Download PDF, already implemented), `IG-319` (date clearing, cannot reproduce). In progress: `IG-325` (Custom frequency removed from the form, local commit `40c8d97`; the move to Done was denied and still needs approval). Still open, and each needs a decision first: `IG-320` (privacy disclosure), `IG-321` (production URL, SMTP provider, HTTPS), `IG-322` (hosting target), `IG-323` (analytics provider), Closed 2026-11-25: `IG-324` (default tax rate kept at 0%). Then the design work: `IG-326` (brand identity), `IG-327` (design system), `IG-328` to `IG-330` (landing page, screens, PDF template).

Language work, parked (resume only after a decision and the `on-hold` label is removed):

1. **Product decision (blocks `IG-302` and closure of `IG-211`):** which second language to add.
2. Language work, when resumed. `IG-301`: convert the documents area (`app/documents/*`), then the forms (`invoice/create`, `recurring`, `credit-notes`, `receipts`, `reminders`, `settings`), then the hosted pages (`i/`, `e/`), then error strings in `app/lib/*.ts`. Keep English output identical so existing tests still match. Then build `IG-302` once a language is chosen.
3. Operational: set `Api:PublicBaseUrl` in each deployment to the public API URL. `appsettings.json` and `InvoiceEmailDispatcher` both default to `http://localhost:5094`, so invoice email open-tracking pixels point nowhere useful in production until it is set.
4. Browser check (not yet done): `/reports/combined`, and the Opened column in invoice email history.
5. Not built: open tracking for estimate emails (`InvoiceEmailLog` covers invoices only).

## Go-Live Plan (proposed 2026-11-12, Jira keys assigned 2026-11-22)

Scope is the current feature set only. Target: go live. Items marked **High** block launch. The Jira scheme has High, Medium and Low priorities; the 21 Stories were created with the priorities below. Stories are unassigned and have no parent epic.

| # | Jira | Summary | Priority | Source |
|---|---|---|---|---|
| 1 | `IG-316` | Password reset: add UI entry point (or hide until ready) | High | IG-195 |
| 2 | `IG-317` | Google sign-in: add UI entry point and callback redirect (or hide) | High | IG-196 |
| 3 | `IG-318` | Invoice detail page: add Download PDF action | High | IG-197 |
| 4 | `IG-319` | Invoice editor: fix Issue/Due date cleared by a header-field edit | High | IG-194 |
| 5 | `IG-320` | Privacy policy and terms pages; disclose the open-tracking pixel | High | Decision in Blockers |
| 6 | `IG-321` | Production config: `Api:PublicBaseUrl`, production SMTP, HTTPS/HSTS | High | Known Gaps / closure.md |
| 7 | `IG-322` | Containerise API and web app (Dockerfiles) and choose a hosting target | High | `infrastructure/docker` has Postgres only |
| 8 | `IG-323` | Choose analytics provider and wire it (replaces console sink) | High | IG-21 |
| 9 | `IG-324` | Decide the default tax rate for new accounts (0% vs FSD 10%) | High | Known Gaps |
| 10 | `IG-325` | Recurring "Custom" frequency: hide the option or implement an interval | High | Known Gaps |
| 11 | `IG-326` | Brand identity: name, logo, colours, typography | High | User request 2026-11-12 |
| 12 | `IG-327` | Design system foundation: font, tokens, shared primitives | High | UI review 2026-11-12 |
| 13 | `IG-328` | Landing page redesign with real product visual | High | UI review |
| 14 | `IG-329` | App screens redesign: auth, dashboard, invoice list, editor, settings; loading/empty/error states | High | UI review |
| 15 | `IG-330` | Invoice PDF template redesign, checked against the on-screen preview | High | UI review |
| 16 | `IG-331` | 404 page, favicon, social-share image | Medium | UI review |
| 17 | `IG-332` | Real-device pass on at least one iOS and one Android device | High | Launch readiness 2026-09-09 |
| 18 | `IG-333` | Screen-reader pass on core flows | High | Launch readiness 2026-09-09 |
| 19 | `IG-334` | Basic load test under concurrent traffic | High | Launch readiness 2026-09-09 |
| 20 | `IG-335` | Backups for Postgres and uploaded logos; error tracking | High | Not yet tracked |
| 21 | `IG-336` | Soft launch with a small group of real users | High | Launch plan |

Moved to **Low** on 2026-11-22: `IG-211` (Epic), `IG-241` (Story), `IG-301` and `IG-302` (Subtasks). They stay `on-hold` for the second language.

## Blockers and Decisions

- **Second language** (see "Language work, parked", step 1). Blocks `IG-302`, `IG-211` and therefore the Epic.
- **Privacy disclosure for open tracking.** Recipients are tracked by a 1x1 pixel (`InvoiceEmailLog.OpenToken`, `FirstOpenedAt`, `OpenCount`). Decide whether the emails or the privacy policy must say so.

## Known Gaps (carried forward, not Jira-tracked here)

- No nav entries for Phase 2 surfaces (estimates, receipts, credit notes, recurring, reports, documents, purchase orders). They are URL-only; the header is at its width limit (Engineering Note 27). Belongs with `IG-198`.
- Credit notes and receipts have no detail page; their rows on `/documents` link to their list.
- `Frontend:Custom` recurring frequency behaves as monthly (`CalculateNextRunDate`). No interval field exists.
- `GET /api/v1/documents` merges per-type results in memory (Engineering Note 46). Needs a DB view or raw `UNION ALL` at tens of thousands of documents per account.
- Purchase order PDF does not show delivery instructions (only the `CustomInstructions` slot, which renders under "Payment Instructions").
- Credit note numbers from before `IG-310` (`CN-{guid}{date}{seq}`) coexist with the new `CN-{yyyyMMdd}-{seq:D3}` format. Old numbers are not migrated, by design.
- A new account's default tax rate is 0%, not the FSD's 10% (Engineering Note 45). Decided 2026-11-25: keep 0%. `docs/FSD.md` (around line 684) still says 10%, so the FSD needs updating (`IG-324`).

## Jira Sync State

Last updated 2026-11-30. Writes on 2026-11-30, on the user's request: `IG-325` In Progress to Done; `IG-345` comment 10405 added and In Progress to Done; `IG-344` comment 10406 added and To Do to Done. Writes on 2026-11-29: `IG-345` created and moved to In Progress. Writes on 2026-11-22: 21 Stories created (`IG-316` to `IG-336`), 4 priority changes to Low (`IG-211`, `IG-241`, `IG-301`, `IG-302`), and `IG-319` closed as Done (cannot reproduce). Writes on 2026-11-24: `IG-316`, `IG-317` and `IG-318` closed as Done (already implemented, checked in the code and, for IG-316 and IG-317, in the browser). `IG-325` moved to In Progress with a correction comment; the move to Done was denied. `IG-331` (404 page, favicon, social-share image) closed as Done after a retry, with commit `78d1e9e` pushed. Re-read Jira before claiming any issue.

## Handoff Rules

Update this file after each meaningful execution. Replace stale current-state information rather than appending a diary.

## Deferred Decisions

Things knowingly left undone, with the condition that should bring them back up. Raise each one
when its trigger fires rather than acting on it unprompted.

- **`main` branch protection — raise when the current Jira set closes out.** `main` requires the
  "Backend build" and "Frontend build" checks (`strict: true`, `enforce_admins: false`), so every
  direct push logs "Bypassed rule violations ... 2 of 2 required status checks are expected". The
  checks only start after the ref moves, so a direct push can never satisfy them; no repo change
  removes the warning. CI is healthy and passes on every push — the gate is cosmetic, not broken.
  The user decided 2026-10-11 to defer this and be reminded once the remaining Jira items are done,
  intending then to implement the checks properly via a PR-based flow rather than removing them.
  Until then: keep pushing to `main` on request, and do not alter branch protection.

## Engineering Notes

Standing lessons and conventions, most still directly actionable, none requiring re-reading old execution history to understand:

**Workflow**
1. **Local-commit-only by default** — commit but do not push to GitHub; the user pushes manually. Verification evidence in Jira comments should cite the local commit hash, not a CI run URL, unless a push just happened.
2. **Standing four-command verification gate before every push**: `cd backend && dotnet test`, `cd frontend && npx eslint .`, `npm test -- --run`, `npm run build`. All four must be clean — skipping `next build` once let a real production-build failure ship unnoticed (fixed 2026-09-03).
3. **Both Claude and Codex work this repo/Jira project concurrently** — claim a Subtask by transitioning To Do → In Progress with a comment before starting; check live Jira status/assignee first to avoid collisions.
4. **Ask before inventing credentials, a provider, or a third-party integration** — this has recurred for Google OAuth (`IG-23`), analytics sink, and the email provider; always surface the decision to the user rather than picking one silently. Relevant again for `IG-206` (Stripe) and `IG-205` (transactional email/hosted-page infra) if picked up.
5. **Empirical end-to-end verification (real browser/curl against a live server) keeps catching real bugs unit tests miss** — always do this for user-facing changes even when automated tests are green, and specifically try invalid/boundary input a well-behaved user wouldn't type.

**Backend architecture**
6. **Layering convention for a new backend feature**: `Application/{Module}/I{UseCase}Service.cs` (interface) → `Infrastructure` (EF Core/Identity implementation) → `Modules.*` (framework-free validation/orchestration) → `Api` (Minimal API endpoint). Test against EF Core InMemory in CI; verify manually against real Postgres for anything InMemory can't prove (concurrency, raw SQL, transactions).
7. **A real Postgres-backed test path exists** (`backend/tests/InvoiceApp.Infrastructure.Tests/Businesses/PostgresAvailabilityFixture.cs`) reusing the `invoiceapp-postgres` docker container (port 5433) — reuse it rather than building a parallel fixture or Testcontainers.
8. **Real server-side file storage exists** (`IBusinessLogoStorage`/`BusinessLogoStorage`, local disk under `App_Data/business-logos`) — reuse this pattern for any future upload surface; it was already audited against FSD's MIME/magic-byte/safe-filename requirements and found compliant.
9. **Password-reset email now supports real SMTP** (`SmtpPasswordResetEmailSender`) alongside the dev-only `LoggingPasswordResetEmailSender` stub — `AddInfrastructureAuthentication` picks whichever based on whether `Email:Host` is configured. Config lives in a gitignored `.env` in `backend/src/InvoiceApp.Api` (copy `.env.example`), loaded via `DotNetEnv` at the top of `Program.cs`, using ASP.NET Core's `__` nesting (`Email__Host` → `Email:Host`). No `.env` present is a silent no-op. Section is named `Email`, not `Smtp`, so it's automatically covered by `SecretsHygieneTests`' guard against committing secrets.
10. **`IHttpContextAccessor` must stay registered** in `AddInfrastructureAuthentication()` — `SignInManager` requires it and nothing else registers it; removing the call breaks `SignInManager` resolution at first use.
11. **`InvoiceApp.Infrastructure.csproj` needs `<FrameworkReference Include="Microsoft.AspNetCore.App" />`** since it uses plain `Microsoft.NET.Sdk`, not `Sdk.Web` — Identity's NuGet packages alone don't pull in `SignInManager`/cookie auth/`Microsoft.AspNetCore.Http`.
12. **Rate limiting covers the 4 auth endpoints plus PDF generation**, all sharing one `RateLimitingOptions.AuthPolicyName` partition keyed by IP only (10 requests/60s/IP, confirmed genuinely firing under rapid automated testing) — a client's auth attempts and PDF-generation attempts share one combined budget. Deliberate, not accidental; revisit if a future endpoint's traffic pattern makes the sharing too aggressive.
13. **`GlobalExceptionHandler` logs the acting user's id (or "anonymous") on every rejected request** (400/401/404/409) — adding a new exception type to its `Map` switch gets this for free.
14. **Logging config has a sharp edge**: a blanket `Microsoft.AspNetCore: Warning` override in `appsettings*.json` silently suppresses any more-specific category (e.g. `Microsoft.AspNetCore.HttpLogging`) unless an explicit override is added too. Separately, `builder.Logging.AddSimpleConsole(options => options.IncludeScopes = true)` is what makes correlation IDs/`BeginScope` visible at all — a different/additional log provider must be confirmed to still surface scopes.
15. **`Frontend:BaseUrl` in `appsettings.json`** (default `http://localhost:3000`) is the backend's config value for the frontend's own origin (used by the Google OAuth callback redirect) — CORS's allowed-origins list in `Program.cs` is still a separate hardcoded string, not yet consolidated onto it.
16. **A server-side OAuth redirect can never read the frontend's own localStorage** — the two-hop pattern (redirect to a small frontend landing page that resolves the real destination client-side) is the fix; reuse it for any future server-initiated redirect needing localStorage-backed state.
17. **Every FSD performance target was verified with 10-100x margin** (`IG-72`) using representative seeded data and a **production** frontend build, not the dev server — reuse that methodology if performance is ever re-verified. No remediation was needed anywhere.
18. **Currency PDFs from the Invoice Detail Page never include the business's saved logo** — deliberate scope boundary matching the anonymous flow's own behavior, not a bug.
19. **When closing a Story or Epic, transition its own Subtasks too** — this was missed twice (2026-09-03, 38 Subtasks; 2026-09-09, 8 more) and only caught by audits/the user checking Jira's List view directly. Double-check subtask status specifically when marking a parent Done.
20. **`main` has branch protection** (Backend build + Frontend build required, no force-push/delete) but `enforce_admins` is off and no PR-review count is required — direct pushes to `main` by an authenticated owner still work; only PR merges are gated.
21. **Never hand-write an EF migration — always `dotnet ef migrations add`.** EF identifies a migration by the `[Migration("...")]` attribute that lives in its generated `.Designer.cs`, so a hand-written `.cs` alone is invisible to EF and leaves `ApplicationDbContextModelSnapshot` stale (the next generated migration then re-creates the same table). `dotnet test` will **not** catch this — tests run on EF Core InMemory, which bypasses migrations entirely (note 6). Generating it also gets `EnsureSchema` and this context's PascalCase→snake_case column mapping right, both of which are easy to miss by hand. Cost a full rollback/regenerate cycle on `IG-289` (2026-10-07).
22. **Check which schema a new table belongs in before adding one.** Schemas here are singular and per-module (`invoice`, `payment`, `business`, `customer`, `estimate`); `invoicing` is an existing Phase-2 inconsistency, not a precedent to copy. `IG-289` initially created a `payments` schema one character off the existing `payment` one — `payment.payments` beside `payments.receipts` is a genuine foot-gun for anyone writing SQL.
23. **A `CountAsync() + 1` document-number sequence races** — two documents created for one business on the same day can silently receive the same number. Back any such sequence with a unique index on (business_id, number) so a loser fails loudly rather than duplicating an accounting number (receipts `IG-289`, purchase orders `IG-291`, credit notes `IG-234` — **all three now have the index**). Two further traps, both hit by purchase orders in `IG-291` and fixed in `IG-292`: (a) **the date used to filter the sequence must be the same date embedded in the number** — counting rows by "today" while numbering by the caller's issue date made every backdated document `PO-{today}-001`, so the second one hit the unique index as an unhandled 500, deterministically rather than only under concurrency; (b) **count-based sequences reuse numbers after a soft delete** — derive the next value from the max sequence already present in the stored numbers instead, so a deleted accounting number is never issued twice. Critically, **EF Core InMemory does not enforce unique indexes**, so `dotnet test` can never prove any of this — it happily inserts the duplicate Postgres rejects. The same blind spot as Note 21's migrations: verify a numbering fix against real Postgres (Note 7's fixture, or a live server), which is how `IG-292`'s fix was actually confirmed rather than by the green suite alone.
24. **A new itemised document type reuses `InvoicePdfDocument` — do not write a bespoke QuestPDF document.** `InvoicePdfRequest` carries per-document-type labels appended last with defaults (`DocumentTypeLabel = "Invoice"`, `CounterpartyLabel = "Bill to"`), so every existing positional caller is unaffected; the service maps its stored entity onto `InvoicePdfRequest` and passes its own labels (`EstimateService` → `"Estimate"`, `PurchaseOrderService` → `"Purchase Order"`/`"Supplier"`). This is what satisfies "reuses the shared document engine and templates", and it gets template customisation for free. `ReceiptPdfDocument` is **not** the precedent to copy — a receipt is not itemised and genuinely needed its own layout. Caveat: the only free-text slot, `CustomInstructions`, renders under a **"Payment Instructions"** heading, so it cannot carry anything else (purchase order delivery instructions are left off the PDF for this reason) without adding a new section.
25. **Architecture-boundary tests (`InvoiceApp.ArchitectureTests`) must be validated against Linux CI, not just a Windows dev machine** — a real cross-platform bug in `ProjectFile.cs` sat undetected for several Subtasks because it only manifested on the Ubuntu runner.

**Frontend**
26. **Keep `CreateInvoiceEditor.tsx` changes narrowly scoped** — 1,000+ lines, 16 extracted components, 15 extracted lib modules, and its own comments explicitly reject a bigger rewrite as disproportionate. Any fix here should be a small, targeted change inside one existing handler, not a restructuring.
27. **`SiteHeader`'s authenticated desktop nav switches on at the `xl` breakpoint (1280px), not `md`** — measured minimum content width was ~1104px for 8 links + account email + Log out; re-measure before assuming `xl` has unlimited headroom if adding nav items.
28. **Any modal must trap Tab/Shift+Tab within its own focusable elements** — pattern (query focusables, wrap at first/last) is duplicated inline per-component (`ConfirmDialog`, `AccountGateModal`), matching this codebase's convention of not extracting small per-component effect logic into a shared hook.
29. **A custom dropdown/autocomplete must never close on blur without checking `event.relatedTarget`** — a plain `onBlur` + `setTimeout` closes the list out from under a keyboard user tabbing onto one of its own option buttons. Check the wrapper's `contains(relatedTarget)` instead, and wire options to `onClick` (fires for mouse and keyboard), not `onMouseDown` alone.
30. **Frontend state lifted to one top-level component means every keystroke anywhere re-renders and re-derives everything** — `CreateInvoiceEditor` memoizes totals (`useMemo` keyed only on what actually feeds the calculation) after an unmemoized version caused test timeouts under CPU load. Watch for the same pattern with any future expensive derived computation.
31. **JS floating-point arithmetic silently breaks naive 2-decimal currency rounding** — `10.555 * 100` in a JS `number` is `1055.4999999999998`, not `1055.5`. A backend `decimal` calculation ported faithfully to TypeScript will look correct in review and be wrong at runtime. Fix: a small documented epsilon before rounding — see `frontend/app/invoice/create/lib/invoiceTotals.ts`'s `round()`.
32. **`vitest.config.ts`'s `testTimeout` is 10000ms**, empirically re-measured (not a guess) — Vitest's 5s default is unreliable once many test files run in parallel under CPU contention on this machine. If a test seems to hang or produce garbled/interleaved text rather than failing cleanly, suspect a leaked fake-timer or the timeout before assuming a logic bug; prefer `user.paste()` over `user.type()` when only the final value matters.
33. **RTL's automatic `afterEach(cleanup)` never self-registers** since `vitest.config.ts` doesn't set `test.globals: true` — `vitest.setup.ts` calls `cleanup()` explicitly; preserve this in any future config change or multi-`it()` files will leak DOM state between tests.
34. **Next.js 16.1.6's root-layout title template doesn't apply to a page's own `title` string** — confirmed genuine framework behavior, not a stale-cache artifact. Set the full title explicitly (e.g. `` `${pageTitle} | BEVORLY` ``) rather than relying on the layout's `template`.
35. **`IG-21` (acquisition analytics) is not truly end-to-end complete** — events (`landing_page_view`, `invoice_editor_start`) are emitted correctly to `ConsoleAnalyticsSink` but nothing durably captures them yet. `setAnalyticsSink()` (`frontend/lib/analytics/track.ts`) is the swap point once a real provider is chosen — raise this if analytics work comes up.

**Local environment**
36. **Postgres runs on host port 5433, not 5432** (`infrastructure/docker/docker-compose.yml`) — this machine has another project's Postgres container on 5432; start with `docker compose -f infrastructure/docker/docker-compose.yml up -d`.
37. **`dotnet-ef` global tool must be at version 8.0.11** (matching this project's EF Core version) — `dotnet tool install --global dotnet-ef --version 8.0.11` in a fresh environment.
38. **Target framework is .NET 8 (SDK 8.0.300), not .NET 10** — two approved .NET 10 install attempts stalled; don't represent the current target as .NET 10 until the SDK is reliably available and the upgrade is actually done.
39. **Real Firefox and WebKit engines are cached locally** (`ms-playwright/firefox-1543`, `ms-playwright/webkit-2359`) alongside Chromium — reuse for cross-browser verification. **WebKit quirk**: `.fill()` doesn't reliably trigger this app's React `onChange` under this build (DOM value sets, React state doesn't) — use `.click()` + `.pressSequentially()` instead. Chromium/Firefox unaffected.
40. **No project skill exists for browser verification** — an ad-hoc Playwright script in a scratch directory (`npm install --no-save playwright@<version>`, plain `.mjs`, `page.goto`/`getByRole`/`.screenshot()`) is the established approach; Chromium is already downloaded locally so `npx playwright install chromium` is a no-op check.
41. **`waitForLoadState("networkidle")` is unreliable in Next.js dev mode** (HMR/websocket activity keeps it from settling) — prefer `page.waitForURL(pattern)` for cross-page checks and a short fixed `waitForTimeout` for same-page state changes.
42. **Tailwind's `uppercase` class is reflected in Playwright's `innerText`** — a `<dt class="uppercase">Supplier</dt>` comes back as `"SUPPLIER"`, so a verification script asserting `innerText.includes("Supplier")` fails against correct markup. Match case-insensitively for any CSS-upper-cased label. Equally, assert "this page never says Customer" against the specific table/article, not `body` — `SiteHeader`'s nav has a "Customers" link that makes a whole-page check always fail. Both produced false failures in `IG-292` before the real behaviour was confirmed correct.
43. **The backend needs `ASPNETCORE_ENVIRONMENT=Development` when started without a launch profile** — the connection string lives only in `appsettings.Development.json`, so `dotnet run --no-launch-profile` dies on startup with "ConnectionStrings:Default is required". Use `ASPNETCORE_ENVIRONMENT=Development dotnet run --no-launch-profile --urls http://localhost:5094`. Migrations are **not** applied at startup, so run `dotnet ef database update` first if a migration has just been added.
44. **Confirm a PID's actual command line before killing it to free a port/lock** (e.g. `Get-CimInstance Win32_Process -Filter 'ProcessId = <pid>'` on Windows) — this machine has had unrelated processes on ports that look like a stale dev-server lock at a glance; a misread has killed the wrong process before. Port 3000 in particular may already be occupied by an unrelated project (Next.js auto-selects the next free port on its own). A second `next dev` against the same repo also fails outright with "Unable to acquire lock at `frontend/generated/dev/lock`" — check for an already-running dev server before starting one.
45. **A freshly registered account's `defaultTaxRate` is `0`, not the FSD's "Australian default: 10% GST"** — that 10% is `DEFAULT_TAX_RATE_PRESET`, which applies to *anonymous* invoice drafts only. Any authenticated create flow resolves the rate from the business profile (`resolveTaxRateDefault`, IG-203), so a brand-new account's first line starts at 0%. A verification script that assumes 10% for a just-registered user reports false failures (four of them in `IG-307`, all of which were the script being wrong, not the form). Either set the profile's rate first or choose the rate explicitly in the form.
46. **EF Core cannot union projections, and cannot filter over one** — two separate limits that both bite any "one list across several tables" query. `a.Select(...).Concat(b.Select(...))` fails with *"Unable to translate set operation after client projection has been applied"*, and there is no shared entity type to `Concat` before projecting when the tables are unrelated. Applying `.Where(row => row.SomeProjectedProperty == x)` to a projected queryable fails too (*"The LINQ expression could not be translated"*). So: push every filter into each source query against **real columns**, then merge the materialised results in memory. Hit twice in `IG-237`; `DocumentListService`'s own doc comment carries the detail.
47. **An enum persisted with `HasConversion<string>()` must never be cast to `int` in a projection** — the column holds `'Draft'`, so Postgres raises `22P02: invalid input syntax for type integer: "Draft"` at read time. Project the enum property itself (EF converts it back), or give each enum its own field when several must share a row shape. The InMemory provider has no column type and passes happily, so `dotnet test` stays green and only a real database shows it — the same trap as Note 23. Both `Invoice.Status` and `Estimate.Status` are string-converted.

**Test environment**
48. **Frontend Vitest setup hooks fail on Node 24.18.0** (the default `node` on this machine). `vitest.setup.ts`'s top-level `afterEach` throws "Vitest failed to find the current suite", so every frontend test file fails, including pure-logic files. Node 24.7.0 at `C:\nvm4w\nodejs\node.exe` passed the editor tests once, then began failing too, even after a clean `npm ci`. Unresolved. Do not treat frontend test results from this machine as verification until this is fixed. Check the Node version first (`node -v`), and if the failure persists, capture a full stack trace before changing config. Note: `npm ci` deletes `node_modules` before it finishes. If it is interrupted by a file lock, rerun it.

## Handoff Update Template

Keep "Current Status"/"Current Focus / Next Task" current as work lands; add new lessons to "Engineering Notes" only if they're non-obvious and durable (not "what I did today" — that belongs in the Jira comment and commit message). Prune a note once it's fully superseded rather than layering a correction on top.

```text
Current Status: <what changed since the last update, in 1-3 bullets>
Current Focus / Next Task: <what's claimed/next, or "nothing claimed">
New Engineering Notes (if any): <non-obvious, durable lessons only>
```
