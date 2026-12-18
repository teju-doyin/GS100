# Alitheia UK Gender Smart 100: Applicant Portal PRD

**Version:** 0.7 (draft for build)
**Date:** 18 December 2026
**Author:** Teju (AI & Digital Innovation, Alitheia Capital)
**Status:** Draft for build. Items marked **[OPEN]** need a decision before or during development.
**Prototype:** https://claude.ai/artifact/BQKRpfofVFEMs4h5S8xdWm (page "Applicant portal")
**Changes in 0.2:** added section 9.5 (search, sharing and discoverability); decisions 13 to 19; open questions 17 to 20; the dates in section 12 are no longer the working dates.
**Changes in 0.3:** decisions of 8 to 11 December (11 confirmed, 20 to 31): stack; PDF-only evidence; STAR Result prompts say 36 months; save and resume with an anonymous session; buttons Back, Next, Save and continue later; answers locked after submission; no confirmation email or reference number; Part E in its own table; Gender Spectrum report generated on submission (new section 4.4, now in scope); 8 March 2027 confirmed for the list announcement. Sections 1, 3 to 9, 11, 12 and 14 updated to match. `form-content.json` is now version 0.3.
**Changes in 0.4:** report template with conditional text by spectrum level (section 4.4 rewritten); new `docs/report-content.json`; decisions 32 to 35; open questions 25 to 27.
**Changes in 0.5:** UI corrections (decisions 36 to 38); report says "scoring your application" (decision 39); "Where you stand" asked in every category and the spectrum counts all five (decisions 40 to 42; decisions 10 and 34 updated; sections 4, 4.4, 5.1, 5.2, 5.8, 6.3 and 11.1 updated). `form-content.json` is now version 0.4 and `report-content.json` version 0.3.
**Changes in 0.6:** decisions 43 to 57 from build testing: layout and scrollbars, "In the last three years" in C1.4 and C2.5, "Phone number", required-question asterisks, error messages and interface wording (now in `form-content.json` 0.5, sections `errorMessages` and `uiText`), Save and continue later message, side panel for not-entered categories, no Clear answer in Part E, simpler confirmation page. Sections 4.2, 4.3, 5.3, 5.7, 6.1, 6.4, 6.5 and 6.10 updated.
**Changes in 0.6.1:** no [TBC] text on applicant-facing pages, the report excepted (decision 58); declaration 5 without a placeholder (decision 59); new Save and continue later wording (decision 53 updated). `form-content.json` is now version 0.6.
**Changes in 0.7:** decisions 60 to 67 from build testing (asterisk placement, required tick-all groups, question-style error message, scrolling, reopened confirmation message, smaller submit response). `form-content.json` is now version 0.7.

---

## 0. How to use this document

This PRD is the build reference for the applicant portal. When sources disagree, use this order of precedence:

1. **`docs/form-content.json`**: machine-readable version of the UK100 application questions (Word document), with field IDs, option codes and validation rules. It is the source of truth for the exact wording, options and order of every question, and section 6 of this PRD reproduces the same wording. Do not reword questions, options or instructions; if wording changes, update the JSON first.
   **`docs/report-content.json`** has the same status for the Gender Spectrum report: it holds every piece of report text, shared and per level. Do not reword report text in code; change the JSON first.
2. **This PRD**: behaviour, validation, rules, data and decisions.
3. **The prototype**: visual and interaction reference. It runs on sample data and stores nothing. Where it differs from a decision in this PRD (for example button labels), the PRD wins.
4. **The concept deck** (*Alitheia UK Gender Smart 100 Concept Deck*, 17 Nov 2026): programme context, eligibility, scoring and dates.

Labels used in this document:

- **[DECIDED]**: agreed with the project lead.
- **[OPEN]**: needs a decision.
- **[ASSUMPTION]**: a design choice made in the prototype that has not been explicitly confirmed.
- **[TBC]**: a fact or asset we do not have yet.

---

## 1. Product overview

### 1.1 What the programme is

The Alitheia UK Gender Smart 100 is a recognition list of 100 UK businesses that act for women. Businesses apply through one form, are reviewed and scored, and are placed on a four-stage gender spectrum. The list is announced on International Women's Day, **8 March 2027** [DECIDED], and celebrated at the Alitheia Gender Smart Business Summit in London **[TBC: date]**. Other programme dates are [TBC]; see section 12.

- Tagline: **Gender Smart is Smart Business.**
- Campaign call: **Calling on all Gender Smart businesses**
- Pillars: **Recognise. Resource. Reinforce.**

### 1.2 Why Alitheia is doing it (from the deck)

- **Primary objective:** a proprietary, assessed UK pipeline for the Alitheia UK Fund.
- Other objectives: a recognised UK voice, a community Alitheia owns, and a published evidence base.

### 1.3 What the applicant portal must do

Let a UK business representative:

1. Understand the programme and check eligibility (landing page).
2. Complete a guided, multi-step application in one sitting or over several sessions.
3. Enter one to five scored categories, each with figures, ticks, a self-assessment, a STAR story and evidence.
4. Review and submit.
5. Receive confirmation, a copy of their answers and their Gender Spectrum report.

The portal's data feeds the **reviewer dashboard** (separate PRD [TBC]). See section 11 for what the dashboard depends on.

### 1.4 Edition [OPEN]

The deck sets out a full edition (top 100, with 100 or more eligible forms) and a pilot edition (top 50, "Alitheia UK 50", with fewer than 100 eligible forms). The portal is the same for both. Only the copy changes (list size, event name). The name "Gender Smart" is subject to an IP check, with **Alitheia UK Gender Forward 100** as the fallback. **Build copy so the programme name is a single config value.**

---

## 2. Users

| User | Description | Portal access |
|---|---|---|
| **Applicant** | A representative of a UK business with 5 to 250 employees. Not necessarily a woman founder. Uses a laptop or a phone. | Landing page, application, confirmation and report |
| **Reviewer** | Level 1 reviewer, about two at launch. Scores STAR answers. | Reviewer dashboard only (out of scope here) |
| **Programme admin** | Alitheia programme team. Assigns applications to reviewers. | Reviewer dashboard admin view (out of scope here) |

---

## 3. Scope

**In scope (this PRD):**

- Public landing page
- Multi-step application form (Parts A to E, five categories, declarations)
- Save and resume (5.7)
- Validation
- Evidence upload with limits
- Review and submit
- Submission confirmation with the applicant's answers
- **Gender Spectrum report, generated on submission, with a Download PDF button (4.4)** [DECIDED]
- Responsive layouts for laptop and mobile
- Search, sharing and discoverability for the public pages (section 9.5)

**Out of scope (separate work):**

