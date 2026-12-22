from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor
from PIL import Image

ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
OUT = ROOT / "output"
OUT.mkdir(exist_ok=True)
DOCX = OUT / "Sky_Printing_Management_System_User_Manual_By_Blue_Ocean_Creatives.docx"

NAVY = RGBColor(0x1C, 0x4E, 0x8C)
INK = RGBColor(0x22, 0x22, 0x22)
MUTED = RGBColor(0x55, 0x55, 0x55)

doc = Document()
figures = {}


def set_run_font(run, name="Calibri", size=11, bold=False, color=INK):
    run.font.name = name
    run._element.rPr.rFonts.set(qn("w:eastAsia"), name)
    run.font.size = Pt(size)
    run.bold = bold
    run.font.color.rgb = color


def shade(cell, hex_color):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), hex_color)
    shd.set(qn("w:val"), "clear")
    tcPr.append(shd)


def setup():
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.left_margin = Cm(1.8)
    section.right_margin = Cm(1.8)
    section.top_margin = Cm(1.8)
    section.bottom_margin = Cm(1.8)
    section.header_distance = Cm(0.8)
    section.footer_distance = Cm(0.8)
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    normal.font.color.rgb = INK
    normal.paragraph_format.space_after = Pt(8)
    normal.paragraph_format.line_spacing = 1.08
    for style_name, size in [("Heading 1", 18), ("Heading 2", 14), ("Heading 3", 12)]:
        style = doc.styles[style_name]
        style.font.name = "Lexend"
        style.font.color.rgb = NAVY
        style.font.size = Pt(size)
        style.font.bold = True
    section.different_first_page_header_footer = True
    header = section.header.paragraphs[0]
    header.text = "Sky Printing Management System  |  User Manual"
    header.alignment = WD_ALIGN_PARAGRAPH.LEFT
    for run in header.runs:
        set_run_font(run, size=9, color=MUTED)
    footer = section.footer.paragraphs[0]
    footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run = footer.add_run("Blue Ocean Creatives  ·  Page ")
    set_run_font(run, size=9, color=MUTED)
    first_footer = section.first_page_footer.paragraphs[0]
    first_footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
    first_run = first_footer.add_run("Blue Ocean Creatives")
    set_run_font(first_run, size=9, color=MUTED)
    fld = OxmlElement("w:fldChar")
    fld.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "end")
    run2 = footer.add_run()
    run2._r.append(fld)
    run2._r.append(instr)
    run2._r.append(fld2)


def p(text, size=11, bold=False, space=8):
    para = doc.add_paragraph()
    para.paragraph_format.space_after = Pt(space)
    run = para.add_run(text)
    set_run_font(run, size=size, bold=bold)
    return para


def h(text, level=1):
    doc.add_heading(text, level=level)


def bullet(text):
    para = doc.add_paragraph(style="List Bullet")
    para.clear()
    run = para.add_run(text)
    set_run_font(run)
    return para


def table(headers, rows):
    tbl = doc.add_table(rows=1 + len(rows), cols=len(headers))
    tbl.style = "Table Grid"
    for i, header in enumerate(headers):
        cell = tbl.rows[0].cells[i]
        cell.text = ""
        run = cell.paragraphs[0].add_run(header)
        set_run_font(run, size=10, bold=True, color=RGBColor(255, 255, 255))
        shade(cell, "1C4E8C")
    for r, row in enumerate(rows, start=1):
        for c, value in enumerate(row):
            cell = tbl.rows[r].cells[c]
            cell.text = ""
            run = cell.paragraphs[0].add_run(str(value))
            set_run_font(run, size=10)
    doc.add_paragraph()


def image_path(rel):
    annotated = SHOTS / "annotated" / rel
    original = SHOTS / rel
    if annotated.exists():
        return annotated
    return original


def figure(chapter, rel, caption, max_h=16.5):
    path = image_path(rel)
    if not path.exists():
        p(f"[Screenshot not available: {caption}]", bold=True)
        return
    figures.setdefault(chapter, 0)
    figures[chapter] += 1
    number = f"{chapter}.{figures[chapter]}"
    with Image.open(path) as img:
        width_px, height_px = img.size
    max_w = 17.2
    width_cm = max_w
    height_cm = width_cm * height_px / width_px
    if height_cm > max_h:
        height_cm = max_h
        width_cm = height_cm * width_px / height_px
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    para.paragraph_format.space_before = Pt(6)
    para.paragraph_format.space_after = Pt(2)
    para.paragraph_format.keep_together = True
    para.paragraph_format.keep_with_next = True
    para.add_run().add_picture(str(path), width=Cm(width_cm))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(10)
    cap.paragraph_format.keep_together = True
    run = cap.add_run(f"Figure {number} — {caption}")
    set_run_font(run, size=9, bold=True, color=NAVY)


def procedure(title, purpose, role, before, navigation, steps, expected, nxt, notes):
    h(title, 3)
    p(f"Purpose: {purpose}", bold=True, space=4)
    p(f"Responsible role: {role}", space=4)
    p(f"Before starting: {before}", space=4)
    p(f"Navigation: {navigation}", space=6)
    p("Procedure:", bold=True, space=4)
    for index, step in enumerate(steps, start=1):
        if isinstance(step, tuple):
            p(f"Step {index}: {step[0]}", space=4)
            figure(step[2], step[1], step[3])
        else:
            p(f"Step {index}: {step}", space=4)
    p(f"Expected result: {expected}", space=4)
    p(f"What happens next: {nxt}", space=4)
    p(f"Important notes: {notes}", space=8)


def toc():
    p("Contents", size=16, bold=True)
    paragraph = doc.add_paragraph()
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = r' TOC \o "1-2" \h \z \u '
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_sep)
    run._r.append(fld_end)
    doc.add_page_break()


def cover():
    for _ in range(6):
        doc.add_paragraph()
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("BLUE OCEAN CREATIVES")
    set_run_font(run, name="Lexend", size=12, bold=True, color=NAVY)
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("Sky Printing Management System")
    set_run_font(run, size=28, bold=True, color=NAVY)
    sub = doc.add_paragraph()
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = sub.add_run("USER MANUAL")
    set_run_font(run, size=22, bold=True, color=INK)
    doc.add_paragraph()
    for line in [
        "Prepared for: Sky Printing",
        "Prepared by: Blue Ocean Creatives",
        "Version: 1.0",
        "Date: 22 December 2026",
        "Web Application URL: Pending configuration",
    ]:
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = para.add_run(line)
        set_run_font(run, size=12)
    doc.add_page_break()


