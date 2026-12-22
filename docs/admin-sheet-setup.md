# Kinetic Edu: admin Sheet and form setup (Phase 1)

For the owner. This is a checklist for setting up the Google Forms and the Google Sheet that run Kinetic Edu in Phase 1. There is no backend code in Phase 1. The website collects requests through Google Forms, and you manage everything from one Sheet.

Rules for every form and tab:

- Collect first names or nicknames only. Never ask for a child's last name, birthdate or school name.
- Use the same snake_case field names everywhere (website forms, Google Forms, Formspree, Netlify, and later the portal). Section 6 lists them all.
- Use the business Google account for the Forms and the Sheet, not a personal one.
- Anything marked [PLACEHOLDER] is a decision or value you still need to supply.

---

## 1. What you are setting up

| Piece | What it is | Who sees it |
|---|---|---|
| Form #1 | The public sign-up form. One link, branches into "join the interest list" or "book a trial / reserve a spot" | Public (linked from the website) |
| Form #2 | The family packet: emergency contact, pickup adults, final photo choice, waiver, code of conduct | Private. Link goes only in emails E3 and E4 |
| Form #3 (optional) | Growth-path review, if you prefer a form to an email reply | Private |
| Assessments | Where starting-point results land (see section 5) | You only |
| The Sheet | Nine tabs: Inquiries, Assessments, Roster, Sessions, Attendance, Checkpoints, Payments, Waitlist, Consents | You only |

---

## 2. Create the Sheet

1. In the business Google account, open your existing family-signup Sheet, or create a new one named **Kinetic Edu admin**.
2. Share it with yourself and nobody else for now. Do not use "Anyone with the link".
3. Create the nine tabs from section 3. Put the column names in row 1, exactly as written, and freeze row 1 (View > Freeze > 1 row).
4. Add the dropdown lists (Data > Data validation) where a tab below lists allowed values.
5. Turn on filter views (Data > Create filter view) for the tabs you will sort often.

---

## 3. The nine tabs and their columns (spec 7.10)

Tabs fed by a Form get their first columns from Google. Your own columns sit to the right of them. After you edit a Form, open the tab and check that your own columns were not overwritten or moved.

### Inquiries
Fed by Form #1. It holds both interest-list requests and bookings, told apart by `intent`.

Columns Google writes (one per question, in the order of the form): `timestamp`, `intent` (interest / trial / reserve), `parent_first_name`, `parent_name`, `email`, `phone`, `sms_transactional`, `sms_marketing`, `city`, `child_first_name_1`, `child_age_1`, `child_first_name_2`, `child_age_2`, `child_first_name_3`, `child_age_3`, `child_first_name_4`, `child_age_4`, `interested_in`, `how_heard`, `message`, `program`, `date`, `hour_block`, `rec`, `allergies_notes`, `authorized_pickups`, `photo_consent_level`, `ack_privacy`, `ack_booking`

Your own columns, to the right: `form_type` (interest or booking), `status` (new / contacted / assessed / booked / closed), `last_contacted`, `notes`

Tips: add two filter views, "Interest list" (`intent` = interest) and "Bookings" (`intent` is trial or reserve). Google Forms cannot set a hidden `form_type`, so fill that column with a formula. Because `intent` is the first question, it lands in column B, so `=IF(B2="interest","interest","booking")` works. Allergy and medical notes live in this tab, so keep the Sheet private.

### Assessments
Fed by the starting-point page (section 5).

`assessment_id`, `assessment_type` (quick / full), `assessment_version`, `created_at`, `parent_first_name`, `parent_email`, `city`, `child_first_name`, `child_age`, `krp`, `pep`, `ri`, `pathway`, `suggested_start_level`, `parent_choice_level`, `final_start_level`, `lab_lead_flag`, `suggested_format`, `final_format`, `suggested_hours`, `final_hours`, `days`, `goals`, `interests`, `project_theme`, `recommended_games`, `parent_notes`, `ack_privacy`, `policy_version`

Your own columns: `coaching_notes` (internal only, never shown to a child or parent, written neutrally about what helps), `growth_path_approved` (yes / no), `approved_on`

`assessment_id` is the same short random code that families use as `rec`. Quick results leave `krp`, `pep` and `ri` empty.

### Roster
Typed by you once a family has booked.

`child_first_name`, `child_age`, `parent_name`, `parent_email`, `parent_phone`, `pathway` (little_builders / robot_engineers / cutebot_pro_track), `current_level`, `format`, `hour_block`, `packet_complete` (yes / no), `waiver_signed` (yes / no), `photo_consent_level` (yes / projects_only / no), `allergies_flag` (yes / no), `authorized_pickups`, `rec`, `notes`