- Reviewer dashboard, admin assignment, scoring UI and rankings
- Emailing the report or a confirmation [DECIDED: no email]
- Champion judging (Layer 2)
- Nomination flow (the "Nominated by" field is captured only)
- Marketing site beyond the landing page (phase 2 website; the portal's URLs are planned so it can be added without moving them, see 9.5.1)

---

## 4. User journey and screens

```
Landing page (no side panel)
   └─ Start application  (creates the anonymous session, see 5.7)
        1  Business information      (Part A)
        2  Risk check                (Part B)
        3  Entrepreneurship and ownership  (C1) ┐
        4  Leadership                      (C2) │ each: enter or not; entered: 5 sub-steps;
        5  Employment                      (C3) │ not entered: Where you stand only
        6  Products and services           (C4) │
        7  Supply and value chain          (C5) ┘
        8  Anything else             (Part D, optional)
        9  Capital Pathways Programme (Part E, optional)
        10 Declarations and consent
        11 Review and submit
   └─ Application submitted (no side panel):
        answers, Gender Spectrum report with Download PDF, What happens next
```

### 4.1 Landing page [DECIDED]

A separate public page shown before the form, laid out like a VC4A call page (reference: vc4a.com/blue-invest/blueinvest-africa-2027). **The side panel is not shown** until the applicant clicks **Start application**. It is the only application page that search engines index (see 9.5.2). It lives at `/apply` (9.5.1).

Layout, top to bottom:

1. **Header:** the Alitheia | UK Gender Smart 100 lockup on the left and a **Start application** button on the right. On mobile the logos stack and the header button is hidden.
2. **Hero banner:** brand blue, with eyebrow "Calling on all Gender Smart businesses", title, "Recognise. Resource. Reinforce.", a gold hairline and the tagline. A photo is [TBC]: we have no brand-approved image.
3. **Title row:** square mark [TBC; a placeholder is used], programme name, "Call for applications for the 2027 list", and **Start application**.
4. **Two columns.**
   - **Main column (sections):**
     - Intro (what the list is)
     - Who should apply (eligibility, from deck Appendix E)
     - The five categories (code, title, one-line intro from the form)
     - How applications are assessed (four criteria and the gender spectrum). **[OPEN]** Whether to disclose this is undecided. It is built as a self-contained section that can be removed.
     - How to apply (form structure, five sub-steps, evidence limits, save and resume)
     - What you'll get (benefits from deck p21; entry is free; listing is not a commitment to invest; a Gender Spectrum report straight after submitting)
     - Key dates (from config)
   - **Right column, Overview card (sticky on desktop):**
     - a live **days left** counter to the closing date. **Hidden when no closing date is set in config** [DECIDED]
     - "Closes {closing date}", also hidden when no closing date is set [TBC; from config]
     - Organiser: Alitheia Capital
     - Location: United Kingdom
     - Business size: 5 to 250 employees
     - Categories: Five. Enter one to five
     - Entry: Free
     - **Start application** button
5. **Sticky bottom bar:** programme name, days left and **Start application**. On mobile the days-left block is hidden.

### 4.2 Application shell (steps 1 to 11)

- **Centred, contained workspace.** Brand-blue page background with a white rounded card that fills the screen height. The page itself never scrolls; only the main area scrolls (and the side panel, if its list is taller than the screen), with thin custom scrollbars without arrow buttons (decision 47). Tagline below the card: **empty for now** (decision 49).
- **Left panel** (cream background), containing:
  - the lockup and a gold hairline
  - "Step X of 11 · {step name}" and "{n}% complete", with a progress bar
  - the step list, grouped into **About your business** (A, B), **Categories · enter one to five** (C1 to C5) and **Finish** (D, E, Declarations, Review)
  - a status icon on each step: complete (check), needs attention (red !), current (gold ring), or "Not entered" (skipped category)
  - the current category's five sub-steps, nested under it; none when the category is not entered (decision 54)
  - help contact: "Need help? [CONTACT EMAIL TBC]"
- **Main area:**
  - eyebrow (e.g. "Category 2 of 5 · C2"), H1, intro text
  - step content
  - footer actions
- **Footer actions** [DECIDED]:
  - **Save and continue later** (left). Hidden when `save_later_enabled` is off (5.7)
  - **Back**
  - primary **Next**, which becomes **Submit application** on Review
- Applicants can jump to any step from the side panel. No step is locked.

### 4.3 Application submitted [DECIDED: no side panel]

Full-width card containing, in order (decision 57):

1. a check icon and "Application submitted"
2. a thank-you line naming the business
3. the download notice: "Download your report now. You won't be able to come back to this page once you leave it."
4. **the Gender Spectrum report** (4.4), with a **Download PDF** button ("Preparing your PDF…" while it is made)
5. **What happens next** [DECIDED: the report is not the end of the process]:
   1. When the call closes, assessment begins. (The closing date is added once set; until then the sentence is shown without it.)
   2. Two reviewers score each category entered, and a second level vets scores and evidence.
   3. The list is announced on 8 March 2027.
   4. Champions are named at the Alitheia Gender Smart Business Summit. (The date is added once set.)
6. "Being listed is not a commitment by Alitheia to invest."

The applicant's answers and the list of categories entered are **not** repeated here: the applicant has just seen them on Review.

Rules:

- **No confirmation email and no reference number** [DECIDED]. The downloaded report is the applicant's record.
- After submission the application is detached from the applicant's browser (5.7), so **the page cannot be reopened or refreshed back**. Everything it shows comes from the submit response.
- Dates come from config. A date that is not set is shown as [TBC] text or left out; it is never invented.
- The page is `noindex`, with `Cache-Control: no-store` (9.5.2).

### 4.4 Gender Spectrum report [DECIDED]

**Generation and delivery**

- **When:** generated as part of submission and shown on the confirmation page straight away.
- **Delivery:** on screen, with a **Download PDF** button. No email.
- **PDF generation:** in the browser, from the data already on the confirmation page (for example with `@react-pdf/renderer`). The server cannot fetch the application again for the applicant once it is detached.
- **Same result everywhere:** the submit function calculates the spectrum once and stores it with the application. The report and the reviewer dashboard both read the stored result; neither recalculates it.
- **Basis:** the applicant's own "Where you stand" answers, calculated as in 11.1. The report says so ("About this report").
- Spectrum labels stay hidden **while** the applicant answers (decision 9). They appear only in the report, after the answers are locked.

**One template, conditional text** [DECIDED, decision 32]

Every applicant gets the same two-page layout (the project lead's design, Gender Proactive sample, in `docs/design/report/`). What changes is the text, in three ways. All text lives in `docs/report-content.json`.

1. **Filled in from the applicant's answers** (same rule for every level):
   - business name and submission date
   - the four-step spectrum bar, with "You are here" on the overall position
   - one row per category: level label, a bar filled to that level, and "You chose: …" quoting the chosen statement word for word from `form-content.json`. All five categories are shown, entered or not, with no "Not entered" label (decision 41)
   - the **"Your strongest category"** badge on **every** category, entered or not, that has the highest position (decisions 34 and 41)
2. **Chosen by the overall position** (four versions, `levels.1` to `levels.4`):

   | Part | Gender Negative | Gender Aware | Gender Proactive | Gender Strategic |
   |---|---|---|---|---|
   | Headline | "Your business can be said to be {level}." (shared pattern) | same | same | same |
   | "This means…" text | [TBC] | [TBC] | from the design | [TBC] |
   | Page 2 heading | From Gender Negative to Gender Aware | From Gender Aware to Gender Proactive | From Gender Proactive to Gender Strategic | **Staying Gender Strategic** (decision 33) |
   | Three steps | [TBC] | [TBC] | from the design | [TBC] |
   | Case study | a portfolio company that moved from Negative to Aware [TBC] | Aware to Proactive [TBC] | Proactive to Strategic [TBC] | **none**: the section is left out (decision 35) |

3. **The same for everyone:** page headers and footers, section titles, the case study introduction and labels, and "About this report".

**Case studies** [DECIDED, decision 35]

- A different Alitheia portfolio company for each level (Negative, Aware, Proactive). Companies are chosen after research **[TBC]**. The design's sample company is not used.
- Each shows the before and after levels, the situation, the task and what Alitheia achieved, with figures.
- Gender Strategic has no case study, for now.
- **[OPEN]** Each company's agreement to its story being shown to every applicant (open question 26).

**Removed from the design**

- The **reference number** line (decision 28). The page 1 line reads "Submitted {date}" only.

**Placeholders**

- Text not yet written stays in `report-content.json` as `[TBC: …]` and is shown as-is. It is never invented. The report can ship with placeholders for levels whose text is not ready only if the project lead agrees (open question 25).

---

## 5. Cross-cutting behaviour

### 5.1 Navigation and progress

- **Next** validates the current page or sub-step. If it is valid, it saves silently and moves on. If not, it shows inline errors and scrolls to and focuses the first invalid field.
- **A failed save never blocks the applicant** [DECIDED]. Answers stay on the page, the app retries, and a small "Not saved yet" notice appears **[TBC: wording]**.
- **Back** moves to the previous sub-step or step without validating. Back from step 1 returns to the landing page.
- **Category sub-steps** (all five when the category is entered; only Where you stand when it is not, see 5.2):
  1. Facts and figures
  2. What applies to you
  3. Where you stand
  4. Your story
  5. Evidence

  They are shown as a five-segment progress bar at the top of the category. Each segment is clickable, and a segment turns gold when that sub-step is complete.
- **Percent complete** = completed or skipped steps ÷ 10 (steps 1 to 10). Review isn't counted.
- **Step status rules:**
  - **Complete:** visited and every required field is valid.
  - **Needs attention:** has errors and the applicant has tried to continue past it, or tried to submit.
  - **Not entered:** a category the applicant chose not to enter. Its "Where you stand" answer is still required.

### 5.2 Category entry [DECIDED]

The deck says businesses complete **one to five categories**, but the Word form has no question for choosing them. Each category therefore opens with:

> **Are you entering this category?** Businesses complete one to five categories.
> [Yes, enter it] [No, don't enter it]

- The default is **Yes**.
- Choosing **No** shows the note "You're not entering this category, but we ask every business where it stands." followed by that category's **Where you stand** question only (decision 42). The other sub-steps are hidden, not validated and not scored. The category can be entered again any time before submission.
- **"Where you stand" is required in all five categories, entered or not** [DECIDED, decision 40].
- Submission requires **at least one** entered category.

### 5.3 Validation [DECIDED]

- **Inline only.** Each invalid field gets a red border and a red message directly underneath. **There is no error summary list at the top of the page.**
- Errors appear only after the applicant clicks **Next**, or **Submit application**, on that page.
- On Review, a failed submit shows a single-line alert: "Some sections need attention. Edit the sections marked in red, then submit again." The affected sections show a red **Needs attention** pill.
- Error colour **#B42318** [ASSUMPTION: not in the brand tokens].
- Every rule is enforced on the server as well as in the browser.
- **Error messages** [DECIDED, decision 50] come from `errorMessages` in `form-content.json`. An empty field reads "This field cannot be empty." (decision 63); specific problems have their own message, for example "Enter a valid email address."
- **Required questions** show an asterisk (*) after the question, with "Questions marked * are required." at the top of each step (decision 52).
- All other interface wording (loading states, notices, the Save and continue later message) comes from `uiText` in `form-content.json` (decision 56). **Applicants never see [TBC] text** (decision 58): where a fact is missing, the line or element is left out, or the sentence is shown without it. The Gender Spectrum report is the only exception while its text is being written.

### 5.4 Word limits

- Counted as whitespace-separated words.
- A live counter sits under the field ("23 / 100 words") and turns red when over the limit.
- Going over the limit is a validation error, but typing is never blocked.

| Field | Limit |
|---|---|
| Describe your business (A) | 50 words |
| B2, B3 follow-up, Part D | 100 words |
| Each STAR step (S, T, A, R) in each category | 100 words |

### 5.5 Multi-select "None" options

In every tick-all-that-apply group, the "None of these" or "None identified" option is exclusive. Ticking it clears the other ticks, and ticking any other option clears it.

### 5.6 Evidence [DECIDED]

- **Per category:** at least **1** item, at most **3** items, and at most **10 MB in total**. Every category needs its own evidence, so the cap applies per category, not per application (up to 50 MB per application).
- **Items:** uploaded files or links. **Links count as items but use 0 MB.**
- **Accepted file type: PDF only** [DECIDED]. No separate per-file limit beyond the 10 MB per category. The server checks both the declared type and the file's own signature, so a renamed file is refused.
- **Storage gauge:**
  - shows "{x.x} MB of 10 MB used", "{n} of 3 items", and "{remaining} MB left. Links count as items but not towards the 10 MB."
  - bar colour: brand blue below 80%, gold from 80%, red at 100%
- **Over the limit:**
  - A file that would take the category over 10 MB is refused, with a message naming it.
  - At 3 items the upload area and link field are replaced by: "You have attached the maximum of 3 items. Remove one to add another."
- **Links:** must start with http:// or https://.
- Each item can be removed.
- Helper text: "Evidence can be an email, policy, minutes, newsletter, news article, programme record, photo or link. Remove personal data before you upload." **[OPEN: with PDF only, photos and emails must be saved as PDF first. Adjust this helper text?]**
- **Enforcement:** the database refuses a 4th item, more than 10 MB per category, a non-PDF file and any change after submission, whatever the browser sends. Two uploads at the same moment cannot both slip under the limit. [Built: migration `20261208120000_evidence_limits.sql`]
- **Non-functional:** private storage. Malware scanning **[OPEN]**. See section 9.

### 5.7 Save and resume [DECIDED]

- **No login, no email, no magic link.** When the applicant clicks **Start application** (never on the landing page), the portal silently creates an anonymous Supabase session for that browser. The applicant sees no sign-in.
- **Next saves silently** (5.1).
- **Save and continue later** shows "Progress saved" with: "Your progress has been saved.", then under **Please note**: come back on the same device and in the same browser; don't use a private or incognito window or clear browsing data; saved progress is deleted after 48 hours without activity (decision 53; wording in `uiText.saving`).
- **Coming back:** the same browser opens the draft where the applicant left off. Another device, another browser, cleared browsing data or a private window cannot.
- **Draft expiry:** drafts with no activity for **48 hours** are deleted by a daily job, with their files and anonymous session. Any save or evidence change counts as activity. The 48 hours is a database setting (`draft_retention_hours`).
- **On submit:** the application is kept, detached from the anonymous session, and the anonymous session is deleted.
- **Switch:** `save_later_enabled` (database setting) turns off Save and continue later without breaking the form. When off, the button is hidden and returning visitors start a fresh application.
- **If anonymous sign-in fails** (or is switched off in an emergency), Start application shows "Applications are temporarily unavailable. Please try again in a few minutes.", never an error page.
- **Abuse protection:** Cloudflare Turnstile (invisible CAPTCHA) and Supabase's rate limit on anonymous sign-ins.
- [Built: migration `20261208130000_save_and_resume.sql` and the daily job `/api/cron/cleanup-drafts`]

### 5.8 Review and submit

- One card per section (A, B, C1 to C5, D, E, Declarations), each with:
  - status pill: **Complete**, **Needs attention**, **Not entered**, or **Optional, left blank**
  - a short answer summary
  - an **Edit** button
- Header counts: "{n} of 5 categories entered", "{n} of {total} sections ready".
- Copy: "Check your answers. You cannot change them after you submit."
- **Answers are locked after submission** [DECIDED].
- **Submit** succeeds only if every section is valid, at least one category is entered, every category (entered or not) has a "Where you stand" answer, every entered category has at least one evidence item, and all five required declarations are ticked. The submit function checks all of this on the server, records the declaration timestamp, calculates and stores the spectrum (11.1), and returns everything the confirmation page and report need.

---

## 6. Form content and field specification

Wording below is **verbatim from `docs/form-content.json`** (version 0.3), which follows the Word document except where a decision changed it. UI helper text is marked *(helper)*. "Req" = required.

### 6.1 Part A: About your business (Step 1)

Intro: "Part A is not scored. We use it to check eligibility."

| Field ID | Label | Type | Req | Validation / notes |
|---|---|---|---|---|
| `a_business_name` | Business name | Text | Yes | Not empty |
| `a_company_number` | Registered company number | Text | Yes | Not empty. Placeholder "e.g. 01234567" *(helper)*. [OPEN: validate the Companies House format?] |
| `a_website` | Website | Text | Yes | Not empty |
| `a_year_founded` | Year founded | Year | Yes | 4 digits, between 1800 and the current year |
| `a_sector` | Sector | Select | Yes | Choose one: Clean energy and climate · Digital and technology · Consumer goods · Essential goods and services · Other |
| `a_employees_fte` | Employees now | Number | Yes | Full-time equivalent, ≥ 0. Soft warning (not blocking) if under 5 or over 250: "The list is open to businesses with 5 to 250 employees." |
| `a_turnover_last12`, `a_turnover_prev12` | Turnover in the last 12 months and the 12 months before | 2 × number (£) | Yes | "Two figures in pounds." Sub-labels: "Last 12 months", "The 12 months before" |
| `a_description` | Describe your business | Textarea | Yes | ≤ 50 words |
| `a_contact_name`, `a_contact_role`, `a_contact_email`, `a_contact_phone` | Main contact | 4 fields | Yes | "Name, role, email, phone number." Email format validated. The phone field is labelled **Phone number** and accepts numbers only, with spaces and a leading + allowed (decision 51) |
| `a_nominated_by` | Nominated by | Text | No | "Name of the person or organisation, if any." |
| `a_eligible` | Confirm you are eligible: "We meet every eligibility condition listed in the table above." | Checkbox | Yes | Must be ticked |

**Eligibility table shown above the checkbox.** The Word doc refers to "the table above" but doesn't contain it, so this comes from deck Appendix E. [DECIDED]

| Test | Standard |
|---|---|
| Location and age | UK-registered and trading, for 12 months or more |
| Size | 5 to 250 employees |
| Financial limits | Any two of: turnover of £54m or less, balance sheet of £27m or less, 250 employees or fewer |
| Independence | Not majority-owned by a large group |
| Sector and ownership | Any. A woman founder is not required |
| Action | At least one intervention in the last three years, with a result |

### 6.2 Part B: Risk check (Step 2)

Intro: "Part B carries no points. Honest answers do not count against you. A serious risk that you have not addressed can delay a listing."

| Field ID | Question | Type | Req | Notes |
|---|---|---|---|---|
| `b1_risks[]` | B1. Where could your business create risk for women? Tick all that apply. | Multi-select | Yes (≥1) | Pay and progression · Health, safety or harassment · Working hours or insecure contracts · Product safety, pricing or marketing · Data or algorithmic bias · Labour conditions in our supply chain · Other · **None identified** (exclusive) |
| `b2_mitigation` | B2. How do you reduce these risks? Not more than 100 words. | Textarea | Yes, unless only "None identified" is ticked [ASSUMPTION] | ≤ 100 words |
| `b3_complaint` | B3. In the last three years, have you had a complaint or claim about discrimination or harassment of women? | Yes / No | Yes | |
| `b3_change` | If yes, what did you change? Not more than 100 words. | Textarea | Yes if B3 = Yes | Shown only when B3 = Yes. ≤ 100 words |

### 6.3 Categories C1 to C5 (Steps 3 to 7): shared structure

Every entered category has five sub-steps:

| Sub-step | Content | Validation |
|---|---|---|
| 1. Facts and figures | Rows of figures, each with **two columns: "36 months ago" and "Now"** [DECIDED, replaces the Word doc's "12 months ago"]. Helper: "Numbers and percentages, 36 months ago and now." Both columns are required for every applicant, for now [DECIDED]. | Required rows: both columns. Optional rows (marked "(optional)"): may be blank. Numbers ≥ 0, percentages ≤ 100. "Of whom women" can't exceed its total in the same column. Gender pay gap may be negative. |
| 2. What applies to you | Multi-select. "None of these" is exclusive. | ≥ 1 tick |
| 3. Where you stand | Single choice from 4 numbered statements (1 to 4). Spectrum labels are **not** shown to applicants [DECIDED], to avoid biasing answers. Asked in every category, entered or not (5.2). | One selected, in every category |
| 4. Your story | Instruction line, then Situation, Task, Action and Result, each with its prompt and a textarea. Result prompts say "36 months ago" [DECIDED], to match the figures. An expandable "See an example STAR story" shows the deck's illustrative Leadership example (below). | Each step required, ≤ 100 words |
| 5. Evidence | Per-category note, plus the upload area, link field, gauge and list (see 5.6) | ≥ 1 item, ≤ 3 items, ≤ 10 MB, PDF only |

**STAR example** (deck Appendix A1, labelled "Illustrative example for the Leadership category."):

- **Situation.** We are a 22-person engineering firm. All six senior roles were held by men, and promotion relied on informal sponsorship.
- **Task.** In January 2026 our founders set a goal of two women in senior roles by December. Our operations director owned it.
- **Action.** We published promotion criteria, added a panel review for every promotion and paired five women with sponsors.
- **Result.** By December 2026 two women held senior roles, up from none. Promotion applications from women rose from one to four.

**Data note:** store "Where you stand" as an integer 1 to 4. It drives the spectrum (section 11).

### 6.4 C1: Entrepreneurship and ownership

Intro: "This category looks at who owns and who founded your business, and what you have done to protect or widen women's ownership."

**Facts and figures**

- C1.1 Share of the business owned by women (%), req, percentage
- C1.2 Number of founders or co-founders, req
- C1.3 Of whom women (number), req, ≤ C1.2

**C1.4 In the last three years, did you do any of these? Tick all that apply.**

- Gave equity or options to women
- Changed founder or shareholder agreements to protect women's stakes
- Brought in a woman co-founder or investor
- Opened an ownership scheme to all staff
- None of these

**C1.5 Choose the one statement that best describes your business today.**

1. Our ownership or founding arrangements make it harder for women to hold a stake.
2. Women hold little or no ownership. We have recognised this and started to act.
3. Women hold a substantial share of ownership, or lead the founding team.
4. Women hold a substantial share of ownership, and we have deliberate arrangements to protect and widen it.

**C1.6 Use the STAR method. Not more than 100 words for each step.**

- **Situation.** What made it hard for women to hold ownership in your business?
- **Task.** What did you set out to do about women's ownership? Who owned the goal?
- **Action.** What did you do to increase or maintain women's ownership? Name the equity, agreement, investor terms or scheme you used.
- **Result.** What changed between 36 months ago and now? How do you know? What will you do next?

**Evidence:** "Attach at least one item."

### 6.5 C2: Leadership

Intro: "This category looks at women in senior management and on your board. Senior management means the people who report to the chief executive or lead a function."

**Facts and figures**

- C2.1 Number of people in senior management, req
- C2.2 Of whom women (number), req, ≤ C2.1
- C2.3 Number of people on your board or equivalent, req
- C2.4 Of whom women (number), req, ≤ C2.3

**C2.5 In the last three years, did you do any of these? Tick all that apply.**

- Published promotion criteria
- Started sponsorship or mentoring for women
- Ran a leadership development programme
- Used targeted recruitment or mixed shortlists
- Appointed women to the board or an advisory body
- None of these

**C2.6 Choose the one statement that best describes your business today.**

1. Women are held back from senior roles in our business.
2. We have few or no women in senior roles. We have recognised this and started to act.
3. Women hold a significant share of our senior management or board seats.
4. Women hold a significant share of senior roles, and we have targets, a pipeline and an owner.

**C2.7 Use the STAR method. Not more than 100 words for each step.**

- **Situation.** What made it hard to bring women into senior management or onto your board?
- **Task.** What did you set out to change? Who owned the goal?
- **Action.** What did you do? Name the programme, initiative or mandate you carried out.
- **Result.** What changed between 36 months ago and now? How do you know? What will you do next?

**Evidence:** "Attach at least one item."

### 6.6 C3: Employment

Intro: "This category looks at women in your workforce and at the quality of their employment beyond what the law requires. If you have used a framework such as the UN Women's Empowerment Principles Gender Gap Analysis Tool, tell us in your story."

**Facts and figures**

- C3.1 Number of people working in the business, including part-time and contract staff, req
- C3.2 Of whom women (number), req, ≤ C3.1
- C3.3 Gender pay gap (%), if you calculate it, **optional**, may be negative

**C3.4 Which of these do you track? Tick all that apply.**

- Gender pay gap or a pay equity review
- Promotion rates by gender
- Retention by gender
- Take-up of flexible or hybrid working
- Parental or caring leave beyond the statutory minimum
- Access to training by gender
- Reporting of harassment or safety concerns
- None of these

**C3.5 Choose the one statement that best describes your business today.**

1. Some of our practices disadvantage women in pay, progression or conditions.
2. We have recognised gaps for women in our workforce and have started to act.
3. Women make up a significant share of our workforce, and we go beyond the legal minimum on at least one measure of quality.
4. Women make up a significant share of our workforce, and we set targets and report on several measures of quality.

**C3.6 Use the STAR method. Not more than 100 words for each step.**

- **Situation.** What made it hard to hire, keep or progress women in a business of your size and sector?
- **Task.** What did you set out to change in women's employment? Who owned the goal?
- **Action.** What did you do? Name the programme, initiative or policy you carried out, such as recruitment, pay, flexible working, safety, progression or training.
- **Result.** What changed between 36 months ago and now? How do you know? What will you do next?

**Evidence:** "Attach at least one item."

### 6.7 C4: Products and services

Intro: "This category looks at whether what you make or sell improves the well-being of women and girls or advances gender equity."

**Facts and figures**

- C4.1 Number of customers or users, req
- C4.2 Share who are women or girls (%), req, percentage

**C4.3 Which of these describe your products or services? Tick all that apply.**

- Designed for women or girls
- Improve their health, safety, income or time
- Lower the cost of, or other barriers to, access for women
- Used mainly by women
- None of these

**C4.4 Choose the one statement that best describes your business today.**

1. Some of our products, pricing or marketing disadvantage women or put them at risk.
2. Women use our products, but we have not designed for their needs. We have started to act.
3. Our products or services improve the well-being of women or girls, or advance gender equity.
4. Our products or services improve women's well-being or advance gender equity, and we measure the results and use them to improve.

**C4.5 Use the STAR method. Not more than 100 words for each step.**

- **Situation.** What need or barrier facing women or girls does your product address, or what made it hard to reach them?
- **Task.** What did you set out to change through your products or services? Who owned the goal?
- **Action.** What did you do? Name the design change, research, pricing, distribution or marketing you carried out.
- **Result.** What changed in reach and in outcomes for women and girls between 36 months ago and now? How do you know? What will you do next?

**Evidence:** "Attach at least one item. Images or links to your products help." (Kept as is: images can be included inside a PDF.)

### 6.8 C5: Supply and value chain

Intro: "This category looks at women in your supply and value chain: the suppliers, distributors and contractors you work with."

**Facts and figures**

- C5.1 Number of suppliers, distributors and contractors, req
- C5.2 Of whom owned or led by women (number), req, ≤ C5.1
- C5.3 Share of spend with women-owned or women-led businesses (%), if you track it, **optional**, percentage

**C5.4 Which of these do you do, beyond legal requirements? Tick all that apply.**

- Faster payment terms for women-owned suppliers
- Supplier development or capacity building
- Inclusive tendering
- Collect supplier diversity data
- A supplier code of conduct that covers gender
- None of these

**C5.5 Choose the one statement that best describes your business today.**

1. Some of our sourcing or distribution practices exclude women.
2. We have recognised a gap for women in our supply chain and have started to act.
3. We have a commitment to women in our supply chain and at least one measure beyond compliance.
4. We have a commitment, targets and several measures, and we report progress.

**C5.6 Use the STAR method. Not more than 100 words for each step.**

- **Situation.** What made it hard to include women-owned or women-led businesses in your supply chain?
- **Task.** What did you set out to change? Who owned the goal?
- **Action.** What did you do? Name the sourcing, payment, tendering, supplier support or standards you carried out.
- **Result.** What changed between 36 months ago and now? How do you know? What will you do next?

**Evidence:** "Attach at least one item."

### 6.9 Part D: Anything else (optional) (Step 8)

| Field ID | Question | Type | Req |
|---|---|---|---|
| `d_anything_else` | Is there anything else you want the judges to know? Not more than 100 words. | Textarea | No, ≤ 100 words |

### 6.10 Part E: Capital Pathways Programme (optional) (Step 9)

Intro: "The Capital Pathways Programme is Alitheia's investment readiness programme for founders. It is designed to address the barriers founders face in reaching capital."
Info box: "Joining has no effect on your listing. Alitheia's investment team sees your answers only after the list is final."

| Field ID | Question | Options | Req |
|---|---|---|---|
| `e1_join_cpp` | E1. Do you want to join the Capital Pathways Programme? | Yes · No | No |
| `e2_seek_capital` | E2. Do you expect to seek outside capital in the next 12 months? | Yes · No · Not sure | No |
| `e3_amount` | E3. If yes, how much? | Under £200,000 · £200,000 to £2 million · Over £2 million | No. Shown only when E2 = Yes |

**Access rule:** Part E answers must be **hidden from reviewers** and visible to the investment team only after the list is final. They are stored **in their own table** with their own access rules [DECIDED], so this is enforced in the database, not just the UI. Applicants see the form exactly as before.

Part E has **no Clear answer link** (decision 55): E1 and E2 can always be switched between their options, and E3 is cleared when E2 is not Yes.

Note: deck Appendix A8 words E1 differently ("Do you consent to being considered for investment opportunities?"). The Word doc wording is used. [OPEN: confirm with the project owner]

### 6.11 Declarations and consent (Step 10)

"Tick each statement to submit." All five are required:

1. The information is true, and I have authority to apply for this business.
2. I have permission to share the evidence I attach, with personal data removed.
3. I understand that being listed is not a commitment by Alitheia to invest.
4. If we are listed, Alitheia may publish our business name and a short description.
5. I have read the governance charter, privacy notice and entry terms. The three names become links once the documents exist; until then the statement is shown on its own, with no placeholder (decision 59). **[TBC: the documents, from the legal team]**

"Optional." (not required):

- We are willing to be considered for a case study in the Alitheia UK Gendersmart 100 Report. We will give separate written consent before anything is published.
- We would like updates about the Alitheia UK Gendersmart 100.

**[OPEN]** The Word doc spells it "Gendersmart" here and "Gender Smart" elsewhere. Confirm the spelling.

Store each declaration as a boolean, with a timestamp at submission (audit trail).

---

## 7. Data model

Names use snake_case. Items marked **[Built]** exist in the migrations; the rest is the plan.

- **`programme_settings`** [Built]: one row. Evidence limits (`evidence_max_items`, `evidence_max_total_bytes`, `evidence_allowed_mime_types` = PDF), `save_later_enabled`, `draft_retention_hours` (48).
- **`applications`**:
  - [Built] `id` (uuid), `owner_id` (the anonymous session; set while a draft, cleared on submit), `status` (`draft` | `submitted`), `created_at`, `updated_at` (last activity), `submitted_at`
  - [Planned] all Part A fields (including `contact_email`), Part B fields, Part D, declaration booleans and the declaration timestamp
  - [Planned] stored spectrum result, written once by the submit function: overall position (1 to 4) and highest category position. Category positions come from `application_categories.where_you_stand`.
  - **No reference number** [DECIDED].
- **`application_cpp`** [Planned]: Part E answers, one row per application, in its own table with its own access rules. Reviewers have no access; the investment team only after the list is final.
- **`application_categories`** [Planned]:
  - `application_id`, `category` (`C1`..`C5`), `entered` (bool)
  - `figures` (jsonb: `{ "C2.1": { "ago_36m": 6, "now": 6 }, ... }`)
  - `applies` (text[])
  - `where_you_stand` (int 1 to 4)
  - `star_situation`, `star_task`, `star_action`, `star_result`
- **`evidence_items`** [Built]:
  - `id`, `application_id`, `category`
  - `kind` (`file` | `link`)
  - `file_name`, `storage_path`, `size_bytes`, `mime_type`, `url`
  - `created_at`
  - Limits enforced **in the database** (5.6).
- **`storage_purge_queue`** [Built]: files waiting to be removed from Storage by the daily job. Service role only.
- **Storage:** private `evidence` bucket, PDF only, 10 MB per file. Applicants never get direct access; uploads use signed upload URLs issued after a quota check.

Store option values as stable codes, with labels in config. This allows copy changes without data migrations.

---

## 8. Responsive behaviour

- **Breakpoint: 860 px.** Below it:
  - the page becomes full-bleed (no blue margin, no card radius)
  - the side panel becomes a compact top bar
  - the facts-and-figures table stacks, with the "36 months ago" and "Now" labels shown above each input
  - two-column field grids collapse to one column
- **Mobile top bar** [DECIDED]:
  - **Alitheia logo stacked above the UK Gender Smart 100 logo**, on the left
  - an **All steps** button on the far right, which opens or closes the step list
  - the step counter and progress bar below
- **Mobile footer** [DECIDED]:
  - **Back shows as an arrow icon only**, with `aria-label="Back"`
  - the primary button reads **Next** (**Submit application** on Review)
  - **Save and continue later** moves to its own row
- **Desktop footer** [DECIDED]: Save and continue later, Back and **Next**, the same labels as mobile.
- **Landing page on mobile:** stacked logos, header button hidden, Overview card moves above the content, sticky bottom bar keeps **Start application**.

---

## 9. Non-functional requirements

### 9.1 Accessibility

- Target WCAG 2.2 AA.
- Use real `<button>`, `<a>` and `<input>` elements with `<label>`, and `fieldset`/`legend` for groups.
- Every input has a visible label. Icon-only buttons have an `aria-label`.
- Text contrast ≥ 4.5:1. Gold (#BB9438) fails as small text on white and on blue, so it is used **only** for lines, markers and icons, never body text.
- Touch targets ≥ 44 px.
- On validation failure, focus moves to the first invalid field.
- Status is never shown by colour alone (icons and text accompany it).
- The report and its PDF follow the same contrast and colour rules.

### 9.2 Security and privacy

- Applications contain personal data (contact details, people counts, evidence files). The deck notes legal sign-off on promotion, equality and data is pending. **[OPEN: UK GDPR review, privacy notice, retention period for submitted applications.]**
- Unsubmitted drafts are deleted after 48 hours without activity (5.7). The privacy notice should say so, and explain the anonymous session and how evidence is stored.
- Alitheia has no UK establishment, so it processes UK applicants' data as an overseas controller. A UK GDPR Article 27 representative and the ICO data protection fee are likely to be required, and the privacy notice must name Alitheia Capital as controller and the UK representative. **[ASSUMPTION: pending legal confirmation]**
- Evidence: private storage, signed URLs for reviewer access, PDF-only allow-list with a file-signature check. Malware scanning **[OPEN: not built; decide whether launch needs it]**.
- Part E restricted as in 6.10.
- Server-side validation mirrors every client rule.
- Rate-limit submissions and anonymous sign-ins (Turnstile plus Supabase's rate limit).
- Supabase project and hosting functions in a UK or EU region. Accounts (GitHub, Supabase, Vercel, domain) owned by Alitheia, not personal accounts.
- No personal data in logs.

### 9.3 Tech stack [DECIDED]

- **Frontend and server:** Next.js (App Router), TypeScript.
- **Database, auth and file storage:** Supabase (Postgres with row-level security, Auth with anonymous sessions for applicants and magic links for reviewers, Storage).
- **Hosting and the daily clean-up job:** Vercel (paid plan; Hobby is non-commercial only). The job needs a `CRON_SECRET` environment variable.
- **Validation:** Zod schemas generated from `form-content.json`, used in the browser and on the server.
- **Report PDF:** generated in the browser (4.4).

### 9.4 Configuration

Keep the following in config, not hard-coded:

- programme name (Gender Smart vs Gender Forward fallback)
- list size (100 vs 50)
- canonical site URL (see 9.5.1)
- closing date (drives the days-left counter; when it is not set, the counter and "Closes" line are hidden). **Not set** in `form-content.json` 0.3.
- key dates (`form-content.json` 0.3 holds only the 8 March 2027 list announcement)
- contact email
- evidence limits (3 items, 10 MB, PDF)
- word limits

Held in the database settings table, so they can change without a redeploy:

- `save_later_enabled`
- `draft_retention_hours`
- evidence limits (mirroring `form-content.json`)

### 9.5 Search, sharing and discoverability [DECIDED unless marked]

**Owner:** Teju (project lead), consulting the comms team on copy.

**Context.** Most applicants will arrive through partners, LinkedIn and email, not organic search. This section makes sure the public page is correct, fast and indexable, and that it previews well when shared. Google Business Profile, map listings and reviews **do not apply**: Google requires in-person contact with customers during stated hours and excludes online-only organisations, and the programme has no UK premises. Do not create a profile.

#### 9.5.1 Domain and URLs

- **Domain:** a standalone .co.uk, not a subdomain of Alitheia's site. **[TBC: the exact domain waits for the IP check on the programme name.]** Store it as the canonical site URL in config.
- **Redirects:** the `*.vercel.app` address and any other domains redirect permanently (301) to the canonical domain.
- **URL structure:**
  - `/apply`: landing page
  - `/apply/...`: application steps and confirmation (exact paths are a build choice)
  - `/`: temporary redirect (302) to `/apply` until the phase 2 website exists. The website then takes over `/`, and `/apply` does not move.
  - Legal pages, if hosted on the portal: `/privacy`, `/terms`, `/charter` [ASSUMPTION]
- **Phase 2 website (for planning only).** The reference site (femalefounders.bmmagazine.co.uk) uses per-year list pages (`/list/2027/`), a judging page (`/how-its-judged/`), a questions page (`/questions/`), a sample feedback report page and an entry page (`/enter/`). Plan the website along these lines so `/apply` slots in as the entry page.
- Use one trailing-slash convention throughout.

#### 9.5.2 Indexing

| Page | Indexed | Notes |
|---|---|---|
| Landing page (`/apply`) | Yes | The only application page in the sitemap |
| Privacy notice, entry terms, governance charter | Yes, if hosted on the portal | **[OPEN: where these are hosted]** |
| Application steps 1 to 11 | No | `noindex` |
| Submission confirmation and report | No | `noindex`, plus `Cache-Control: no-store`, because it shows the applicant's answers |
| Reviewer dashboard | No | Behind sign-in; also `noindex` |
| Preview and staging deployments | No | `noindex` header on every non-production deployment |

- Apply `noindex` with a meta tag or `X-Robots-Tag` header. Do **not** block these pages in `robots.txt`, because search engines must crawl a page to see its `noindex`.
- `robots.txt` allows crawling and points to `sitemap.xml`. The sitemap lists indexed pages only.

#### 9.5.3 Rendering

- The landing page and legal pages are generated at build time and readable without JavaScript.
- Key facts (programme name, organiser, location, eligibility, categories, closing date when set) are in the HTML as text, not in images or client-only components.
- The days-left counter is added on top in the browser and hidden when no closing date is set (see 4.1).

#### 9.5.4 Metadata (every indexed page)

- A unique `<title>` and meta description, built from config so the programme name is never hard-coded. **[TBC: copy]**
- `<link rel="canonical">` pointing to the canonical domain.
- `<html lang="en-GB">`. No hreflang tags: the site has one language and one region.
- Open Graph: `og:title`, `og:description`, `og:url`, `og:image` (1200 × 630), `og:locale` = `en_GB`, `og:site_name`.
- Social card: `twitter:card` = `summary_large_image`.
- Favicon and app icons. **[TBC: square mark]**
- **[TBC: share image.]** It depends on the hero image (10.3). Check previews in LinkedIn's Post Inspector before launch, because LinkedIn is the main sharing channel.

#### 9.5.5 Structured data

- JSON-LD on the landing page:
  - `WebSite`: name and URL
  - `Organization`: Alitheia Capital as organiser (see 9.5.8)
- `Event` markup for the Summit only once its date and venue are confirmed. **[OPEN]**
- No `FAQPage` markup. Google no longer shows FAQ rich results.
- Validate with Google's Rich Results Test before launch.

#### 9.5.6 Performance

- Core Web Vitals targets, measured on mobile:
  - LCP: 2.5 s or less
  - INP: 200 ms or less
  - CLS: 0.1 or less
- The hero image is compressed, served at the right sizes (`next/image`) and has fixed dimensions.
- **Poppins is self-hosted with `next/font`**, not loaded from Google's servers. This is faster and avoids sending visitors' IP addresses to a third party.
- No third-party scripts on the landing page other than the analytics tool (9.5.9).

#### 9.5.7 UK content standard

- UK English spelling and grammar.
- Amounts in £. Dates written as "1 February 2027". Phone numbers in +44 format.
- A UK-facing contact email. **[TBC: contact email]**
- Landing page sections answer applicants' real questions in plain language (who can apply, what it costs, what they get, how they are assessed, what happens next).

#### 9.5.8 Organiser references [DECIDED]

- The programme has its own brand and domain. Alitheia Capital is named as organiser where the content calls for it: the Overview card, the footer, the structured data and the legal pages.
- The privacy notice names Alitheia Capital as data controller (see 9.2).
- **[TBC: exact wording, agreed with the comms team.]**

#### 9.5.9 Measurement

- Verify the domain in Google Search Console and Bing Webmaster Tools with DNS TXT records. Submit the sitemap to both.
- Cookieless analytics, so no consent banner is needed. **[OPEN: tool. Confirm it sets no non-essential cookies.]**
- Tag every partner and campaign link with UTM parameters (`utm_source`, `utm_medium`, `utm_campaign`) following one shared convention, so applications can be traced to channels.

#### 9.5.10 After the call closes

- Keep `/apply` live. Change its content to "Applications are closed", with what happens next and, later, a link to the list.
- Never delete or 404 the page, so links shared during the campaign keep working and carry over to the next edition.

#### 9.5.11 Pre-launch checklist

- [ ] Canonical domain live, with HTTPS and redirects working
- [ ] `noindex` confirmed on every non-indexed page and on preview deployments
- [ ] `robots.txt` and `sitemap.xml` live
- [ ] Titles, descriptions and share image in place; LinkedIn preview checked
- [ ] Structured data validated
- [ ] Core Web Vitals within target on a mobile test
- [ ] Search Console and Bing Webmaster Tools verified; sitemap submitted
- [ ] Analytics working; UTM convention shared with the comms team

---

## 10. Design system

### 10.1 Brand tokens (from *Alitheia Capital Brand Tokens*)

| Token | Hex | Usage in the portal |
|---|---|---|
| BLUE | #284B63 | Primary. Page background around the card, headings, primary buttons, selected states, progress |
| GOLD | #BB9438 | Accent only. Hairlines, completed sub-step bars, current-step ring, gauge warning |
| BLACK | #353535 | Body text |
| OFF_WHITE | #D9D9D9 | Borders and dividers |
| PAGE_BG | #FFFFFF | Form card, landing page |
| CREAM_BG | #EDE8DC | Side panel, info strips, category "skipped" panel |
| WHITE_TEXT | #FFFFFF | Text on blue |
| WHITE_SOFT | #E8EFF4 | Selected option fill, info boxes, secondary text on blue |

**Added in the prototype and not in the brand tokens** [ASSUMPTION; brand owner to confirm]:

- error red **#B42318**
- helper grey **#5C5C5C**
- input border **#8A8A8A**

### 10.2 Typography

**Poppins** (400, 500, 600, 700), inferred from the concept deck PDF. The brand tokens file doesn't specify a font. [ASSUMPTION] Self-host it with `next/font` (see 9.5.6).

### 10.3 Assets

- **Alitheia | UK Gender Smart 100 lockup:** taken from deck slide 14, transparent PNG.
- **Alitheia logo** and **UK Gender Smart 100 logo:** separate PNGs, split from the same lockup for the stacked mobile layout.
- **Gender Spectrum report design:** two pages, Gender Proactive sample (project lead, 13 Dec 2026). Kept in `docs/design/report/`. Text in `docs/report-content.json`.
- **[TBC]:**
  - official vector logo files
  - a square mark for the landing title row (also used for the favicon)
  - a brand-approved hero image (also the basis for the 1200 × 630 share image)
  - `assets/body_bg.b64` (the gold-waves background named in the brand tokens)
  - a white version of the UK100 lockup

### 10.4 Key components

- **Option card:** checkbox or radio inside a bordered card. Selected = blue border plus #E8EFF4 fill.
- **Statement card:** numbered 1 to 4, radio.
- **Segmented sub-step progress.**
- **Word counter.**
- **Evidence upload:** dropzone, link field, gauge, file list.
- **Status pills.**
- **Toast:** "Progress saved".
- **Gender Spectrum report:** on screen and as a PDF, per the report design.

---

## 11. Downstream dependencies (reviewer dashboard)

The portal must capture data in a form the dashboard can use.

### 11.1 Gender spectrum (automatic)

- **Mapping** [DECIDED]: "Where you stand" option 1 = Gender Negative, 2 = Gender Aware, 3 = Gender Proactive, 4 = Gender Strategic, for every category.
- **Overall position** [DECIDED, changed 17 Dec]: the **mode** of the "Where you stand" values across **all five** categories, entered or not (decision 40). Every applicant is placed on the same five areas.
- **Ties** [DECIDED]: ties can occur, for example 2, 2, 4, 4, 1 across five categories, or any two different values across two categories. The **lower** position wins.
- The **highest** category position, across all five categories, is also highlighted, for the report.
- **Calculated once** [DECIDED]: the submit function calculates the result and stores it with the application. The applicant's report (4.4) and the reviewer dashboard both read the stored result.

### 11.2 Scoring

- Reviewers score only the STAR answers, 0 to 4 per step (deck Appendix C anchors; 1 and 3 sit between anchors).
- Each category is scored out of 16.
- Overall = strongest three categories, out of 48.
- Rankings are per category: top 20 per category is a working theory.

### 11.3 Access and assignment

- Reviewers sign in by magic link and see only applications assigned to them by an admin.
- Each application can be assigned to one or both reviewers.

### 11.4 Fields reviewers see

Everything except Part E. They also see Part B answers as risk flags, and the stored spectrum result.

---

## 12. Key dates

**Working dates as of 11 December 2026.** All dates shown in the portal come from config (`form-content.json`). The build target is the portal and landing page ready by 31 December 2026 (decision 19).

| Date | Milestone | Status |
|---|---|---|
| [TBC] | Call opens | TBC |
| [TBC] | Call closes, assessment begins | TBC. Until set, the days-left counter and "Closes" line stay hidden |
| Mon 8 Mar 2027 | List announced (International Women's Day) | DECIDED |
| [TBC] | Alitheia Gender Smart Business Summit, London (or a webinar for the pilot edition) | TBC |

The deck's original dates, kept for reference only: call opens 7 Dec 2026; call closes 1 Feb 2027; list announced 8 Mar 2027; Summit 15 Apr 2027.

---

## 13. Decisions log

| # | Decision | Status |
|---|---|---|
| 1 | Landing page is a separate page; the side panel appears only after Start application | DECIDED |
| 2 | Welcome step removed from the form; the form has 11 steps | DECIDED |
| 3 | Facts and figures use two columns: 36 months ago and Now | DECIDED |
| 4 | Evidence: 1 to 3 items and ≤ 10 MB per category, with a storage gauge | DECIDED |
| 5 | Inline validation only; no error summary list | DECIDED |
| 6 | Submission confirmation has no side panel | DECIDED |
| 7 | Mobile: stacked logos, All steps far right, arrow-only Back, "Next" label | DECIDED |
| 8 | Applicants choose which categories to enter (one to five), using an enter/skip switch | DECIDED |
| 9 | Spectrum labels hidden from applicants on "Where you stand" | ASSUMPTION |
| 10 | Spectrum = mode of "Where you stand" across all five categories, entered or not (was: entered categories only; changed by decision 40) | DECIDED (17 Dec) |
| 11 | Tie-break: lower position | DECIDED (11 Dec) |
| 12 | Category score /16, overall = best three /48 (not /80) | PROPOSED |
| 13 | Standalone .co.uk domain, not a subdomain of Alitheia's site; Alitheia named as organiser where relevant (9.5.1, 9.5.8) | DECIDED |
| 14 | Only the landing page (and legal pages, if hosted on the portal) is indexed; everything else is `noindex` (9.5.2) | DECIDED |
| 15 | URL structure: landing page at `/apply`; `/` redirects to it until the phase 2 website takes over `/` (9.5.1) | DECIDED |
| 16 | SEO and social copy owner: Teju, consulting the comms team | DECIDED |
| 17 | No Google Business Profile: the programme has no UK premises and is not eligible | DECIDED |
| 18 | Alitheia is an overseas controller under UK GDPR: Article 27 representative and ICO fee budgeted, pending legal confirmation (9.2) | ASSUMPTION |
| 19 | Target: portal and landing page ready by 31 December 2026; the website is phase 2. Section 12 dates are no longer working dates; the days-left counter is hidden until a closing date is set | DECIDED |
| 20 | Stack: Next.js (App Router, TypeScript), Supabase (Postgres, Auth, Storage), Vercel (9.3) | DECIDED (8 Dec) |
| 21 | Evidence: PDF only; 10 MB per category (50 MB per application), no separate per-file limit (5.6) | DECIDED (8 Dec) |
| 22 | STAR Result prompts say "36 months ago" to match the figures (`form-content.json` 0.2) | DECIDED (8 Dec) |
| 23 | "36 months ago" figures stay required for all applicants, for now | DECIDED (8 Dec) |
| 24 | Save and resume: an anonymous session is created at Start application; no login, email or magic link; Next saves silently; a failed save never blocks the applicant (5.7) | DECIDED (8 Dec) |
| 25 | Drafts idle for 48 hours are deleted daily, with their files and anonymous session; a `save_later_enabled` switch can turn off Save and continue later (5.7) | DECIDED (8 Dec) |
| 26 | Buttons on desktop and mobile: Back, Next, Save and continue later (4.2, 8) | DECIDED (8 Dec) |
| 27 | Answers are locked after submission; the application is detached and the anonymous session deleted on submit (5.8) | DECIDED (8 Dec) |
| 28 | No confirmation email; no reference number. The confirmation page shows the applicant's answers (4.3) | DECIDED (8 Dec) |
| 29 | Part E is stored in its own table with its own access rules (6.10, 7) | DECIDED (8 Dec) |
| 30 | The Gender Spectrum report is generated on submission and shown on the confirmation page with a Download PDF button. It is based on the applicant's own answers and says so. The submit function calculates the spectrum once and stores it, so the report and dashboard match. Report generation moves into scope (4.4) | DECIDED (11 Dec) |
| 31 | The confirmation page keeps "What happens next": the report is not the end of the process. The list announcement on 8 March 2027 is a working date (4.3, 12) | DECIDED (11 Dec) |
| 32 | The report is one template with conditional text: parts filled from the answers, parts chosen by the overall position (four versions), parts shared. All report text lives in `docs/report-content.json` (4.4) | DECIDED (13 Dec) |
| 33 | Gender Strategic report: page 2 becomes "Staying Gender Strategic" (4.4) | DECIDED (13 Dec) |
| 34 | "Your strongest category" badge goes on every category that shares the highest position (4.4); since decision 41, entered or not | DECIDED (13 Dec, updated 17 Dec) |
| 36 | Typography reduced by one step (e.g. headings 3xl to 2xl); the white card is wider, with less blue margin | DECIDED (17 Dec) |
| 37 | Desktop: side panel fixed on the left, only the main content scrolls. Pointer cursor on every clickable control. Mobile and tablet: the step list opens over a dimmed, blurred backdrop with a transition | DECIDED (17 Dec) |
| 38 | Facts and figures accept numbers only: a decimal point is allowed, and a minus sign only where negative values are allowed (C3.3) | DECIDED (17 Dec) |
| 39 | Report: "Reviewers are now scoring your application" (was "your stories"; `report-content.json` 0.2) | DECIDED (17 Dec) |
| 40 | "Where you stand" is asked in all five categories, entered or not, and the overall position counts all five (5.2, 11.1) | DECIDED (17 Dec) |
| 41 | The report shows all five categories with the statement chosen, with no "Not entered" label; the strongest-category badge applies across all five (4.4; `report-content.json` 0.3) | DECIDED (17 Dec) |
| 42 | Not-entered wording: buttons "Yes, enter it" and "No, don't enter it"; note "You're not entering this category, but we ask every business where it stands." (5.2; `form-content.json` 0.4) | DECIDED (17 Dec) |
| 43 | A not-entered category shows "Not entered" in the side panel only once its Where you stand is answered; until then it behaves like any other step (Needs attention after Next or a failed submit) | DECIDED (18 Dec) |
| 44 | The smaller type scale (decision 36) covers the form and confirmation page; the landing page is unchanged for now | DECIDED (18 Dec) |
| 45 | If a stored spectrum position is ever missing, the report is left out rather than guessed | DECIDED (18 Dec) |
| 46 | Mobile step-list backdrop: body-text colour at 60% with a 3px blur; 0.25s slide; no slide with reduced motion | DECIDED (18 Dec) |
| 47 | The application fills the screen height and the outer page never scrolls; scrollbars are thin and custom, without arrow buttons, half the previous width | DECIDED (18 Dec) |
| 48 | C1.4 and C2.5 read "In the last three years", to match the 36-month figures (`form-content.json` 0.5) | DECIDED (18 Dec) |
| 49 | The tagline below the card is empty for now | DECIDED (18 Dec) |
| 50 | Error messages: "This field cannot be empty." for empty fields (updated by decision 63), with specific messages such as "Enter a valid email address." (`form-content.json` `errorMessages`) | DECIDED (18 Dec) |
| 51 | "Phone" becomes "Phone number", accepting numbers only, with spaces and a leading + allowed | DECIDED (18 Dec) |
| 52 | Required questions are marked *, with "Questions marked * are required." | DECIDED (18 Dec) |
| 53 | The Save and continue later message: "Your progress has been saved." then, under "Please note", how to come back (same device and browser, no private window, don't clear browsing data) and that saved progress is deleted after 48 hours without activity. No closing-date line (updated 18 Dec) | DECIDED (18 Dec) |
| 54 | The side panel hides a category's sub-steps when it is not entered | DECIDED (18 Dec) |
| 55 | Part E has no Clear answer link | DECIDED (18 Dec) |
| 56 | Interface wording (loading states, notices, messages) is written and kept in `form-content.json` `uiText`; [TBC] is kept for critical facts only | DECIDED (18 Dec) |
| 57 | The confirmation page no longer repeats the answers or categories entered; the download notice sits above the report | DECIDED (18 Dec) |
| 58 | Applicant-facing pages never show [TBC] text: a missing fact's line or element is left out, or its sentence shown without it. The report is the only exception while its text is written | DECIDED (18 Dec) |
| 59 | Declaration 5 is shown as a plain statement until the governance charter, privacy notice and entry terms exist; then the three names become links | DECIDED (18 Dec) |
| 60 | "Questions marked * are required." shows only on steps with a required question (Parts A and B, categories, declarations) | DECIDED (18 Dec) |
| 61 | Tick-all groups (B1, What applies to you) announce "required" once, as visually hidden text in the group's legend; individual tick boxes are not marked required | DECIDED (18 Dec) |
| 62 | The * on Evidence follows "Choose files to upload"; on declarations it follows each required statement | DECIDED (18 Dec) |
| 63 | Every empty text, number or textarea field reads "This field cannot be empty.", whatever its label (replaces "{label} cannot be empty.") | DECIDED (18 Dec) |
| 64 | The page never scrolls on desktop only; on mobile and tablet it scrolls normally | DECIDED (18 Dec) |
| 65 | Scrollbars are 8px wide | DECIDED (18 Dec) |
| 66 | A reopened or reloaded confirmation page says "This page is no longer available. Your application has already been submitted." | DECIDED (18 Dec) |
| 67 | The submit response carries only what the confirmation page and report need, not the full answers | DECIDED (18 Dec) |
| 35 | Case studies: a different portfolio company for Negative, Aware and Proactive, chosen after research; none for Strategic, for now; the reference number is removed from the report (4.4) | DECIDED (13 Dec) |

## 14. Open questions

**Still open:**

7. **Assessment section** on the landing page: disclose the criteria or not?
8. **Legal documents:** links to the governance charter, privacy notice and entry terms.
9. **Help contact** email.
11. **"Gendersmart" vs "Gender Smart"** spelling in the declarations.
12. **Programme name** (IP check) and edition (100 vs pilot 50).
13. **Brand gaps:** error and grey colours, font confirmation, vector logos, square mark, hero image, background asset.
16. **E1 wording:** Word doc vs deck Appendix A8.
17. **Canonical domain:** which .co.uk, once the programme name clears the IP check.
18. **Legal pages:** hosted on the portal (and indexed) or elsewhere?
19. **Analytics tool:** which cookieless tool, and confirmation that it sets no non-essential cookies.
20. **New programme dates:** call opening and closing, and the Summit. (The 8 March 2027 list announcement is set.)
21. **Retention period** for submitted applications, and legal sign-off (9.2).
22. **Malware scanning** for uploaded PDFs: needed for launch?
23. **Evidence helper text** (5.6) mentions photos and emails, which must now be saved as PDF. Adjust?
25. **Report text for Gender Negative, Aware and Strategic:** the "This means…" text and three steps for each, and the "Staying Gender Strategic" heading. Can the portal launch with placeholders if this isn't ready by 31 December?
26. **Case study companies:** which portfolio company for each of Negative, Aware and Proactive (research pending), and each company's agreement to its story being shown to applicants.
27. **Report year:** the eyebrow reads "Your Gender Spectrum report · 2027". Fixed, or taken from config for future editions?

**Closed in 0.6:** 24 (decision 56).

**Closed in 0.3:** 1 (decision 22), 2 (decision 23, for now), 3 (decision 24), 4 and 5 (decision 28), 6 (decision 30), 10 (decision 21), 14 (decision 26), 15 (decision 27).

---

## 15. Prototype reference

Canvas: https://claude.ai/artifact/BQKRpfofVFEMs4h5S8xdWm

**Applicant portal page:**

- `Main`: interactive desktop prototype (fluid)
- `Mobile-Prototype`: interactive, 390 px wide
- Key screens:
  - Landing page
  - Business information with validation
  - Leadership STAR
  - Leadership evidence
  - Review
  - Confirmation
  - Mobile landing, facts, step list and review

The prototype is a design reference only. It uses in-memory state, sample data (a fictional "Kestrel Engineering Ltd"), and "Prototype only" controls (fill sample answers, attach sample file, start again) that must **not** ship. Its button labels ("Save and close", "Save and continue") and its confirmation page (email line, reference number) predate decisions 26 and 28; follow the PRD.