def chapter_1():
    h("1. About This Manual")
    h("1.1 Purpose of the system", 2)
    p("Sky Printing Management System helps Sky Printing record customer inquiries, prepare customer orders, collect payments, manage design and production, store finished orders, purchase materials, and review reports. The customer order remains the central record from confirmation until pickup or delivery.")
    h("1.2 Who should use this manual", 2)
    p("This manual is written for Customer Service, designers, design approvers, production staff, storekeepers, finance staff, purchasing staff, stock controllers, management, and system administrators. It uses the names of buttons and fields that appear on the screen.")
    h("1.3 Main business functions", 2)
    for item in [
        "Register leads and customers.",
        "Create and confirm customer orders.",
        "Record advance and final payments.",
        "Prepare, revise, and approve designs.",
        "Produce the order and account for materials.",
        "Receive finished orders into the shop Store and hand them over.",
        "Purchase materials and review stock.",
        "Review reports prepared from daily transactions.",
    ]:
        bullet(item)
    h("1.4 One business, different departments", 2)
    p("Sky Printing operates as one business. Customer Service, Design Room, Production, Store, Finance, Purchases, and Stock are departments of the same company. They are not separate branches. Employees do not create a new customer order in each department. Each department works on the same order.")
    h("1.5 Role-based access", 2)
    p("Each employee signs in with a personal account. The assigned role decides which menus and actions the employee can use. If a menu is missing, the employee should ask the system administrator to review the role.")
    table(
        ["Role", "Main responsibility"],
        [
            ["Customer Service", "Leads, customers, orders, and customer follow-up"],
            ["Finance", "Customer payments, outstanding balances, and supplier payments"],
            ["Designer", "Prepare and upload design versions"],
            ["Design Approver", "Review designs and record approval or revision"],
            ["Production Manager", "Assign, start, complete, and send production work"],
            ["Production Staff", "Carry out assigned production and material usage"],
            ["Storekeeper", "Receive finished orders, assign shelves, and confirm handover"],
            ["Purchaser", "Suppliers, purchases, and stock receipts"],
            ["Management", "Review queues, payments, production, and stock reports"],
            ["Super Admin", "Users, roles, settings, and full operational access"],
        ],
    )
    h("1.6 How to use this manual", 2)
    p("Each chapter explains one part of the system. Procedures start again at Step 1. Screenshots show the actual application. Demonstration records in this manual, such as Abel Trading PLC and ABC Printing Supplies, are fictional training examples.")
    h("1.7 Important terms", 2)
    table(
        ["Term", "Meaning"],
        [
            ["Lead", "A customer inquiry that has not yet become an order"],
            ["Customer order", "The central record for a confirmed printing job"],
            ["Advance", "The agreed amount that must be received before design or normal production"],
            ["Design version", "One uploaded artwork submission for an order"],
            ["Store", "The shop or office area where finished customer orders are kept"],
            ["Stock", "Raw materials and supplies used to produce orders"],
            ["Shelf", "The physical place in Store where a finished order is kept"],
            ["Outstanding balance", "The unpaid part of a customer order or supplier purchase"],
        ],
    )


def chapter_2():
    h("2. Getting Started")
    procedure(
        "Sign in",
        "Open the system with your own staff account.",
        "Every employee",
        "Ask the system administrator for your username and password. The official web address will be confirmed separately. Do not use a training address as the official company address.",
        "Open the confirmed application address.",
        [
            ("Open the sign-in page.", "01-getting-started/login-screen.png", 2, "Sign-in page"),
            "Enter your username or phone number.",
            "Enter your password. The password is hidden while you type.",
            "Click Sign in.",
        ],
        "The Dashboard opens.",
        "Use the sidebar to open the work assigned to your role.",
        "Do not share your password. If sign-in fails, check the username and password, then contact the system administrator.",
    )
    h("2.1 Sign in", 2)
    p("Use your own staff account. The official web address is pending configuration.")
    h("2.2 Dashboard", 2)
    p("The Dashboard shows live work queues. Each card opens the related list. Examples include New leads, Orders awaiting advance, Design jobs in progress, Orders awaiting Store receipt, Stored orders, Today's collected payments, Outstanding balances, and Low-stock items.")
    figure(2, "01-getting-started/dashboard.png", "Dashboard operational queues")
    h("2.3 Application navigation", 2)
    p("The left sidebar contains Dashboard, Customer Service, Design Room, Production, Store, Finance, Purchases, Stock, Reports, Administration, and Settings. Click a module name to expand its pages. The open page is highlighted. The top bar shows the current path, notifications, and your name and role.")
    figure(2, "01-getting-started/sidebar-customer-service.png", "Sidebar navigation")
    figure(2, "01-getting-started/notifications.png", "Notifications")
    figure(2, "01-getting-started/account-menu.png", "Account menu")
    h("2.4 Common page actions", 2)
    table(
        ["Action", "How it is used"],
        [
            ["Search", "Type in the search box above a list. Search sits with the other filters in a compact row."],
            ["Filters", "Use the labeled filters above a list or report. Ordinary filters stay side by side, including on a phone."],
            ["View", "Open the detail page of a record."],
            ["Edit", "Open the dedicated edit page when the record can still be changed."],
            ["Print", "Open the printable order, receipt, or bin card where the Print link is shown."],
            ["Export", "On reports, use Excel or PDF."],
            ["Back", "Return to the previous list. Back is on the right of the page heading."],
            ["Cancel", "Leave a form without saving."],
            ["Save", "Store the information entered on the form."],
            ["Confirm", "Complete an action such as Confirm order, Confirm receipt, or Confirm pickup."],
        ],
    )
    p("Not every list has every action. Customer Payments, for example, does not currently provide a search box. Stock Balances uses All, Low Stock, and Out of Stock tabs.")
    procedure(
        "Sign out",
        "Close your session so another person cannot use your account.",
        "Every employee",
        "Save any unfinished form first.",
        "Click your name in the top-right corner.",
        [
            "Click your name and role.",
            "Click Sign out.",
        ],
        "The sign-in page opens again.",
        "The next employee can sign in with their own account.",
        "Always sign out on a shared computer.",
    )
    figure(2, "01-getting-started/signed-out.png", "Sign-in page after signing out")


def chapter_3():
    h("3. Understanding the Complete Business Workflow")
    p("A customer inquiry or a direct order is recorded by Customer Service. After the order is confirmed, Finance records the agreed advance. If design is required, Design Room prepares the artwork and an authorized person records approval. Production then completes the job and sends the finished order to Store. Store confirms physical receipt and assigns one shelf. Customer Service contacts the customer. Finance records any remaining payment. Store completes pickup, or dispatches and later confirms delivery.")
    figure(3, "workflow-diagram.png", "Customer order and stock workflows")
    p("Purchasing and stock follow a separate path. A supplier sale is recorded as a purchase. Stock increases only when the materials are received. Production later issues materials from available stock. After use, Production records consumption, wastage, and returns.")
    p("The two workflows meet in Production. Production uses the approved customer order and the materials issued from Stock. The original customer order remains the central record. Departments do not create a second customer order for the same job.")
    p("Reports use the records created by these daily transactions. Confirmed order value is not the same as cash collected.")


