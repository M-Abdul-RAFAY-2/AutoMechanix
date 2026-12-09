# AutoMechanix — Usability Testing Protocol & Recording Template

## 1. Ethical Consent & Anonymization Notice

> **Participant Information & Voluntary Consent (University Semester Project Evaluation)**
>
> Thank you for participating in this usability evaluation of **AutoMechanix (Vehicle Rental & Repair Management System)**.
>
> - **Voluntary Participation:** Your participation is completely voluntary. You may pause, skip any task, or withdraw from the session at any time without penalty or explanation.
> - **Data Privacy & Anonymization:** We are evaluating the *software interface*, not you. No personally identifiable information (real name, email, student ID, phone number, or license details) will be recorded. You will interact solely with pre-seeded demo accounts and will be referenced strictly by an anonymous identifier (e.g., `P1`, `P2`).
> - **No Audio/Video Storage Requirement:** Observer notes capture only task completion status, approximate task duration, interface friction points, and System Usability Scale (SUS) ratings.
> - **Consent Confirmation:** By proceeding with the session, you confirm that you understand these terms and consent to anonymized usability notes being included in the academic project report.

---

## 2. Session Setup & Think-Aloud Protocol (15–20 Minutes per Participant)

1. Open `http://localhost:3000` in a clean browser window (and optionally a second window for Task 5 real-time verification).
2. Explain the **Think-Aloud** method: *"As you complete each task, please speak aloud what you are looking for, what you expect each button to do, and anything that feels confusing or unexpected."*
3. Avoid leading hints unless the participant is completely blocked for >90 seconds (note any facilitator assistance as *Completed with Assistance*).

---

## 3. Five Think-Aloud Benchmark Tasks

| Task ID | Role / Account | Scenario & Concrete User Task | Success Criteria |
| :--- | :--- | :--- | :--- |
| **UT-01** | `customer` (`alex.mercer@customer.io`) | **Discover a Hub & Schedule a Repair:** Sign in to the Customer Portal, locate **Apex Precision Auto & Fleet Hub** using the discovery map/search, and book a *Full Synthetic Oil & Filter Change* for tomorrow using one of your saved garage vehicles. | Booking modal confirms an `AMX-XXXX` code and appears under **My Rentals & Repairs**. |
| **UT-02** | `customer` (`alex.mercer@customer.io`) | **Review Inspection & Approve Estimate:** Navigate to **My Rentals & Repairs**, locate an active booking with a pending additional work estimate (or triggered by the facilitator), inspect the diagnostic checklist, and approve the supplemental repair estimate. | Estimate badge updates to `approved`, grand total increases, and invoice modal reflects the updated amount. |
| **UT-03** | `customer` (`alex.mercer@customer.io`) | **Reserve a Rental Vehicle:** Open **Rent a Vehicle**, filter for an available *EV / Hybrid* or *Sedan*, choose pickup/return dates, select *Standard* protection + 1 add-on, and confirm the reservation. | Reservation `RNT-XXXX` is created with itemized daily total and appears in **My Rentals & Repairs**. |
| **UT-04** | `business_owner` (`marcus@apexauto.io`) | **Update Work Order Status & Dispatch Fleet Car to Maintenance:** Sign in to the Business Hub Portal, move a repair booking to `in_progress` in **Repair Work Orders**, then open **Rental Fleet** and send an available vehicle to a repair bay. | Work order status updates cleanly; fleet vehicle transitions to `in_maintenance` with a linked `FLT-XXXX` repair order. |
| **UT-05** | `customer` + `business_owner` (Two Tabs) | **Real-Time Live Sync & Chat:** With Customer and Owner portals open side-by-side, verify the green **Live Connected** badge, trigger a status change in the Owner tab, observe the live toast in the Customer tab, and exchange one message via **Live Chat**. | Status updates and chat messages appear in the opposite browser tab within 1–2 seconds without manual page refresh. |

---

## 4. System Usability Scale (SUS) Quick Reference (1 = Strongly Disagree, 5 = Strongly Agree)

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

> **SUS Score Formula:** For odd items (1, 3, 5, 7, 9), subtract `1` from the score. For even items (2, 4, 6, 8, 10), subtract the score from `5`. Sum all 10 adjusted values and multiply by `2.5` (range `0–100`; `>= 68` is above average).

---

## 5. Participant Evaluation Recording Template (Target: 4–6 Participants)

| Participant ID | Background / Familiarity | Task Completion (`UT-01` – `UT-05`) | Time & Friction Notes | SUS Score (`/100`) | Follow-Up UI Improvements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P1** | *(e.g., CS Undergrad, frequent web user)* | `UT-01: [ ]` `UT-02: [ ]` `UT-03: [ ]` `UT-04: [ ]` `UT-05: [ ]` | *(Record completion time per task & hesitations)* | `__ / 100` | *(Actionable UI tweaks observed)* |
| **P2** | *(e.g., Non-CS student, occasional driver)* | `UT-01: [ ]` `UT-02: [ ]` `UT-03: [ ]` `UT-04: [ ]` `UT-05: [ ]` | | `__ / 100` | |
| **P3** | | `UT-01: [ ]` `UT-02: [ ]` `UT-03: [ ]` `UT-04: [ ]` `UT-05: [ ]` | | `__ / 100` | |
| **P4** | | `UT-01: [ ]` `UT-02: [ ]` `UT-03: [ ]` `UT-04: [ ]` `UT-05: [ ]` | | `__ / 100` | |
| **P5** | | `UT-01: [ ]` `UT-02: [ ]` `UT-03: [ ]` `UT-04: [ ]` `UT-05: [ ]` | | `__ / 100` | |
| **P6** | *(Optional)* | `UT-01: [ ]` `UT-02: [ ]` `UT-03: [ ]` `UT-04: [ ]` `UT-05: [ ]` | | `__ / 100` | |

### Aggregate Summary (Complete After Sessions)
- **Total Participants:** `___`
- **Overall Task Success Rate:** `___%`
- **Mean SUS Score:** `___ / 100`
- **Top 3 Prioritized UI Refinements:**
  1. ________________________________________________
  2. ________________________________________________
  3. ________________________________________________