Keep the details of any allergy in the booking row or the packet, and use only the flag here, so a printed roster does not carry medical notes.

### Sessions
One row per lab.

`session_id`, `date`, `start_time`, `end_time`, `venue`, `format` (saturday_lab), `capacity`, `booked`, `waitlist_count`, `staff`, `price_label`, `status` (open / full / cancelled)

Capacity is the ratio times the number of staff [PLACEHOLDER: ratio]. Starter row:

| session_id | date | start_time | end_time | venue | format | capacity | price_label |
|---|---|---|---|---|---|---|---|
| PILOT-2026-11-07 | 2026-11-07 | 09:30 | 12:30 | [PLACEHOLDER: venue] | saturday_lab | [PLACEHOLDER: ratio x staff] | Pilot price: $75 per child |

This row comes from your plans. Confirm the date, time and price before you publish. After the pilot, standing Saturday Labs are 2 hours.

### Attendance
One row per child per session. Fill it from the printed sheet.

`session_id`, `child_first_name`, `checked_in_at`, `dropped_off_by`, `checked_out_at`, `picked_up_by`, `pickup_matches_list` (yes / no), `notes`

### Checkpoints
One row per child per checkpoint demo.

`child_first_name`, `level` (1 Build / 2 Code / 3 Sense / 4 Think / 5 Create), `sub_level` (for example 2.1), `checkpoint_date`, `result` (demoed / not yet), `badge`, `notes`

### Payments
Typed by you until a payment tool is connected [PLACEHOLDER: payment tool].

`parent_name`, `child_first_name`, `item`, `amount`, `status` (due / paid / refunded / credit), `date`, `method`, `notes`

For Pilot Day 1 the amount is the pilot price, $75 per child (confirm before use).

### Waitlist
`session_id`, `parent_name`, `email`, `child_first_name`, `position`, `joined_at`, `offered_at`, `expires_at`, `status` (waiting / offered / claimed / expired)

The claim window is [PLACEHOLDER: 24 hours]. Waitlist order is first come, first served [PLACEHOLDER: confirm].

### Consents
One row per consent per family.

`parent_email`, `parent_name`, `consent`, `value`, `timestamp`, `version`, `method`, `signer_name`

| consent | value | when | version holds |
|---|---|---|---|
| `ack_booking` | true / false | Booking | Policy version (privacy page says v1 draft) |
| `ack_privacy` | true / false | Every other form | Policy version |
| `waiver_signed` | true / false | Packet, before the first lab | Waiver document version, plus `signer_name` |
| `photo_consent_level` | yes / projects_only / no | Booking, confirmed in the packet | Policy version. Removal requests are honored within 7 days |
| `sms_transactional` | true / false | Sign-up or packet | Policy version |
| `sms_marketing` | true / false | Sign-up or packet | Policy version |
| `portal_parental_consent` | true / false | Packet, only if the portal exists | Policy version, plus `method` |

---

## 4. Build the Google Forms

### Form #1: the public sign-up form

1. Go to forms.google.com in the business account and create a blank form named **Kinetic Edu: join the list or reserve a spot**.
2. In the form description, paste: "Kinetic Edu offers supplemental STEM enrichment programs. We are not a school and do not provide a child's primary education." Add a line linking to the Privacy & Photo Policy: `https://kineticedu.example/privacy.html` [PLACEHOLDER: use the real domain].
3. Settings: do not restrict responses to your organization (the site embeds the form on wide screens, and families are outside your organization). Turn off response receipts and response editing. Leave "limit to 1 response" off.
4. Set the confirmation message (Settings > Presentation). In Google mode families stay in the form, so `thank-you.html` is not shown. Suggested text: "You're in! Here's what happens next. We will reply within [PLACEHOLDER: response time]. Nothing is charged by this form. Questions? Email [PLACEHOLDER: domain email]."
5. In Responses, link the form to the Sheet (Link to Sheets > Select existing spreadsheet) and rename the new tab **Inquiries**. Then tick "Get email notifications for new responses".
6. Question 1 on its own section: `intent`, multiple choice, required: "Join the interest list" (interest), "Book a trial lab" (trial), "Reserve a spot" (reserve). Use "Go to section based on answer": interest goes to Section 2, trial and reserve go to Section 3. After Section 2, choose "Submit form". Section 3 submits at its end.
7. Add the questions below. The site's Google mode opens your form in a new tab and embeds it on wide screens. It does not copy values from the website into the form, so the form asks for `intent`, `program` and the lab date itself.
8. Send the form once as a test. Then rename the Sheet's header cells to the snake_case names in the tables (Google writes the question titles, which are the human labels).