def chapter_4():
    h("4. Initial System Configuration")
    p("One-time setup creates the records that daily work depends on. Daily operations then use those records. Recommended order:")
    for item in [
        "Business information in Settings.",
        "Roles and users.",
        "Units of measurement.",
        "Material categories and stock items.",
        "Service categories and services with prices.",
        "Suppliers.",
        "Shelves.",
    ]:
        bullet(item)
    p("Detailed steps for users, roles, services, items, suppliers, and shelves are in the later chapters. This chapter shows the setup screens.")
    figure(4, "12-settings/settings.png", "Business settings")
    figure(4, "02-configuration/units-list.png", "Units of measurement")
    figure(4, "02-configuration/categories-list.png", "Material categories")
    figure(4, "03-customer-service/services-list.png", "Services and pricing")
    figure(4, "08-purchases/suppliers-list.png", "Suppliers")
    figure(4, "07-store/shelves-list.png", "Shelves")
    p("Cash and bank receiving accounts are used when payments are recorded. The current application does not provide a separate page for creating or editing those accounts. Ask the system administrator if a receiving account is missing.")
    p("A unit conversion, such as 1 ream = 500 sheets, is required only when a purchase or issue uses a unit that is different from the item base unit. The current screens let you create units and choose purchase and usage units on an item. There is no conversion-factor page. Until a conversion is configured by an administrator, use the item base unit for purchases and issues.")


def chapter_5():
    h("5. Customer Service")
    h("5.1 Leads", 2)
    p("A lead is a manually registered inquiry. Website inquiries are entered by staff. The system creates the lead reference and starts the lead as New. Contact name is required, and at least a phone number or email is required. A direct order does not need a lead. A converted lead cannot be converted again.")
    procedure(
        "Register a new lead",
        "Record a customer inquiry for follow-up.",
        "Customer Service",
        "Know the contact name and at least one contact method.",
        "Customer Service → Leads → New Lead",
        [
            ("Open Leads and click New Lead.", "03-customer-service/lead-list.png", 5, "Leads list"),
            ("Enter the contact and inquiry details.", "03-customer-service/create-lead-filled.png", 5, "New lead form"),
            "Select Lead source, such as Website, Walk-in, or Phone.",
            "Select a requested service, or describe a custom request.",
            "Select Assigned to and set a Follow-up date if needed.",
            "Click Save Lead.",
        ],
        "The lead is saved with an automatic reference and status New.",
        "Customer Service can mark the lead contacted, record a discussion, close it, or convert it to an order.",
        "Do not leave both phone and email empty.",
    )
    figure(5, "03-customer-service/lead-detail.png", "New lead details")
    figure(5, "03-customer-service/lead-contacted.png", "Lead marked contacted")
    p("On the lead page, click Mark contacted after the first contact. Click Mark in discussion when the inquiry is being discussed. To close an unsuccessful inquiry, enter a reason under Close as unsuccessful and click Close inquiry. Use Edit while the lead is not converted. Use Record communication to save a phone call or other discussion.")
    figure(5, "03-customer-service/lead-communication.png", "Recording a lead discussion")
    procedure(
        "Convert a lead into a customer order",
        "Turn a confirmed inquiry into the central customer order.",
        "Customer Service",
        "The lead must not already be converted or closed as unsuccessful.",
        "Open the lead and click Convert to Order.",
        [
            ("Open the lead and click Convert to Order.", "03-customer-service/lead-convert-action.png", 5, "Convert to Order"),
            ("Complete the order form.", "03-customer-service/order-from-lead.png", 5, "Order created from a lead"),
            "Save the draft or confirm the order.",
        ],
        "The lead status becomes Converted and the order is linked to the lead.",
        "Finance sees the order after confirmation if an advance is still outstanding.",
        "Do not convert the same lead a second time.",
    )
    figure(5, "03-customer-service/lead-conversion.png", "Converted lead linked to the order")
    h("5.2 Customers", 2)
    p("Search for an existing customer before creating a new one. The system rejects a new active customer that uses the same phone number or email as another active customer.")
    figure(5, "03-customer-service/customers-list.png", "Customer list")
    figure(5, "03-customer-service/customer-create-filled.png", "Creating a business customer")
    figure(5, "03-customer-service/customer-detail.png", "Customer details")
    figure(5, "03-customer-service/customer-payments.png", "Customer payment history")
    p("Open the customer to review orders, payments, and outstanding balances when your role allows it. Use Edit to change contact information or to set the customer Inactive.")
    h("5.3 Services and Pricing", 2)
    p("Printing services are sold to customers. They are not stock items. Create a service category first, then create the service, pricing unit, standard price, and default design requirement. Changing a catalog price does not change the agreed price already saved on an earlier order.")
    figure(5, "03-customer-service/service-create-filled.png", "Creating a service")
    figure(5, "03-customer-service/service-detail.png", "Service details")
    p("The service form does not currently show an Active or Inactive control. Service status is visible on the list and detail page.")
    h("5.4 Creating a customer order", 2)
    p("An order can start from a lead or as a direct order. Search for the customer, add service lines, enter quantities and agreed prices, record specifications, choose whether design is required, set the advance, and choose pickup or delivery.")
    figure(5, "03-customer-service/direct-order-create.png", "Direct order form")
    figure(5, "03-customer-service/order-create-services.png", "Demonstration order services and totals")
    figure(5, "03-customer-service/order-form-full.png", "Demonstration order with 40 percent advance, Save draft, and Confirm order")
    table(
        ["Field", "Required", "Meaning"],
        [
            ["Customer", "Yes", "The existing customer for this order"],
            ["Service, quantity, and price", "Yes", "Each requested printing service"],
            ["Design required", "Yes", "Whether Design Room must prepare artwork"],
            ["Approval policy", "Yes", "Internal, Customer, or Internal and customer"],
            ["Advance", "Yes", "The agreed payment arrangement"],
            ["Customer pickup or Delivery", "Yes", "How the finished order will be handed over"],
            ["Expected completion", "No", "The planned completion date"],
            ["Artwork attachments", "No", "Files supplied by the customer"],
        ],
    )
    p("Save draft keeps the order editable. Confirm order sends the order into the live workflow. After confirmation, Finance can see the order when the required advance is still outstanding.")
    p("The Advance list includes 40% advance, 50% advance, 60% advance, Full payment in advance, Custom percentage, and Custom amount. The form shows the calculated advance and remaining amount.")
    figure(5, "03-customer-service/order-draft.png", "Draft order")
    figure(5, "03-customer-service/order-confirmed.png", "Confirmed order awaiting the next action")
    h("5.5 Customer order details", 2)
    p("The order page shows the customer, workflow stage, payment summary, design, production, store, shelf, and the next required action. Tabs show Overview, Design, Production, Payments, Materials, Fulfillment, and History. Payment amounts are hidden from employees who are not allowed to view payments.")
    figure(5, "03-customer-service/order-detail.png", "Customer order details")
    p("If the order requires design, Workflow stage may show Design before the advance is complete. Follow Next required action. Design and production stay blocked until the agreed advance is received.")
    figure(5, "03-customer-service/print-order.png", "Printable customer order")
    h("5.6 Customer follow-ups", 2)
    p("Ready orders appear in Customer Follow-ups after Store confirms receipt and assigns a shelf. Recording a phone call does not confirm pickup.")
    figure(5, "03-customer-service/follow-ups.png", "Customer follow-up queue")
    figure(5, "03-customer-service/follow-up-call.png", "Recording a customer phone call")
    p("Open Record communication, select the order, choose Phone or another method, record the outcome, and save. Use Pickup scheduled or Delivery arranged when the customer agrees the handover plan.")


