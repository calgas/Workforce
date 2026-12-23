# CALGAS Workforce — attendance, leave and payslips

CALGAS Capacitors (CALGAS Mobility Pvt. Ltd.), Navsari, Gujarat.
Web app: **https://calgas.github.io/Workforce/** · backend: Google Apps Script bound to the `CALGAS_Workforce` Google Sheet.

**Version 14.0 (30 Nov 2026).** Face scanning is gone. Attendance is entered by hand — a day
register for HR, Punch IN / OUT for the gate — or read from the **attendance machine's PDF
report**. The app now uses the same shell as Stock Management, Batch Card Tracker, Orders &
Dispatch and Calgas Tasks: side panel with counts, the Syncing panel, the bell and phone
notifications, forms that close only by Cancel, install and update cards, zoom, dark theme,
Feedback, About and Apps. It keeps its own logins (the `Users` tab).

**Version 15.0 (23 Dec 2026): employee records and documents.** The Personal Information Form
(CMPL/HR/F-06) is kept as data for each employee, with the signed form and their other papers attached.

- **HR / Admin → Employees**: where each form stands, documents out of 9, and a page per person: details by
  section (Aadhaar, PAN, account and UAN masked until the eye is pressed), the form's documents checklist, HR remarks,
  *Print form* (the F-06 layout, filled). *Edit details* shows the scan beside the boxes and follows the section
  being typed. *Attach scanned forms* takes many PDFs at once and matches them to people by file name.
- **Employee → My profile**: *My details* (fill in or correct, declaration, send to HR) and *Documents* (view,
  download, add). Changes wait until HR accepts them, old beside new; files marked *HR only* aren't shown.
- The gate roles see none of it. The page keeps records in memory only, never on the device.

---

## What each role can do

| Role | Overview | Register | Machine PDF, leave, corrections, pay, reports, employees | App logins |
|---|---|---|---|---|
| **Admin** | ✅ | Any day, edit times | ✅ | ✅ |
| **HR** | ✅ | Any day, edit times | ✅ | — |
| **Security-1 / Security-2 / Standby** | ✅ | Today: Punch IN / OUT | History only (no pay figures) | — |
| **Employee** | Own month | — | Own history, own payslip, correction requests | — |