**Section 2: interest list** (`form_type` = interest)

| Field name | Label shown to the family | Type | Required | Notes |
|---|---|---|---|---|
| `parent_first_name` | Your first name | Short answer | Yes | |
| `email` | Email | Short answer, validation: Email | Yes | |
| `phone` | Phone (optional) | Short answer | No | |
| `sms_transactional` | Text me about this request | Checkbox | No | Never pre-selected |
| `city` | City | Short answer | Yes | |
| `child_first_name_1` | Child's first name or nickname | Short answer | Yes | Help text: "First name or nickname only." |
| `child_age_1` | Child's age | Dropdown, 5 to 15 | Yes | Help text: "Ages 5 to 14. For other ages, we'll check fit and reply." |
| `child_first_name_2` to `_4`, `child_age_2` to `_4` | Another child (optional) | Short answer and dropdown 5 to 15 | No | Up to 4 children. Add them as optional questions |
| `interested_in` | Interested in | Checkboxes | Yes | Saturday Lab, After-School Club (coming soon), Homeschool Workshop (coming soon), Cutebot Pro Track, ages 13 to 14 (coming soon), Host a lab (coming soon), Not sure |
| `how_heard` | How did you hear about us? | Dropdown | Yes | Options are yours, for example a friend, a web search, a flyer, other |
| `message` | Anything you'd like us to know? | Paragraph | No | |
| `ack_privacy` | It's OK to email me about this request. I've read the Privacy & Photo Policy. | Checkbox | Yes | |

**Section 3: book a trial or reserve a spot** (`form_type` = booking; eight main fields, matching spec 7.3)

Summary items first (the website form carries these as hidden fields, the Google form asks for them):

| Field name | Label shown to the family | Type | Required | Notes |
|---|---|---|---|---|
| `program` | Program | Multiple choice | Yes | Only "Saturday Lab" in Phase 1 |
| `date` | Which lab? | Multiple choice | Yes | One option per open lab, for example "Pilot Day 1: Sat Nov 7, 2026, 9:30 am to 12:30 pm PT". Remove the option when the lab is full or past |
| `hour_block` | Hours a week (optional) | Multiple choice | No | 1 hour, 2 hours, 3 to 4 hours, Not sure |
| `rec` | Starting-point code (optional) | Short answer | No | "Paste the code from your starting-point result." Letters, numbers and dashes, 4 to 24 characters |

The eight booking fields:

| # | Field name | Label shown to the family | Type | Required | Notes |
|---|---|---|---|---|---|
| 1 | `parent_name` | Parent or guardian name | Short answer | Yes | Length 2 to 80 characters |
| 2 | `email` | Email | Short answer, validation: Email | Yes | |
| 3 | `phone` | Mobile phone | Short answer | Yes [PLACEHOLDER: or optional] | Used for day-of contact. 10-digit US number, lenient pattern such as `^[0-9()+\-.\s]{10,17}$` |
| 4 | `child_first_name_1` | Child's first name or nickname | Short answer | Yes | Length 1 to 30. Help text: "First name or nickname only." Add optional rows for children 2 to 4 (`child_first_name_2` to `_4`, `child_age_2` to `_4`) |
| 5 | `child_age_1` | Child's age | Dropdown, 5 to 15 | Yes | Help text: "Ages 5 to 14. For other ages, we'll check fit and reply." For a child under 5, choose 5 and tell us the real age when you reply to our email |
| 6 | `allergies_notes` | Allergies or medical notes the lab lead should know | Paragraph | Yes | Length up to 300. "None" is a fine answer. Visible to staff only |
| 7 | `authorized_pickups` | Names of adults who may pick up (besides you) | Short answer | Yes | "Only me" is a fine answer |
| 8 | `photo_consent_level` | Photos and video | Multiple choice, nothing pre-selected | Yes | "With face, first names never" (yes), "Hands and projects only" (projects_only), "No photos or video" (no) |

Then the checkboxes (none pre-selected, and not counted as fields):