def chapter_6():
    h("6. Finance")
    h("6.1 Understanding payment arrangements", 2)
    p("The payment arrangement is the agreed plan. Actual payments are separate transactions.")
    table(
        ["Item", "Example"],
        [
            ["Order total", "20,000 ETB"],
            ["Advance arrangement", "40%"],
            ["Required advance", "8,000 ETB"],
            ["Remaining payment", "12,000 ETB"],
        ],
    )
    p("Advance shortfall is the unpaid part of the required advance. Remaining balance is the unpaid part of the whole order. Design cannot begin before the required advance is received. Normal production also requires the agreed advance.")
    h("6.2 Recording advance payments", 2)
    procedure(
        "Record an advance payment",
        "Record money actually received against the customer order.",
        "Finance",
        "The order must be confirmed and still have an outstanding balance.",
        "Finance → Outstanding Balances, or Finance → Customer Payments → Record Payment",
        [
            ("Open the order balance and choose Record Payment.", "04-finance/balances-awaiting-advance.png", 6, "Orders awaiting payment"),
            ("Enter the actual amount and payment method.", "04-finance/advance-payment-first.png", 6, "Recording the first advance payment"),
            "Select a receiving account when the method is Bank.",
            "Enter a transaction reference if one is available.",
            "Click Save Payment.",
        ],
        "The payment is posted and the order balance is updated.",
        "When the required advance is fully received, Design Room or Production can start.",
        "Several payments can add up to the required advance. For example, 5,000 ETB followed by 3,000 ETB satisfies an 8,000 ETB advance.",
    )
    figure(6, "13-complete-workflow/advance-shortfall.png", "Advance shortfall after the first payment")
    figure(6, "04-finance/advance-payment-receipt.png", "Saved payment record")
    figure(6, "04-finance/print-receipt.png", "Printable payment receipt")
    h("6.3 Customer payments", 2)
    p("Customer Payments lists posted payments. Search by payment, customer, or order, and filter by status or method. Open a payment to review it and print the receipt. An authorized employee can reverse a payment by entering a reversal reason. Do not delete posted financial records.")
    figure(6, "04-finance/payments-list.png", "Customer payment list")
    figure(6, "04-finance/payment-detail.png", "Payment details and reversal")
    h("6.4 Outstanding balances", 2)
    p("Outstanding Balances has tabs for Awaiting Advance, Partially Paid, Ready Orders Awaiting Final Payment, and All Outstanding Balances. Use Record Payment on the order row.")
    figure(6, "04-finance/ready-awaiting-final-payment.png", "Ready orders awaiting final payment")
    h("6.5 Final payment", 2)
    p("A finished order can be physically ready and still unpaid. The pickup page then shows Full payment received: No, with the outstanding amount. Pickup and delivery dispatch stay blocked until the outstanding balance is zero.")
    figure(6, "07-store/pickup-blocked-ready-unpaid.png", "Pickup blocked while a stored order still has a balance")
    figure(6, "04-finance/final-payment.png", "Final payment recorded")
    figure(6, "04-finance/order-payments-tab.png", "Demonstration order payments totaling 20,000 ETB")
    h("6.6 Purchase payments", 2)
    p("Purchase Payments lists supplier purchases that still have a balance. Record a full or partial payment. A supplier payment does not increase stock. Stock increases only when the purchase is received.")
    figure(6, "04-finance/purchase-payments-list.png", "Outstanding supplier purchases")
    figure(6, "04-finance/purchase-payment-form.png", "Recording a supplier payment")


def chapter_7():
    h("7. Design Room")
    h("7.1 Understanding design jobs", 2)
    p("Design jobs are created from customer orders that require design. The job appears after the required advance is received. Orders that do not require design go to Production after the advance is satisfied.")
    h("7.2 Managing design jobs", 2)
    figure(7, "05-design/design-blocked-before-full-advance.png", "Design queue before the advance is complete")
    figure(7, "05-design/design-jobs.png", "Design jobs")
    procedure(
        "Prepare and submit a design",
        "Create the artwork for a customer order.",
        "Designer, with assignment by an authorized employee",
        "The order advance must be satisfied and the design job must exist.",
        "Design Room → Design Jobs, then open the job.",
        [
            ("Open the design job and review the customer requirements.", "05-design/design-job-detail.png", 7, "Design job details"),
            "Select a designer and click Assign designer.",
            "Click Start design.",
            ("Upload the completed design and click Submit for Approval.", "05-design/design-version-upload.png", 7, "Uploading a design version"),
        ],
        "The version is saved and the job waits for approval.",
        "A design approver reviews the submitted version.",
        "Previous versions remain on the job.",
    )
    h("7.3 Design revisions", 2)
    p("If a revision is requested, the designer reviews the comments, starts the work again, uploads a new version, and submits it. The earlier version stays in the record.")
    figure(7, "05-design/design-revision-required.png", "Design returned for revision")
    figure(7, "05-design/design-version-revised.png", "Uploading a revised version")
    h("7.4 Design approvals", 2)
    p("Open Design Approvals and review the latest version. Internal approval and recorded customer approval are different. Record customer approval only after the customer has actually confirmed the design. Production receives the approved version.")
    figure(7, "05-design/design-approvals.png", "Designs awaiting approval")
    figure(7, "05-design/design-review.png", "Reviewing a submitted design")
    figure(7, "05-design/design-customer-approval.png", "Recording customer approval")
    figure(7, "05-design/design-internal-approval.png", "Recording internal approval")
    figure(7, "05-design/design-approved.png", "Approved design job")
    p("If the order approval policy is Internal, internal approval is required. If the policy is Customer, recorded customer approval is required. If the policy is Internal and customer, both are required. Comments are required when requesting a revision or rejecting a design.")


def chapter_8():
    h("8. Production")
    p("Production jobs come from eligible customer orders. An order with two service lines creates two production jobs. Both jobs must be completed before the whole order can be sent to Store.")
    figure(8, "06-production/production-queue.png", "Production queue")
    figure(8, "06-production/production-job-detail.png", "Production job details")
    procedure(
        "Start production",
        "Begin work on an eligible production job.",
        "Production Manager or assigned production employee",
        "The advance must be satisfied. If design is required, the design must be approved.",
        "Production → Production Orders, then open the job.",
        [
            "Review the customer order, specifications, quantities, and approved artwork.",
            "Assign the responsible employee if needed.",
            "Click Start production.",
        ],
        "The job status becomes In production.",
        "Materials can be issued to the job.",
        "Starting production does not by itself reduce stock.",
    )
    figure(8, "06-production/production-started.png", "Production started")
    procedure(
        "Issue materials",
        "Give production the materials needed for the job.",
        "Production or stock employee with issue permission",
        "The item must exist and enough stock must be available.",
        "Open the production job and click Issue materials, or Production → Material Usage → Issue materials.",
        [
            ("Select the job, item, and quantity.", "06-production/production-material-issue.png", 8, "Issuing materials to production"),
            "Review the available quantity.",
            "Click Issue materials.",
        ],
        "Stock is reduced once when the materials are issued.",
        "Production later records what was consumed, wasted, and returned.",
        "Do not issue the same materials again to record consumption.",
    )
    procedure(
        "Reconcile consumption, wastage, and returns",
        "Account for every issued quantity.",
        "Production",
        "Materials must already have been issued.",
        "Production → Material Usage → Reconcile",
        [
            ("Enter consumed, wasted, and returned quantities.", "06-production/material-reconciliation.png", 8, "Material reconciliation"),
            "Click Post reconciliation.",
        ],
        "Returned unused material goes back to stock. Consumed and wasted quantities are recorded against the issue.",
        "The job can be completed after issued quantities are fully accounted for.",
        "Example: 100 sheets issued, 85 consumed, 5 wasted, and 10 returned. Net stock reduction is 90 sheets. Consumed and wasted quantities are not deducted again.",
    )
    figure(8, "06-production/material-reconciled.png", "Reconciled material issue")
    procedure(
        "Complete production and send the order to Store",
        "Finish production work and hand the complete order to Store.",
        "Production Manager",
        "Every production job on the order must be complete, and issued materials must be reconciled.",
        "Open the production job.",
        [
            "Enter quality check notes if needed.",
            "Click Complete production.",
            "When every job on the order is complete, click Send complete order to Store.",
        ],
        "Production is complete. The order then waits for Store receipt.",
        "Store confirms that the finished order has physically arrived.",
        "Production completion is not the same as Store receipt.",
    )
    figure(8, "06-production/production-completed.png", "Production job ready to complete")
    figure(8, "06-production/completed-jobs.png", "Completed production jobs")