The server works out who is asking from the session — the app never tells it the role — and
pay figures are only ever sent to Admin and HR (and an employee's own payslip).

## Screens

- **Overview** — today's figures (present, in now, leave, late, not marked, corrections waiting),
  days with an IN but no OUT, who is in today, the last 14 days, present by category, the last
  machine import. An employee sees their own month as a calendar and their recent days.
- **Register** (`#/register/yyyy-mm-dd`) — every employee for one day. HR types IN, OUT,
  permission and remarks straight into the list (`930` or `9.30` becomes `09:30`); changes are
  highlighted and kept on the device until **Save** (or **Undo**). **Fill shift times** puts each
  person's shift times into the empty rows. Per row: time now, mark leave, clear the day, their
  month. The gate sees today only, with **IN** / **OUT** beside each person (saved at the
  server's time). Filters: name, category, not marked / in / present / leave.
- **Import machine PDF** — see below.
- **Mark leave** — EL (takes the balance) or LOP, one day or many; Sundays and listed holidays
  are skipped; a calendar shows exactly which days will be marked and the balance after.
- **Corrections** — employees ask HR to correct a day; HR fixes it in the register and marks the
  request done (with a note the employee sees). Both sides are told in the bell.
- **History** — a month or dates, any employees, filter, sortable, CSV.
- **Payslips** — the payroll engine as before (proration, sandwich rule, OT, ESI/PF/VPF/PT
  (Gujarat), year to date), ADV. added on top, print / save as PDF.
- **Reports** — the monthly attendance matrix and the salary report as Excel (ExcelJS, made on the
  device), with the same formulas as 13.x.
- **Employees** — add, edit, remove, paste a list; **Machine ID** for anyone whose User ID on the
  attendance machine isn't their Employee ID.
- **App logins** (Admin) — username, role, email (for password resets), linked employee.
- **My account** — change password. **Feedback**, **Apps**, **About**, **More**.

## Importing the attendance machine's PDF

Export the **Organization-Wise Attendance** report (`rptDtAttendance.pdf`) from the machine's
software and drop it on *Import machine PDF*. It is read on the device (pdf.js, in `vendor/`);
nothing is written until it has been checked.

1. **Read** — each date heading and each person's row: User ID, name (a wrapped name is joined),
   shift, the IN/OUT punches, 1st/2nd half status, late-IN, early-OUT, work hours. The columns
   are found from the heading words, so a slightly different page width still reads.
2. **Check** — the server says what each day would do:
   | | |
   |---|---|
   | **Add** | not in the register yet |
   | **Update** | written by an earlier import, now different |
   | **Fill the blank** | HR's row has the same IN and no OUT (or no IN) |
   | **Same** | nothing to do |
   | **Keep HR's** | HR typed different times — kept unless ticked *Use the machine's* |
   | **On leave — keep** | marked leave in the app |
   | **No punches** | off, absent or leave on the machine — nothing written |
   | **Not matched** | no employee for that machine ID — pick one |
3. **Write** — the days go into `Data` with `Machine · <user>` in *Logged By* and `MACHINE` in
   *Flags*. A run is logged in the `Imports` tab and the other HR users are told.

Rules: the first punch of a day is **IN**, the last is **OUT**; a day with more than two punches
keeps them all in Remarks; a single punch gives an IN with no OUT (it shows under *Needs
attention*). Machine User IDs match an employee by **Machine ID**, then the **same Employee ID**
(`002` = `2`), then the **same name in any order** (*Prasanna Kumar Vanga* = *Vanga Prasanna
Kumar*). A pick made by hand is saved as that employee's Machine ID. Importing the same report
again changes nothing; a newer report for overlapping days updates what the machine wrote before,
but never a day HR edited. Staff With SOT still earn half a day of leave for a 12-hour day.

## Google Sheet

Unchanged from 13.x, plus:

| Tab / column | What |
|---|---|
| `List_of_Empl` column **R `Machine_ID`** | the person's User ID on the attendance machine, when different |
| `Notifications`, `Push_Subs` | the bell and phone notifications |
| `Feedback` | Feedback and bug reports from the app |
| `Imports` | one row per machine import (who, file, dates, added / updated / kept) |

`Data` A–O (Date, Day, Empl ID, Name, Shift, Shift Start, IN, Shift End, OUT, Tot. Hrs, OT Hrs,
Permission, Remarks, Logged By, Flags), `Users` A–E, `Shifts`, `HS`, `OT_Empl`,
`List of Holidays` and `Audit_Log` are as before. Column Q of `List_of_Empl` (13.x face data) is
no longer read or written.

## Set-up and deploy

- **Script Properties**: `APP_SECRET` (sessions; already set). `PUSH_VAPID_PRIVATE` /
  `PUSH_VAPID_PUBLIC` are made by `ADMIN_setupV14`.
- After deploying 14.0, run **`ADMIN_setupV14`** once from the editor: it adds the new tabs and
  the `Machine_ID` heading, makes the push key and installs the 5-minute alert trigger. The
  nightly backup (`setupNightlyBackupTrigger`) is unchanged.
- Deploy: Apps Script → Deploy → Manage deployments → Edit → New version (same URL).
- The page is built from `workforce/web/src` in the private `calgas/apps-backend` repo:
  `python3 workforce/web/build.py VERSION API_URL index.html`.

## Files here

`index.html` (the whole app, built), `sw.js` (service worker: app shell, `vendor/`, fonts and
logo cached; 13.x caches removed), `manifest.json`, `vendor/pdf.min.mjs` +
`vendor/pdf.worker.min.mjs` (pdf.js 4.10, Apache-2.0 — `vendor/pdfjs-LICENSE`), `fonts/`, `logo/`.

## Version history

- **14.0** (30 Nov 2026) — no face scanning; day register; attendance machine PDF import;
  corrections with notifications; Stock-app shell; roles checked on the server; pay figures
  only to Admin / HR.
- **13.1** (Oct 2026) — Montserrat, offline safety. **13** — CALGAS edition (face kiosk, payroll,
  Excel reports).

Designed & developed by Vanga Prasanna Kumar · CALGAS CAPACITORS