| Field name | Label | Required |
|---|---|---|
| `sms_transactional` | Text me reminders and schedule changes | No |
| `sms_marketing` | Text me news about new labs | No |
| `ack_booking` | I understand Kinetic Edu is a supplemental enrichment lab (not a school or my child's primary education), that a participation waiver is signed before the first lab, and I've read the Privacy & Photo Policy. | Yes |

[PLACEHOLDER: your attorney may prefer separate boxes. If so, split `ack_booking` into `ack_enrichment`, `ack_waiver_notice` and `ack_privacy`.]

The Sheet stores the label text that families picked, not the stored value in brackets. Use the brackets as your key when you copy answers into the Roster and Consents tabs.

### Form #2: the family packet (private)

Create a separate form named **Kinetic Edu family packet**. Never link it from the website. Send its link in emails E3 and E4 only. Put its responses in the same Sheet, on a tab you can name **Packet responses**.

| Field name | Label | Type | Required |
|---|---|---|---|
| `parent_email` | Your email (so we can match your booking) | Short answer | Yes |
| `child_first_name` | Child's first name or nickname | Short answer | Yes |
| `emergency_contact_name` | Emergency contact name | Short answer | Yes |
| `emergency_contact_phone` | Emergency contact phone | Short answer | Yes |
| `authorized_pickups` | Adults who may pick up (confirm or edit) | Short answer | Yes |
| `allergies_notes` | Allergies or medical notes (confirm or edit) | Paragraph | Yes |
| `helps_notes` | What helps your kid have a great lab day? | Paragraph | No |
| `photo_consent_level` | Photos and video (final choice) | Multiple choice | Yes |
| `waiver_signed` and `waiver_signer_name` | Participation waiver [PLACEHOLDER: e-sign tool] | Per your tool | Yes |
| `ack_code_of_conduct` | Code of conduct | Checkbox | Yes |
| `portal_parental_consent` | Parent portal consent (only once the portal exists) | Checkbox | Only if used |
| `create_portal_account_now` | Create my parent portal account now (only once the portal exists) | Checkbox | No |

[PLACEHOLDER: e-sign tool for the waiver. Ask your attorney whether a typed name in a Google Form is acceptable, or whether you need a dedicated e-sign tool.]

### Form #3 (optional): growth-path review

Fields: `parent_email`, `child_first_name`, `growth_path_decision` (approve / adjust), `adjustments` (paragraph). A reply to email E6 works just as well.

---

## 5. Assessment results

Send the scored summary fields only, not raw activity answers, because Google Forms cannot take large JSON cleanly (spec 7.11). There are two ways in, and you pick one:

1. **Prefilled Google Form link.** Create a small private Form named **Kinetic Edu assessments** with one short-answer question per column in the Assessments tab (section 3). The page opens a prefilled link, and the parent presses Submit.
2. **`ASSESSMENT_ENDPOINT`.** If you have a small web endpoint that accepts JSON (for example a Google Apps Script web app), paste its address into `ASSESSMENT_ENDPOINT` in `assets/js/main.js` and the page posts the summary there.

Check the comments in `start.html` for which of these it uses, and map its fields to the Assessments columns. Until one is connected, results do not reach you, so families should use the booking or interest form as the way to reach you.

Send the E2 email (starting point and growth path) yourself after each result arrives. Google Forms cannot send it automatically.

---

## 6. Field names: the same in every `FORM_MODE`

`FORM_MODE` in `assets/js/main.js` chooses where the website's forms send data. The field names never change.

| Mode | What the website does | Setup |
|---|---|---|
| `google` (recommended for Phase 1) | Shows a "Open the sign-up form" button (new tab) and, on screens 1024 px wide or more, embeds the form | Build Form #1, paste its link into `GOOGLE_FORM_URL` (section 7) |
| `formspree` | Shows the native forms. They post to `FORMSPREE_ENDPOINT`, then go to `thank-you.html` | Create a Formspree form, paste its address into `FORMSPREE_ENDPOINT`. Field names arrive as listed below |
| `netlify` | Shows the native forms, which post to Netlify and then go to `thank-you.html` | Needs `data-netlify="true"` and `netlify-honeypot="company"` on each form in `index.html`. Check that they are there before you choose this |
| `portal` (Phase 3) | Native forms post to the portal | Not used in Phase 1 |

If `FORM_MODE` is `google` but `GOOGLE_FORM_URL` is empty, the page says plainly that the form is not connected yet.

**Reference list of field names**

| Name | Meaning | Stored values |
|---|---|---|
| `form_type` | Which form | `interest`, `booking` |
| `intent` | What the family wants | `interest`, `trial`, `reserve` |
| `program` | Program | `saturday`, `afterschool`, `homeschool`, `pro-track`, `host` |
| `date` | Lab date | `YYYY-MM-DD` |
| `rec` | Random starting-point code, never a name | 4 to 24 letters, numbers, dashes |
| `hour_block` | Hours a week | `1`, `2`, `3-4` |
| `parent_first_name`, `parent_name` | Parent | text |
| `email`, `phone` | Contact | text |
| `sms_transactional`, `sms_marketing` | Text consents, separate and optional | true / false |
| `city` | City | text |
| `child_first_name_1` to `_4` | Child first name or nickname | text, 1 to 30 characters |
| `child_age_1` to `_4` | Age | `5` to `15` |
| `interested_in` | Interest list choices | `saturday_lab`, `after_school_club`, `homeschool_workshop`, `cutebot_pro_track`, `host_a_lab`, `not_sure` |
| `how_heard`, `message` | Source and note | text |
| `allergies_notes` | Staff-only notes, up to 300 characters | text |
| `authorized_pickups` | Adults who may pick up | text |
| `photo_consent_level` | Photo choice | `yes`, `projects_only`, `no` |
| `ack_privacy`, `ack_booking` | Acknowledgements | true / false |
| `company` | Honeypot, native forms only, must stay empty | empty |

Ages: the age dropdown runs from 5 to 15. For under 5 or over 14, the family sees "We'll check fit and reply."

---

## 7. Paste the Google Form link into the website

1. Open Form #1 in edit mode, click **Send**, choose the link tab, and copy the link. It looks like `https://docs.google.com/forms/d/e/YOUR_FORM_ID/viewform`.
2. Open `assets/js/main.js`. Near the top, under `CONFIG: edit values here`, find:
   ```js
   FORM_MODE: 'google',
   GOOGLE_FORM_URL: '',
   ```
3. Paste the link between the quotes of `GOOGLE_FORM_URL`. Keep `FORM_MODE` as `'google'`:
   ```js
   GOOGLE_FORM_URL: 'https://docs.google.com/forms/d/e/YOUR_FORM_ID/viewform',
   ```
4. Save and upload the site again.
5. Open `index.html#signup`. The "Open the sign-up form" button should appear and open your form. On a wide screen the form also shows inside the page. If you only see the "not connected" message, the link is empty or `FORM_MODE` is not `google`.
6. Do not paste the Form #2 packet link anywhere in the site files.

---

## 8. Sending the emails

The templates are in `emails/` (E1 to E12, plus E2b). They are plain text for you to paste into your email tool. Gmail's templates (Settings > Advanced > Templates) work well for one-off sends. Replace each `{{field}}` by hand from the Sheet, resolve every [PLACEHOLDER], and delete the owner notes at the bottom.

| Merge field group | Where the value comes from |
|---|---|
| `parent_first_name`, `parent_name`, `children_summary`, `child_first_name`, `child_first_name_1`, `interested_in`, `authorized_pickups`, `photo_consent_label` | Inquiries, Roster |
| `rec`, `pathway`, `level_number`, `level_name`, `growth_path_summary`, `suggested_format`, `suggested_hours`, `project_theme`, `assessment_basis` | Assessments |
| `session_name`, `session_date`, `session_time`, `weekday`, `venue`, `new_session_date`, `old_session_date` | Sessions |
| `payment_url`, `total_price`, `amount_paid`, `amount_due`, `receipt_url`, `paid_date`, `due_date` | Payments tab and your payment tool |
| `packet_url`, `ics_url`, `hold_expires_at`, `claim_by`, `claim_url`, `waitlist_position` | You (Form #2 link, calendar file, Waitlist tab) |
| `badge_name`, `confirmed_start_level`, `placement_note`, `project_title`, `project_blurb`, `next_modules`, `hour_block`, `module_name` | Checkpoints, Roster |
| `site_url` | The website address [PLACEHOLDER: real domain] |

E7 (weekly summary) and the portal parts of E6 and E8 are for Phase 3. Skip them until the portal exists.

---

## 9. Test before you share the link (spec 7.12)

- Submit one test response from each form. Check that every field lands in the right column and that you get the notification email.
- Try to submit with a required box empty. Photo choice must be chosen, and the acknowledgement must be ticked.
- Confirm the text-message boxes are unticked by default and are separate from each other.
- Confirm no form asks for a child's last name, birthdate or school name.
- Check that allergy and medical notes appear only in the private Sheet.
- Open the website on a phone and on a wide screen and confirm the sign-up section works.

## 10. Keep it private

- Keep Sheet access to the business account and the few people who need it. Review the sharing list every few months.
- Do not publish a form's response summary.
- Retention and deletion: [PLACEHOLDER: how long you keep records and how you delete them]. The privacy page promises a way to ask for deletion.
- Honor a photo removal request within 7 days, and record the change in the Consents tab.