def chapter_9():
    h("9. Store")
    p("Store is the Sky Printing shop or office where finished customer orders are kept before pickup or delivery. Store is not the raw-material Stock module.")
    h("9.1 Incoming orders", 2)
    procedure(
        "Receive a completed order",
        "Confirm that the finished order has physically arrived and assign one shelf.",
        "Storekeeper",
        "Production must already have sent the complete order to Store.",
        "Store → Incoming Orders → Receive",
        [
            ("Open Incoming Orders.", "07-store/incoming-orders.png", 9, "Incoming orders"),
            ("Review the order, assign one shelf, and click Confirm receipt.", "07-store/store-receipt.png", 9, "Receiving an order and assigning a shelf"),
        ],
        "The order appears in Stored Orders, the shelf occupancy is updated, and Customer Service can follow up.",
        "Customer Service contacts the customer. Finance may still need to collect the remaining balance.",
        "One customer order can occupy only one active shelf. Several orders may share the same shelf.",
    )
    h("9.2 Stored orders", 2)
    p("Search Stored Orders by order reference, customer name, phone number, or shelf. Physical readiness is not the same as payment readiness.")
    figure(9, "07-store/stored-order-shelf.png", "Stored order on Shelf 2")
    figure(9, "07-store/stored-order-detail.png", "Stored order readiness")
    figure(9, "07-store/stored-unpaid-search.png", "Physically ready order still awaiting payment")
    figure(9, "07-store/pickup-queue.png", "Pickup and Delivery queue")
    h("9.3 Shelves", 2)
    p("Create shelves before receiving finished orders. Open a shelf to see the orders currently stored there. Historical assignments remain after pickup. Do not deactivate a shelf that still holds an order. The current shelf screens do not provide a separate reassignment page. A returned delivery comes back to Incoming Orders and is received onto a shelf again.")
    figure(9, "07-store/shelf-create.png", "Creating a shelf")
    figure(9, "07-store/shelves-after-pickup.png", "Shelf list after handover")
    h("9.4 Customer pickup", 2)
    procedure(
        "Confirm customer pickup",
        "Hand over the complete finished order.",
        "Storekeeper",
        "Production must be complete, Store must have received the order, and the outstanding balance must be zero.",
        "Store → Pickup & Delivery → Confirm pickup",
        [
            ("Open the pickup page and check the four readiness lines.", "07-store/pickup-ready.png", 9, "Pickup readiness checks"),
            ("Enter the collector name and phone, then click Confirm pickup.", "07-store/confirm-pickup.png", 9, "Confirming full pickup"),
        ],
        "The order is completed, the shelf is released, and the handover history is kept.",
        "The completed order remains available for review.",
        "The collector may be different from the ordering customer. Partial pickup is not allowed.",
    )
    figure(9, "07-store/completed-order.png", "Completed order after pickup")
    h("9.5 Delivery", 2)
    p("For a delivery order, open Pickup & Delivery, choose Prepare delivery, enter the recipient, phone, and address, and click Confirm dispatch. Dispatch does not complete the order. Later, open the dispatched record and click Confirm delivery or Record failed delivery. A failure reason is required. A failed delivery remains incomplete until it is resolved.")
    figure(9, "16-alternatives/out-for-delivery-queue.png", "Orders currently out for delivery")
    figure(9, "16-alternatives/delivery-confirmation.png", "Delivery confirmation")


def chapter_10():
    h("10. Purchases")
    h("10.1 Suppliers", 2)
    p("Open Purchases → Suppliers to create, edit, and review suppliers. The supplier page shows purchase history and outstanding balance.")
    figure(10, "08-purchases/supplier-create-filled.png", "Creating a supplier")
    figure(10, "08-purchases/supplier-detail.png", "Supplier details")
    procedure(
        "Create a purchase",
        "Record materials bought from a supplier.",
        "Purchaser",
        "The supplier and stock items must already exist.",
        "Purchases → Purchases → New Purchase",
        [
            ("Enter the supplier, invoice, and purchase lines.", "08-purchases/purchase-create-filled.png", 10, "Purchase form"),
            "Choose Purchase pending receipt or Purchase and receive now.",
            "Click Save Purchase.",
        ],
        "The purchase is saved. Stock increases only if the materials are received.",
        "Finance can record a supplier payment. Store or purchasing staff receive the materials when they arrive.",
        "Registering an unreceived purchase must not increase available stock.",
    )
    figure(10, "08-purchases/purchase-received.png", "Purchase received immediately")
    figure(10, "08-purchases/purchase-pending-detail.png", "Purchase waiting for receipt")
    figure(10, "08-purchases/purchase-receive-later.png", "Receiving a purchase later")
    figure(10, "08-purchases/purchase-partial-payment.png", "Purchase after a partial supplier payment")
    p("Open the purchase to review received quantities, payments, and the remaining supplier balance.")


