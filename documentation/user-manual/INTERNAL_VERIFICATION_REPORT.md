# Internal documentation verification report

This report is for Blue Ocean Creatives. It is not part of the client user manual.

## Environment

- Application: Sky Printing Management System, current workspace at `C:\Users\home\Documents\BOC\sky-printing`.
- Commit reference: not available. The project directory is not a git repository.
- Documentation server: `http://localhost:3010`.
- Database used for screenshots and demonstration records: PostgreSQL `sky_printing_test` on `localhost:54329`.
- `current_database()` was checked as `sky_printing_test` before demonstration writes and again after the final document generation.
- The live Neon database was not used for demonstration records.
- Official client application URL: pending configuration. Localhost is not presented as the official URL.
- Document date: 22 December 2026.
- Client deliverables:
  - `documentation/user-manual/output/Sky_Printing_Management_System_User_Manual_By_Blue_Ocean_Creatives.docx`
  - `documentation/user-manual/output/Sky_Printing_Management_System_User_Manual_By_Blue_Ocean_Creatives.pdf`
- Final PDF page count: 129.
- Word and PDF generation: completed. The Word table of contents was updated before PDF export. Screenshots are embedded.

## Demonstration records verified in the test database

- Customer: Abel Trading PLC, order ORD-0047.
- Order total 20,000.00 ETB, advance required 8,000.00 ETB, paid 20,000.00 ETB.
- Payments: PAY-0058 5,000.00, PAY-0059 3,000.00, PAY-0060 12,000.00.
- Order status COMPLETED, store status RELEASED, fulfillment COLLECTED by Marta Collector.
- Purchase PUR-0007: 5,000.00 ETB, received, paid 4,000.00 ETB, outstanding 1,000.00 ETB.
- Material issue ISS-0010: issued 100, consumed 85, wasted 5, returned 10.
- A4 Printing Paper remaining quantity: 910.
- Active shelf assignments for ORD-0047: 0.
- Additional documentation lead LED-0004, Hanna Bekele, was saved and marked Contacted so the lead detail screenshots show a lead that has not been converted.

## Screenshots

- Screenshot directory: `documentation/user-manual/screenshots/`.
- PNG files present: 265, including annotated copies and working captures.
- Figures embedded in the manual: chapters 2 through 16, including 59 figures in the Reports chapter.
- Screenshots were captured from the running application. They are not generated interface replicas.
- Annotated screenshots use numbered orange markers. Callout boxes were removed where they covered labels or values.
- Login screenshots do not show a password.
- The client manual does not include localhost, database credentials, or the administrator password.

## Procedures verified through the browser

The following were exercised or captured in the running application during documentation:

- Sign in, dashboard, sidebar, notifications, account menu, and sign out.
- Lead registration, lead detail, mark contacted, lead conversion, and converted lead.
- Customer list, customer creation, customer detail, and customer payment history.
- Service list, service creation, and service detail.
- Direct order form, demonstration order quantities, 40 percent advance, full payment in advance, and design not required.
- Order confirmation, order detail, printable order, and customer follow-up.
- Advance payment, payment receipt, payment list, payment detail, outstanding balances, and final payment.
- Design queue before the advance was complete, design job, version upload, revision, approval, and approved design.
- Production queue, job detail, start production, material issue, reconciliation, completion, and completed jobs.
- Incoming orders, store receipt, stored orders, shelves, pickup blocked by an outstanding balance, pickup confirmation, and completed order.
- Delivery queue, delivery confirmation screen, and failed delivery list.
- Supplier creation, purchase form, immediate receipt, pending receipt, later receipt, and partial supplier payment.
- Stock items, categories, units, balances, receipts, issues, returns, adjustments, opening stock, and bin card.
- Each report in the Reports directory, plus Excel, PDF, and Print controls on the report page.
- Users, roles, activity logs, and settings.

## Procedures verified from stored test data

- ORD-0047 totals, payments, material reconciliation, paper balance, pickup, and shelf release were rechecked from `sky_printing_test` after the screenshots were taken.
- The chapter 15 figures in the manual match those stored results.

## Procedures verified only in part

- A direct order form was captured. A separate new direct order was not confirmed again after ORD-0047 was completed.
- The no-design and fully prepaid screenshots show the order form options. Those two orders were not taken through production, store receipt, and handover as separate completed orders.
- Delivery and failed-delivery screens were captured from existing training records. A new Abel delivery order was not created for this manual.
- Payment reversal is shown on the payment detail page. A reversal was not posted against the demonstration payments.
- Stock adjustment and opening stock forms were captured. A new adjustment was not posted against the demonstration paper balance.
- Report date filters were checked on the Leads Report and the Customer Payment Collections Report. The date fields do send From and To values. A collections filter for 21 December 2026 returned no records, while 22 December 2026 still included the demonstration payments.

## Missing or incomplete application functions

These items were not described as available in the client manual:

- No page for creating or editing cash and bank receiving accounts.
- No unit conversion-factor page. Units can be created, and items can have purchase and usage units, but a conversion such as 1 ream = 500 sheets cannot be entered on a dedicated screen.
- No payment-evidence upload on the payment form.
- No separate shelf-reassignment page. A failed delivery returns the order to Incoming Orders.
- The service form has no Active or Inactive control.
- Customer Payments has no search, date, or method filters.
- Activity Logs has a search box and no separate date or module filters.
- Stock Balances has All, Low Stock, and Out of Stock tabs and no search box.
- Reports provide Excel, PDF, and Print. CSV export is not available.
- There is no Administration report group.
- Some report columns display stored status values in capital letters, such as CONVERTED, VERIFIED, and DESPATCHED.

## Limitations that affect operation

- If an order requires design, Workflow stage can show Design before the advance is fully received. The next required action still asks for the remaining advance. The manual tells employees to follow Next required action.
- ORD-0036 is stored and still has 1,000.00 ETB outstanding. Its next required action text can say to record an advance payment, while the pickup page correctly shows that full payment has not been received. This is recorded here and is not presented as a normal instruction in the client manual.
- Some save actions previously showed a JSON error message even when the record was saved. Later captures reloaded the page and checked the stored record.
- The collections report is ordered by payment date, so the demonstration payments can appear below later payments from the same day.
- The training database also contains earlier fictional training records, including Scenario Customer. Those records appear in some unfiltered lists and reports.

## Unverified business processes

- End-to-end completion of a new order without design.
- End-to-end completion of a new fully prepaid order.
- End-to-end completion of a new delivery order, including failed delivery and shelf receipt after return.
- Authorized payment reversal of a posted demonstration payment.
- Unit conversion during purchase or issue, because no conversion factor could be entered on the current screens.

## Document review

- The PDF was checked for missing screenshot placeholders, localhost text, blank pages, cover content, contents, order-form figures, report figures, and the final checklist page.
- The demonstration order form in the manual shows 500 business cards, 300 brochures, total 20,000.00 ETB, advance 8,000.00 ETB, and remaining 12,000.00 ETB.
- The Leads Report figure was recaptured after LED-0004 and shows 4 leads.
- Tall form screenshots are scaled to fit the page. The demonstration quantities and totals remain visible.
- The client manual does not include this verification report.