def chapter_11():
    h("11. Stock")
    p("Stock holds raw materials and supplies. Creating an item does not mean the material is already in the store room.")
    figure(11, "09-stock/items-list.png", "Stock items")
    figure(11, "09-stock/item-create-filled.png", "Creating a stock item")
    figure(11, "09-stock/item-detail.png", "Stock item details")
    figure(11, "02-configuration/category-create.png", "Creating a material category")
    figure(11, "02-configuration/unit-create.png", "Creating a unit")
    p("Units such as Sheet, Ream, Liter, and Milliliter can be created. Use the same unit as the item base unit unless a conversion has been configured.")
    figure(11, "09-stock/stock-balances-final.png", "Stock balances")
    p("Stock Balances shows available quantity, minimum stock, and status. Use the Low Stock and Out of Stock tabs. Open Bin card from the item row.")
    figure(11, "09-stock/stock-receipts.png", "Stock receipts")
    p("Stock receipts come from received purchases or authorized opening stock. Do not receive the same purchase twice.")
    figure(11, "09-stock/stock-issues.png", "Stock issues")
    p("Stock Issues and Production Material Usage are the same issue records. Issue materials once from the production job.")
    figure(11, "09-stock/stock-returns.png", "Stock returns")
    figure(11, "09-stock/return-create.png", "Recording a stock return")
    p("A return must refer to the original issue and cannot exceed the quantity still eligible to return.")
    figure(11, "09-stock/stock-adjustments.png", "Stock adjustments")
    figure(11, "09-stock/adjustment-create.png", "Creating a stock adjustment")
    figure(11, "09-stock/opening-stock.png", "Recording opening stock")
    p("Use adjustments only for legitimate corrections, with a reason. Do not use an adjustment in place of a purchase or a normal production issue.")
    figure(11, "09-stock/bin-card-a4.png", "Bin card for A4 Printing Paper")
    figure(11, "09-stock/print-bin-card.png", "Printable bin card")
    p("In the demonstration example, 1,000 sheets were received, 100 sheets were issued, and 10 sheets were returned. The closing balance is 910 sheets. The bin card shows the receipt, the production issue, the return, and the running balance.")


def chapter_12():
    h("12. Reports")
    p("Open Reports to see the report directory. Each report page has a report type, the filters that apply to that report, and Excel, PDF, and Print buttons. Date filters appear only when the report uses dates. Current stock and current balance reports do not show a date range. CSV export is not available. Confirmed order value is not cash received.")
    p("Management and the responsible department use these reports. The columns below are the columns shown on the report. Totals appear above the table, such as Collected, Outstanding, or Confirmed order value.")
    figure(12, "10-reports/reports-directory.png", "Reports directory")
    groups = [
        ("Customer Service", [
            ("Leads Report", "customer-service-leads.png", "Lead references, sources, and statuses"),
            ("Lead Conversion Report", "customer-service-lead-conversion.png", "How many inquiries became orders"),
            ("Customer Report", "customer-service-customers.png", "Registered customers"),
            ("Customer Order Report", "customer-service-orders.png", "Customer orders and totals"),
            ("Orders by Service", "customer-service-orders-by-service.png", "Order lines grouped by service"),
            ("Orders by Status", "customer-service-orders-by-status.png", "Orders grouped by status"),
            ("Overdue Orders", "customer-service-overdue-orders.png", "Orders past the expected date"),
            ("Customer Follow-up Report", "customer-service-follow-ups.png", "Recorded customer communications"),
        ]),
        ("Design Room", [
            ("Design Jobs Report", "design-design-jobs.png", "Design jobs and statuses"),
            ("Designer Workload Report", "design-designer-workload.png", "Work assigned to designers"),
            ("Pending Approvals Report", "design-pending-approvals.png", "Designs waiting for a decision"),
            ("Design Approval History", "design-approval-history.png", "Recorded approval decisions"),
            ("Revision Report", "design-revisions.png", "Revision requests"),
            ("Design Completion Report", "design-design-completion.png", "Completed design work"),
        ]),
        ("Production", [
            ("Production Orders Report", "production-production-orders.png", "Production jobs"),
            ("Production Progress Report", "production-production-progress.png", "Jobs still in progress"),
            ("Completed Production Report", "production-completed-production.png", "Completed production jobs"),
            ("Overdue Production Jobs", "production-overdue-production.png", "Late production jobs"),
            ("Material Usage Report", "production-material-usage.png", "Issued materials"),
            ("Wastage Report", "production-wastage.png", "Recorded wastage"),
            ("Production Material Reconciliation Report", "production-material-reconciliation.png", "Issued, consumed, wasted, and returned quantities"),
        ]),
        ("Store", [
            ("Incoming Orders Report", "store-incoming-orders.png", "Orders waiting for Store receipt"),
            ("Stored Orders Report", "store-stored-orders.png", "Orders currently in Store"),
            ("Shelf Occupancy Report", "store-shelf-occupancy.png", "Shelves and stored orders"),
            ("Uncollected Orders Report", "store-uncollected-orders.png", "Ready orders not yet collected"),
            ("Storage Duration Report", "store-storage-duration.png", "How long orders have been stored"),
            ("Customer Pickup Report", "store-pickups.png", "Completed pickups"),
            ("Delivery Report", "store-deliveries.png", "Delivery records"),
            ("Failed and Returned Deliveries Report", "store-failed-deliveries.png", "Failed or returned deliveries"),
        ]),
        ("Finance", [
            ("Confirmed Order Value Report", "finance-order-value.png", "Confirmed order totals, not cash collected"),
            ("Customer Payment Collections Report", "finance-collections.png", "Payments actually collected"),
            ("Advance Payment Report", "finance-advances.png", "Advance receipts"),
            ("Outstanding Customer Balance Report", "finance-outstanding.png", "Unpaid customer balances"),
            ("Final Payment Pending Report", "finance-final-payment-pending.png", "Ready orders still awaiting final payment"),
            ("Purchase Payment Report", "finance-purchase-payments.png", "Supplier payments"),
            ("Supplier Outstanding Balance Report", "finance-supplier-outstanding.png", "Unpaid supplier balances"),
            ("Payment Reversal Report", "finance-payment-reversals.png", "Reversed payments"),
        ]),
        ("Purchases", [
            ("Purchases Report", "purchases-purchases.png", "Purchase records"),
            ("Purchases by Supplier", "purchases-purchases-by-supplier.png", "Purchases grouped by supplier"),
            ("Purchases by Item", "purchases-purchases-by-item.png", "Purchases grouped by item"),
            ("Pending Receipt Report", "purchases-pending-receipt.png", "Purchases not yet received"),
            ("Purchase Payment Status Report", "purchases-purchase-payment-status.png", "Supplier payment status"),
            ("Supplier Purchase History", "purchases-supplier-history.png", "Purchase history by supplier"),
        ]),
        ("Stock", [
            ("Inventory Balance Report", "stock-inventory-balance.png", "Current available quantities"),
            ("Inventory Movement Report", "stock-inventory-movement.png", "Stock movements"),
            ("Stock Receipt Report", "stock-stock-receipts.png", "Received stock"),
            ("Stock Issue Report", "stock-stock-issues.png", "Issued stock"),
            ("Stock Return Report", "stock-stock-returns.png", "Returned stock"),
            ("Stock Adjustment Report", "stock-stock-adjustments.png", "Authorized adjustments"),
            ("Opening Stock Report", "stock-opening-stock.png", "Opening stock records"),
            ("Low Stock Report", "stock-low-stock.png", "Items at or below minimum stock"),
            ("Out of Stock Report", "stock-out-of-stock.png", "Items with no available quantity"),
            ("Bin Card Report", "stock-bin-card.png", "Item ledger"),
            ("Material Wastage Report", "stock-material-wastage.png", "Material wastage"),
        ]),
    ]
    section_no = 1
    for title, reports in groups:
        h(f"12.{section_no} {title} reports", 2)
        section_no += 1
        p(f"Open Reports, then {title}. Choose the report type. Set the filters shown for that report, then use Excel, PDF, or Print. From date cannot be later than To date.")
        table(["Report", "What it shows"], [[name, meaning] for name, _, meaning in reports])
        for name, filename, meaning in reports:
            p(f"{name}: {meaning}.", space=4)
            figure(12, f"10-reports/{filename}", name, max_h=11.2)
    p("Report statuses are shown in readable form, such as Paid, Partially paid, Received, and In stock. Money values use thousands separators. Inventory quantities include the unit. If a report is empty, reset the filters, confirm that transactions exist, and check that your role can view reports.")
    p("There is no separate Administration report group. User and activity review is done in Administration.")
    figure(12, "13-complete-workflow/report-order-value.png", "Confirmed order value after the demonstration order")
    figure(12, "13-complete-workflow/report-collections.png", "Customer payment collections")
    figure(12, "13-complete-workflow/order-payments-tab.png", "Demonstration payments on the completed order")
    p("The collections report is ordered by payment date. A payment dated earlier can appear below payments recorded later. Open the order Payments tab when you need the payments for one order. The demonstration order payments are PAY-0058 for 5,000 ETB, PAY-0059 for 3,000 ETB, and PAY-0060 for 12,000 ETB.")
    figure(12, "13-complete-workflow/report-inventory.png", "Inventory balance after the demonstration")


def chapter_13():
    h("13. Administration")
    h("13.1 Users", 2)
    p("Open Administration → Users → New User. Enter the name, username, password, role, and department. The password must contain at least 4 characters. Share the password privately. Do not write passwords in screenshots or shared notes. Use Edit to change the role or to set the user Inactive.")
    figure(13, "11-administration/users-list.png", "Users")
    figure(13, "11-administration/user-create.png", "Creating a user")
    h("13.2 Roles and permissions", 2)
    p("Open Administration → Roles & Permissions. Create a role, select the permissions, and save it. Then assign the role to employees. Permissions decide which modules and actions an employee can use.")
    figure(13, "11-administration/roles-list.png", "Roles and permissions")
    figure(13, "11-administration/role-create.png", "Creating a role")
    table(
        ["Role", "Typical access"],
        [
            ["Customer Service", "Leads, customers, orders, services view, follow-ups"],
            ["Finance", "Payments, balances, purchase payments, finance reports"],
            ["Designer", "Design jobs and design file upload"],
            ["Design Approver", "Design review and approval"],
            ["Production Manager", "Production assignment, completion, and material review"],
            ["Production Staff", "Assigned production work and material usage"],
            ["Storekeeper", "Store receipt, shelves, pickup, and delivery"],
            ["Purchaser", "Suppliers, purchases, and stock receipts"],
            ["Management", "Oversight, reports, and activity review"],
            ["Super Admin", "All permissions"],
        ],
    )
    h("13.3 Activity logs", 2)
    p("Open Administration → Activity Logs to review who performed an action, when it happened, and which module was affected. The current page provides a search box. It does not provide separate date or module filters.")
    figure(13, "11-administration/activity-logs.png", "Activity logs")


def chapter_14():
    h("14. Settings")
    p("Only a system administrator should change Settings. The current Settings page includes business name, address, phone, email, currency, default advance, payment verification, default approval policy, low-stock notification, maximum upload size, and order prefix.")
    figure(14, "12-settings/settings.png", "Settings")
    p("The Settings page includes Business Name, Business Address, Business Phone, Business Email, Currency, Default Advance Preset, Require Payment Verification, Default Approval Policy, Notify Low Stock, Max Upload Mb, and Order Prefix.")
    p("Service prices, stock items, shelves, and users are maintained in their own modules, not in Settings. After changing settings, click Save settings.")


def chapter_15():
    h("15. Complete Practical Business Example")
    p("This chapter follows one fictional demonstration order from the purchase of paper to customer pickup. The names Abel Trading PLC, ABC Printing Supplies, A4 Printing Paper, Business Card Printing, Brochure Printing, and Shelf 2 are demonstration records.")
    h("15.1 Purchase", 2)
    p("ABC Printing Supplies sold 1,000 sheets of A4 Printing Paper at 5 ETB per sheet. The purchase total was 5,000 ETB. The purchase was received immediately. The paper balance became 1,000 sheets. Two supplier payments of 2,000 ETB were recorded. The purchase then showed 4,000 ETB paid and 1,000 ETB outstanding. The supplier payments did not change the paper quantity.")
    figure(15, "13-complete-workflow/purchase-received.png", "Demonstration purchase received")
    figure(15, "13-complete-workflow/stock-after-purchase.png", "Paper balance after receipt")
    figure(15, "13-complete-workflow/supplier-partial-payment.png", "Supplier balance after partial payment")
    h("15.2 Inquiry and order", 2)
    p("A website inquiry from Abel Trading PLC was entered manually and converted to order ORD-0047. The order contained 500 business cards at 10 ETB and 300 brochures at 50 ETB. The order total was 20,000 ETB. The advance was 40 percent, so 8,000 ETB was required and 12,000 ETB remained. Design was required, and the customer chose pickup.")
    figure(15, "13-complete-workflow/order-create.png", "Demonstration order services")
    figure(15, "13-complete-workflow/order-form-full.png", "Demonstration order total, 40 percent advance, and confirmation buttons")
    figure(15, "13-complete-workflow/order-confirmed.png", "Confirmed demonstration order")
    h("15.3 Advance payment", 2)
    p("Finance recorded 5,000 ETB. The advance shortfall was 3,000 ETB, and design had not started. Finance then recorded 3,000 ETB. The required advance was satisfied and the design job opened.")
    figure(15, "13-complete-workflow/advance-shortfall.png", "Advance shortfall of 3,000 ETB")
    figure(15, "13-complete-workflow/advance-satisfied.png", "Advance satisfied and design opened")
    h("15.4 Design", 2)
    p("A designer was assigned, the first version was submitted, a revision was requested, a second version was submitted, and the revised version was approved.")
    figure(15, "13-complete-workflow/design-approved.png", "Approved demonstration design")
    h("15.5 Production and materials", 2)
    p("Production issued 100 sheets to the first production job. The job recorded 85 sheets consumed, 5 sheets wasted, and 10 sheets returned. Both production jobs were completed and the order was sent to Store. The paper balance became 910 sheets. These quantities demonstrate the software workflow. They are not a manufacturing formula for the printed products.")
    figure(15, "13-complete-workflow/material-reconciliation.png", "Demonstration material reconciliation")
    h("15.6 Store, follow-up, payment, and pickup", 2)
    p("Store received the order and assigned Shelf 2. Customer Service recorded a phone call. Pickup was blocked while 12,000 ETB was still outstanding. After the final payment, the collector Marta Collector received the complete order. The order was completed, the shelf was released, and the balance was zero.")
    figure(15, "13-complete-workflow/store-receipt.png", "Store receipt of the demonstration order")
    figure(15, "13-complete-workflow/pickup-blocked.png", "Demonstration pickup page while 12,000 ETB was outstanding")
    p("That demonstration capture was taken while 12,000 ETB was still outstanding. Production and Store receipt were also still incomplete at that moment. A later ready order shows the same payment check after Store receipt: Full payment received remains No until the balance is zero.")
    figure(15, "07-store/pickup-blocked-ready-unpaid.png", "Ready stored order blocked by an outstanding balance")
    figure(15, "13-complete-workflow/final-payment.png", "Final payment of 12,000 ETB")
    figure(15, "13-complete-workflow/order-payments-tab.png", "All demonstration payments on ORD-0047")
    figure(15, "13-complete-workflow/completed-order-detail.png", "Completed demonstration order")
    figure(15, "13-complete-workflow/completed-fulfillment-tab.png", "Pickup history on the completed order")
    h("15.7 Final reconciliation", 2)
    table(
        ["Check", "Verified result"],
        [
            ["Customer order total", "20,000 ETB"],
            ["Customer payments", "20,000 ETB"],
            ["Outstanding customer balance", "0 ETB"],
            ["Paper received", "1,000 sheets"],
            ["Paper issued", "100 sheets"],
            ["Paper consumed", "85 sheets"],
            ["Paper wasted", "5 sheets"],
            ["Paper returned", "10 sheets"],
            ["Final paper stock", "910 sheets"],
            ["Completed customer order", "ORD-0047"],
            ["Active shelf after pickup", "None"],
        ],
    )
    figure(15, "13-complete-workflow/bin-card.png", "Paper bin card after the demonstration")
    figure(15, "13-complete-workflow/report-pickups.png", "Pickup report")


def chapter_16():
    h("16. Alternative Workflows")
    h("16.1 Direct order without a lead", 2)
    p("A walk-in or existing customer can place an order immediately. Open Customer Service → Orders → New Order. The page states that direct orders do not require a lead. Select the customer, add the services, and confirm the order.")
    figure(16, "16-alternatives/direct-order.png", "Direct order form")
    h("16.2 Order without design", 2)
    p("If the customer already has production-ready artwork, set Design required to No, use existing artwork. After the required advance is received, Production can start without a design job.")
    figure(16, "16-alternatives/order-without-design.png", "Order form with existing artwork and no design job")
    h("16.3 Fully prepaid order", 2)
    p("Select Full payment in advance. When the full amount is received, both the advance requirement and the final payment requirement are satisfied. Pickup or delivery can proceed after production and Store receipt.")
    figure(16, "16-alternatives/fully-prepaid-order.png", "Order form with full payment in advance")
    h("16.4 Customer delivery", 2)
    p("Choose Delivery on the order. After Store receipt and full payment, open Pickup & Delivery, prepare the delivery, and confirm dispatch. The order stays Out for delivery until successful delivery is confirmed.")
    figure(16, "16-alternatives/out-for-delivery-queue.png", "Out for delivery queue")
    figure(16, "16-alternatives/delivery-confirmation.png", "Confirming or failing a delivery")
    h("16.5 Failed delivery", 2)
    p("If delivery fails, open the dispatched record, enter notes of at least a short reason, and click Record failed delivery. The order returns to Incoming Orders. Store receives it again and assigns a shelf. The order is not completed by a failed delivery.")
    figure(16, "16-alternatives/failed-deliveries.png", "Failed or returned deliveries")


def chapter_17():
    h("17. Troubleshooting and FAQ")
    faqs = [
        ("Why can I not start a design job?", "The required advance may not yet be received, or your role may not allow design work. Ask Finance to confirm the advance and ask the administrator to check your permissions."),
        ("Why is my order not appearing in Production?", "Production waits for the required advance. If the order requires design, Production also waits for approval of the latest required design version."),
        ("Why is a design returning to the designer?", "An approver requested a revision. Read the comments, upload a new version, and submit it again. The earlier version remains in the history."),
        ("Why can I not issue materials?", "The item may be missing, the available quantity may be too low, the production job may not be ready, or your role may not allow stock issues."),
        ("Why is the completed order not appearing in Stored Orders?", "Production completion is not enough. Store must open Incoming Orders, confirm receipt, and assign a shelf."),
        ("Why can I not confirm pickup?", "Check that production is complete, Store has received the order, the balance is zero, and the order has not already been collected. Partial pickup is not allowed."),
        ("Why does an order still appear as Out for Delivery?", "Dispatch does not complete a delivery. Open the delivery record and click Confirm delivery after the customer receives the order."),
        ("Why is a shelf unavailable?", "The shelf may be inactive, or no shelf may have been created yet. Ask a storekeeper or administrator to review Shelves."),
        ("Why does the service price show zero?", "The standard price may not have been set. An authorized employee should enter the correct catalog price or the agreed order price."),
        ("Why can I not see a particular module?", "Your role does not include that permission. Ask the system administrator to review Roles & Permissions."),
        ("What if I entered an incorrect payment or stock movement?", "Do not delete posted history. An authorized finance employee can reverse a customer payment with a reason. Stock corrections must use the authorized return or adjustment process."),
        ("Why is a report empty?", "The date filters may exclude the records, the transactions may not yet exist, or your role may not allow reports."),
        ("What if I cannot sign in?", "Check the username or phone number and the password. If the account is inactive or the password is unknown, contact the system administrator."),
    ]
    for question, answer in faqs:
        h(question, 3)
        p(answer)


def chapter_18():
    h("18. Daily Departmental Checklists")
    checks = {
        "Customer Service": [
            "Review new leads.",
            "Follow up pending inquiries.",
            "Register confirmed customer orders.",
            "Review ready-order notifications.",
            "Contact customers.",
            "Arrange pickup or delivery.",
        ],
        "Finance": [
            "Review orders awaiting advance.",
            "Record verified customer payments.",
            "Review outstanding balances.",
            "Record supplier payments.",
            "Review payment reports.",
        ],
        "Design Room": [
            "Review eligible design jobs.",
            "Review assigned work.",
            "Complete and upload designs.",
            "Submit designs for approval.",
            "Respond to revisions.",
        ],
        "Production": [
            "Review eligible production jobs.",
            "Review approved artwork.",
            "Issue required materials.",
            "Record usage, wastage, and returns.",
            "Complete production.",
            "Send completed orders to Store.",
        ],
        "Store": [
            "Review incoming completed orders.",
            "Confirm physical receipt.",
            "Assign shelves.",
            "Locate stored orders.",
            "Confirm eligible pickup.",
            "Confirm delivery dispatch and returned orders.",
        ],
        "Purchasing and Stock": [
            "Review stock requirements.",
            "Register purchases.",
            "Confirm receipts.",
            "Monitor stock balances.",
            "Record authorized issues, returns, and adjustments.",
            "Review bin cards.",
        ],
        "Management": [
            "Review operational queues.",
            "Monitor overdue orders.",
            "Review customer payments and outstanding balances.",
            "Review production performance.",
            "Review stock and wastage reports.",
        ],
    }
    for title, items in checks.items():
        h(title, 2)
        for item in items:
            bullet(item)


setup()
cover()
toc()
chapter_1()
chapter_2()
chapter_3()
chapter_4()
chapter_5()
chapter_6()
chapter_7()
chapter_8()
chapter_9()
chapter_10()
chapter_11()
chapter_12()
chapter_13()
chapter_14()
chapter_15()
chapter_16()
chapter_17()
chapter_18()
doc.save(DOCX)
print(DOCX)
print("figures", figures)
