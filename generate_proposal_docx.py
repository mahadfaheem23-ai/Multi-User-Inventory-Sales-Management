import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

def create_document():
    doc = docx.Document()

    # Set Margins to 1 inch
    for section in doc.sections:
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)
        section.page_width = Inches(8.5)
        section.page_height = Inches(11.0)

    # Color Palette definitions
    NAVY_HEX = "071B2B"       # #071B2B
    TEAL_HEX = "167D8D"       # #167D8D
    CYAN_LIGHT_HEX = "E0F2FE" # Soft cyan for callouts
    LIGHT_BG_HEX = "F8FAFC"   # Soft slate for alternating rows
    BORDER_HEX = "CBD5E1"     # Border grey
    DARK_TEXT_HEX = "1E293B"

    NAVY_RGB = RGBColor(7, 27, 43)
    TEAL_RGB = RGBColor(22, 125, 141)
    SLATE_RGB = RGBColor(30, 41, 59)
    MUTED_RGB = RGBColor(100, 116, 139)

    # Helper XML functions
    def set_cell_background(cell, hex_color):
        shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
        cell._tc.get_or_add_tcPr().append(shd)

    def set_cell_margins(cell, top=120, bottom=120, left=160, right=160):
        tcPr = cell._tc.get_or_add_tcPr()
        tcMar = parse_xml(f'''
            <w:tcMar {nsdecls("w")}>
                <w:top w:w="{top}" w:type="dxa"/>
                <w:bottom w:w="{bottom}" w:type="dxa"/>
                <w:left w:w="{left}" w:type="dxa"/>
                <w:right w:w="{right}" w:type="dxa"/>
            </w:tcMar>
        ''')
        tcPr.append(tcMar)

    def set_table_borders(table, color="D1D5DB", sz="4", val="single"):
        tblPr = table._tbl.tblPr
        borders = parse_xml(f'''
            <w:tblBorders {nsdecls("w")}>
                <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:left w:val="none"/>
                <w:right w:val="none"/>
                <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>
                <w:insideV w:val="none"/>
            </w:tblBorders>
        ''')
        tblPr.append(borders)

    def add_heading_1(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(16)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(16)
        run.font.bold = True
        run.font.color.rgb = NAVY_RGB
        return p

    def add_heading_2(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(12)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(13)
        run.font.bold = True
        run.font.color.rgb = TEAL_RGB
        return p

    def add_heading_3(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(11)
        run.font.bold = True
        run.font.color.rgb = SLATE_RGB
        return p

    def add_paragraph(text, bold_prefix=None, space_after=6, italic=False):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(space_after)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            b_run = p.add_run(bold_prefix)
            b_run.font.name = 'Calibri'
            b_run.font.size = Pt(10.5)
            b_run.font.bold = True
            b_run.font.color.rgb = NAVY_RGB
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(10.5)
        run.font.italic = italic
        run.font.color.rgb = SLATE_RGB
        return p

    def add_bullet(text, bold_prefix=None):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        if bold_prefix:
            b_run = p.add_run(bold_prefix)
            b_run.font.name = 'Calibri'
            b_run.font.size = Pt(10.5)
            b_run.font.bold = True
            b_run.font.color.rgb = NAVY_RGB
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(10.5)
        run.font.color.rgb = SLATE_RGB
        return p

    def format_table(table, col_widths, col_alignments):
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        set_table_borders(table, color="D1D5DB", sz="4", val="single")

        for r_idx, row in enumerate(table.rows):
            is_header = (r_idx == 0)
            trPr = row._tr.get_or_add_trPr()
            trPr.append(parse_xml(f'<w:cantSplit {nsdecls("w")}/>'))
            if is_header:
                trPr.append(parse_xml(f'<w:tblHeader {nsdecls("w")}/>'))

            for c_idx, cell in enumerate(row.cells):
                cell.width = col_widths[c_idx]
                set_cell_margins(cell, top=100, bottom=100, left=140, right=140)
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

                if is_header:
                    set_cell_background(cell, NAVY_HEX)
                elif r_idx % 2 == 1:
                    set_cell_background(cell, LIGHT_BG_HEX)
                else:
                    set_cell_background(cell, "FFFFFF")

                for p in cell.paragraphs:
                    p.paragraph_format.space_before = Pt(2)
                    p.paragraph_format.space_after = Pt(2)
                    p.alignment = col_alignments[c_idx]
                    for run in p.runs:
                        run.font.name = 'Calibri'
                        if is_header:
                            run.font.size = Pt(9.5)
                            run.font.bold = True
                            run.font.color.rgb = RGBColor(255, 255, 255)
                        else:
                            run.font.size = Pt(9.5)
                            run.font.color.rgb = SLATE_RGB

    # =========================================================================
    # COVER PAGE
    # =========================================================================
    p_inst = doc.add_paragraph()
    p_inst.paragraph_format.space_before = Pt(30)
    p_inst.paragraph_format.space_after = Pt(4)
    p_inst.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_inst.add_run("[UNIVERSITY / INSTITUTE NAME]")
    r.font.name = 'Calibri'
    r.font.size = Pt(14)
    r.font.bold = True
    r.font.color.rgb = NAVY_RGB

    p_dept = doc.add_paragraph()
    p_dept.paragraph_format.space_after = Pt(28)
    p_dept.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_dept.add_run("[DEPARTMENT OF COMPUTER SCIENCE / SOFTWARE ENGINEERING]")
    r.font.name = 'Calibri'
    r.font.size = Pt(11)
    r.font.bold = True
    r.font.color.rgb = TEAL_RGB

    p_course = doc.add_paragraph()
    p_course.paragraph_format.space_after = Pt(6)
    p_course.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_course.add_run("WEB ENGINEERING – MAJOR PROJECT")
    r.font.name = 'Calibri'
    r.font.size = Pt(12)
    r.font.bold = True
    r.font.color.rgb = SLATE_RGB

    p_assign = doc.add_paragraph()
    p_assign.paragraph_format.space_after = Pt(36)
    p_assign.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_assign.add_run("ASSIGNMENT 1: PROJECT IDEA SELECTION & PROPOSAL")
    r.font.name = 'Calibri'
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = TEAL_RGB

    # Decorative Bar
    p_line = doc.add_paragraph()
    p_line.paragraph_format.space_after = Pt(24)
    p_line.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_line.add_run("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
    r.font.color.rgb = TEAL_RGB
    r.font.size = Pt(12)

    # Project Title Box
    p_tlabel = doc.add_paragraph()
    p_tlabel.paragraph_format.space_after = Pt(4)
    p_tlabel.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_tlabel.add_run("PROPOSED PROJECT TITLE:")
    r.font.name = 'Calibri'
    r.font.size = Pt(10)
    r.font.bold = True
    r.font.color.rgb = MUTED_RGB

    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_after = Pt(12)
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_title.add_run("Stockwise – Multi-Tenant Cloud Inventory, Point of Sale (POS) & Financial Operations Management Platform")
    r.font.name = 'Calibri'
    r.font.size = Pt(20)
    r.font.bold = True
    r.font.color.rgb = NAVY_RGB

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_after = Pt(48)
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p_sub.add_run("A Unified Software-as-a-Service (SaaS) Platform Designed for Retail & Wholesale Commerce Operations")
    r.font.name = 'Calibri'
    r.font.size = Pt(11)
    r.font.italic = True
    r.font.color.rgb = TEAL_RGB

    # Submission Meta Table
    meta_table = doc.add_table(rows=5, cols=2)
    meta_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(meta_table, color="E2E8F0", sz="4", val="single")

    meta_rows = [
        ("Submitted To:", "[Instructor Name / Course Instructor]"),
        ("Course Title & Code:", "Web Engineering (CS-401 / SE-312)"),
        ("Student 1 (Lead Developer):", "[Full Name] | Reg No: [Registration Number]"),
        ("Student 2 (Co-Developer):", "[Full Name] | Reg No: [Registration Number] (or Individual Submission)"),
        ("Submission Date:", "27 / 11 / 2026"),
    ]

    for idx, (label, val) in enumerate(meta_rows):
        row = meta_table.rows[idx]
        cell_lbl = row.cells[0]
        cell_val = row.cells[1]
        cell_lbl.width = Inches(2.5)
        cell_val.width = Inches(4.0)
        set_cell_margins(cell_lbl, 80, 80, 120, 120)
        set_cell_margins(cell_val, 80, 80, 120, 120)
        set_cell_background(cell_lbl, "F1F5F9")
        set_cell_background(cell_val, "FFFFFF")

        p0 = cell_lbl.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
        r0 = p0.add_run(label)
        r0.font.name = 'Calibri'
        r0.font.size = Pt(10)
        r0.font.bold = True
        r0.font.color.rgb = NAVY_RGB

        p1 = cell_val.paragraphs[0]
        p1.alignment = WD_ALIGN_PARAGRAPH.LEFT
        r1 = p1.add_run(val)
        r1.font.name = 'Calibri'
        r1.font.size = Pt(10)
        r1.font.color.rgb = SLATE_RGB

    doc.add_page_break()

    # =========================================================================
    # 1. PROJECT INTRODUCTION
    # =========================================================================
    add_heading_1("1. Project Introduction")

    add_heading_2("1.1 Project Overview")
    add_paragraph(
        "Stockwise is a multi-tenant cloud-native Software-as-a-Service (SaaS) inventory management, real-time Point of Sale (POS), and retail accounting operations suite designed specifically for small-to-medium enterprises (SMEs), retail storefronts, and wholesale distributors. The platform operates within the Enterprise Resource Planning (ERP) and retail technology domain, providing businesses with an end-to-end operational operating system. Stockwise centralizes stock procurement, live warehouse inventory valuation, barcode-driven checkout processing, sales return reconciliation, customer and supplier credit ledgers, operating expense tracking, and managerial financial reporting into an intuitive, high-performance web platform."
    )
    add_paragraph(
        "Unlike generic spreadsheet-based recordkeeping or fragmented legacy desktop POS software, Stockwise delivers enterprise-grade capabilities through a modern web application accessible across any device without proprietary hardware installations. The platform features strict multi-tenant workspace isolation, granular Role-Based Access Control (RBAC), and automated financial reconciliation algorithms that dynamically update Cost of Goods Sold (COGS), gross margins, stock quantities, and audit ledgers whenever sales transactions or customer product returns occur."
    )

    add_heading_2("1.2 Background")
    add_paragraph(
        "In developing economies and regional commercial centers across South Asia, retail commerce forms the economic backbone of urban markets. However, the overwhelming majority of small and medium retailers—spanning consumer electronics, smartphone accessories, apparel, hardware, and FMCG grocery stores—continue to manage critical commercial data through manual paper registers (traditional 'khatta' books) or disconnected standalone desktop software that lacks cloud synchronization."
    )
    add_paragraph(
        "As businesses expand from a single counter to multiple checkout lanes or regional branch outlets, these traditional methods collapse under operational complexity. Store owners experience rampant unrecorded inventory shrinkage, cashier discrepancies, overstocking of low-demand items, stockouts of high-velocity goods, and zero visibility into true daily profitability. Furthermore, international retail ERP software packages such as NetSuite, SAP Business One, or high-end cloud systems are prohibitively expensive for local merchants, demand complex enterprise configurations, and fail to cater to localized regional workflows such as cash-dominated checkouts, customer debt registers, return profit adjustments, and national currency standards (e.g., PKR with Karachi timezone alignment). Stockwise was conceptualized to bridge this critical technology gap by delivering a lightweight, robust, and cost-effective cloud ERP solution tailored for regional SME retailers."
    )

    # =========================================================================
    # 2. PROBLEM STATEMENT
    # =========================================================================
    add_heading_1("2. Problem Statement")
    add_paragraph(
        "Small and medium retail establishments face significant operational, financial, and management hurdles that directly threaten business continuity. The core real-world problems addressed by Stockwise include:"
    )
    add_bullet(
        " Traditional inventory counts conducted at the end of the month consistently reveal unexplained stock discrepancies (shrinkage) caused by cashier theft, untracked breakage, and inaccurate manual log entries. Store owners lack real-time stock balances and automated low-stock warnings.",
        bold_prefix="Severe Inventory Shrinkage & Lack of Real-Time Stock Tracking:"
    )
    add_bullet(
        " Conventional POS setups treat checkout and inventory as separate processes. High-friction checkout workflows during peak rush hours result in long customer queues, lost walk-in sales, and inaccurate manual calculations of discounts and change.",
        bold_prefix="Fragmented Checkout & Counter Latency:"
    )
    add_bullet(
        " When customers return goods (defective items, customer changes of mind), manual ledger systems fail to recalculate gross margins and COGS. In standard systems, refunds are either forgotten or subtracted purely from top-line revenue without restoring sellable stock or adjusting gross profit, creating completely distorted financial audits.",
        bold_prefix="Flawed Product Return Reconciliation:"
    )
    add_bullet(
        " Standard desktop tools grant broad system access under a single master password. Cashiers and warehouse floor staff frequently have unrestricted visibility into supplier wholesale cost prices, overall net store profits, and administrative configurations, leading to insider manipulation and severe security vulnerabilities.",
        bold_prefix="Absence of Role-Based Security & Authorization:"
    )
    add_bullet(
        " Traditional desktop installations are confined to a single physical terminal inside the shop. If hardware crashes, power fails, or hard drives corrupt, months of transaction history are lost. Moreover, store owners cannot monitor sales or inventory metrics remotely while away from the store premises.",
        bold_prefix="Single Point of Hardware Failure & No Remote Visibility:"
    )

    # =========================================================================
    # 3. PROPOSED SOLUTION
    # =========================================================================
    add_heading_1("3. Proposed Solution")
    add_paragraph(
        "Stockwise addresses these challenges through a unified, cloud-hosted web management portal that consolidates all inventory and financial workflows into a streamlined reactive web interface. The solution is structured around four foundational pillars:"
    )
    add_bullet(
        " The web platform maintains real-time stock balances across all registered product SKUs. Every point-of-sale transaction, purchase order restock, return, and inventory damage adjustment immediately generates an immutable stock movement record, providing a transparent audit trail of who changed stock, when, and why.",
        bold_prefix="Automated Continuous Inventory Accounting:"
    )
    add_bullet(
        " A responsive, rapid-fire Speed POS interface enables cashiers to search by SKU, barcode, or product name, adjust quantities, apply discounts, select walk-in or registered customers, and complete checkouts in under 3 seconds with printable digital invoice receipts.",
        bold_prefix="High-Velocity Speed POS Terminal:"
    )
    add_bullet(
        " Stockwise introduces an automated return processing engine. When an invoice item is returned, the merchant can specify whether the item is returned to sellable inventory or marked damaged. The platform automatically refunds the customer, restores available stock, and deducts the exact returned profit from Gross Profit and Units Sold in executive reporting analytics.",
        bold_prefix="Automated Sales Return & Profit Adjustment Engine:"
    )
    add_bullet(
        " Built-in multi-tier authorization restricts portal navigation based on employee duties: Cashiers access Speed POS and basic customer lists; Managers control inventory, purchase orders, and expenses; while Store Owners/Admins retain exclusive control over team management, profit margins, and store settings.",
        bold_prefix="Strict Role-Based Access Control (RBAC):"
    )
    add_bullet(
        " Built on modern web standards (React 18, TypeScript, Tailwind CSS, and Firebase/Node cloud architecture), the application runs flawlessly on any tablet, laptop, desktop, or mobile device browser with zero local software setup required.",
        bold_prefix="Device-Agnostic Cloud Multi-Tenancy:"
    )

    # =========================================================================
    # 4. TARGET AUDIENCE AND USER ROLES
    # =========================================================================
    add_heading_1("4. Target Audience and User Roles")

    add_heading_2("4.1 Target Audience")
    add_paragraph(
        "Stockwise is designed for forward-thinking retail merchants, wholesale distributors, and commercial enterprises across several prominent retail categories:"
    )
    add_bullet("Consumer Electronics, Mobile Phone Accessories, and Computer Hardware Stores.")
    add_bullet("Apparel Boutiques, Footwear Retailers, and Fashion Accessories Outlets.")
    add_bullet("Cosmetics, Pharmacy, and Personal Care Supply Retailers.")
    add_bullet("General Departmental Stores, Stationery Shops, and Mini-Mart Retail Outlets.")
    add_bullet("Wholesale Trading Companies requiring batch purchase ordering and supplier payable tracking.")

    add_heading_2("4.2 User Roles & Access Scope")
    add_paragraph(
        "To ensure administrative security, separation of duties, and operational efficiency, Stockwise enforces five clearly delineated user roles within each business tenant:"
    )

    roles_table = doc.add_table(rows=6, cols=3)
    roles_table.rows[0].cells[0].paragraphs[0].text = "User Role"
    roles_table.rows[0].cells[1].paragraphs[0].text = "Allowed Modules & Access Rights"
    roles_table.rows[0].cells[2].paragraphs[0].text = "Operational Responsibilities / Restrictions"

    roles_data = [
        ("Store Owner", "All 13 Modules (Full Governance, Billing, Settings, Audit Logs, Analytics)", "Full commercial ownership; manages store subscription; adds/removes team members; configures store currency and fiscal settings; has unmetered access to net margins and financial summaries."),
        ("Store Admin", "All 13 Modules (Team Management, Products, Inventory, Sales, Finances)", "Assists the owner in day-to-day operations; invites and manages staff; configures product categories; conducts stock audits; reviews supplier purchasing cycles."),
        ("Store Manager", "Operational Modules (Overview, Products, Inventory, Sales, Purchases, Returns, Expenses, Reports)", "Manages day-to-day stock logistics, receives purchase shipments from suppliers, records operational store expenses (rent, electricity), inspects sales trends; strictly barred from team member invitation and store deletion settings."),
        ("Staff / Cashier", "Sales Modules (Speed POS, Sales History, Returns, Customer Lookup, Product Catalog)", "Operates the front checkout counter, processes transactions via Speed POS, handles customer returns, registers walk-in customer contacts; strictly barred from wholesale purchase prices, supplier costs, expenses, reports, team management, and settings."),
        ("Auditor / Viewer", "Read-Only Overview & Product Catalog", "Assigned to external business consultants, tax advisors, or junior clerks for read-only visibility into operational catalogs without transactional or editing privileges.")
    ]

    for idx, (role, modules, resp) in enumerate(roles_data):
        row = roles_table.rows[idx + 1]
        row.cells[0].paragraphs[0].text = role
        row.cells[1].paragraphs[0].text = modules
        row.cells[2].paragraphs[0].text = resp

    format_table(roles_table, [Inches(1.3), Inches(2.3), Inches(2.9)], [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

    # =========================================================================
    # 5. KEY FEATURES AND FUNCTIONALITIES
    # =========================================================================
    add_heading_1("5. Key Features and Functionalities")
    add_paragraph(
        "Stockwise is built as a complete enterprise management platform containing multiple integrated operational modules, far beyond basic Create, Read, Update, and Delete (CRUD) operations:"
    )

    features_table = doc.add_table(rows=11, cols=3)
    features_table.rows[0].cells[0].paragraphs[0].text = "No."
    features_table.rows[0].cells[1].paragraphs[0].text = "Feature / Module"
    features_table.rows[0].cells[2].paragraphs[0].text = "Functional Description & Technical Highlights"

    features_data = [
        ("1", "Multi-Tenant Business Workspace Provisioning", "Enables store owners to register distinct store workspaces with custom currency (PKR default), regional timezone, low-stock thresholds, and negative-stock prevention rules with complete tenant data isolation."),
        ("2", "Interactive Executive Dashboard", "Visualizes real-time gross revenue, net profit, COGS, inventory valuation, active sales count, and low-stock alerts with interactive Recharts area and bar charts filtered by today, 7 days, 30 days, or monthly intervals."),
        ("3", "Product & Category Management", "Comprehensive catalog supporting SKU generation, barcode tagging, category hierarchies, unit pricing, cost price tracking, and dynamic reorder threshold indicators."),
        ("4", "Real-Time Stock Movement Audit Trail", "Maintains an immutable ledger recording every stock variation (purchase, sale, return, damage adjustment) with timestamps, actor IDs, prior quantities, and after quantities."),
        ("5", "High-Speed Point of Sale (POS) Terminal", "Fast counter checkout modal featuring instant product search, category filtering, cart management, line-item discounts, customer assignment, and instant invoice generation."),
        ("6", "Sales Invoice & Transaction History", "Centralized repository of all checkout receipts featuring customer details, payment methods, line items, timestamps, printable receipts, and CSV export capabilities."),
        ("7", "Sales Return & Profit Deduction Engine", "Advanced customer refund workflow that restores inventory for restockable items, updates audit logs, and automatically deducts refunded revenue and profit margins from gross sales and units sold in reports."),
        ("8", "Supplier Procurement & Purchase Orders", "Manages vendor relationships, tracks raw wholesale purchase costs, and records incoming stock shipments with direct inventory quantity incrementation upon order fulfillment."),
        ("9", "Customer CRM & Credit Ledger", "Tracks customer contact directories, purchase frequencies, accumulated customer lifetime value (LTV), and credit balances for repeat commercial buyers."),
        ("10", "Operating Expense Monitoring", "Categorizes operational overhead expenses (store rent, electricity bills, employee salaries, transport, packaging) to compute true net operating profit beyond gross margins.")
    ]

    for idx, (num, feat, desc) in enumerate(features_data):
        row = features_table.rows[idx + 1]
        row.cells[0].paragraphs[0].text = num
        row.cells[1].paragraphs[0].text = feat
        row.cells[2].paragraphs[0].text = desc

    format_table(features_table, [Inches(0.5), Inches(2.2), Inches(3.8)], [WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

    # =========================================================================
    # 6. EXISTING SOLUTIONS AND COMPETITOR ANALYSIS
    # =========================================================================
    add_heading_1("6. Existing Solutions and Competitor Analysis")
    add_paragraph(
        "A rigorous comparative evaluation was conducted against leading market alternatives to establish Stockwise's unique market positioning:"
    )

    comp_table = doc.add_table(rows=4, cols=3)
    comp_table.rows[0].cells[0].paragraphs[0].text = "Existing Solution"
    comp_table.rows[0].cells[1].paragraphs[0].text = "Main Features"
    comp_table.rows[0].cells[2].paragraphs[0].text = "Limitations / Market Gaps"

    comp_data = [
        ("QuickBooks Online\n(quickbooks.intuit.com)", "Comprehensive general ledger accounting, tax filing, invoicing, payroll management, and basic inventory tracking.", "Extremely complex interface for retail counter clerks; lacks high-speed retail POS checkout; expensive foreign currency subscription ($35-$80+/mo); steep learning curve; poor local payment integration."),
        ("Square POS / Lightspeed\n(squareup.com / lightspeedhq.com)", "Modern cloud POS, credit card processing terminals, customer loyalty points, and barcode retail scanning.", "Heavily reliant on proprietary overseas payment hardware unavailable in developing regions; high transaction commission fees; costly multi-user add-on pricing; lacks tailored localized supplier procurement workflows."),
        ("Zoho Inventory\n(zoho.com/inventory)", "Multi-warehouse inventory, e-commerce channel syncing, purchase order generation, and shipping carrier integrations.", "Point of Sale (POS) is not included natively (requires separate integration with third-party POS apps); expensive tiered limits on monthly transaction volumes; complex corporate hierarchy setup.")
    ]

    for idx, (name, feats, gaps) in enumerate(comp_data):
        row = comp_table.rows[idx + 1]
        row.cells[0].paragraphs[0].text = name
        row.cells[1].paragraphs[0].text = feats
        row.cells[2].paragraphs[0].text = gaps

    format_table(comp_table, [Inches(1.8), Inches(2.3), Inches(2.4)], [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

    add_heading_2("6.1 Competitive Advantage")
    add_paragraph(
        "Stockwise distinguishes itself through five distinct strategic advantages:"
    )
    add_bullet(
        " POS terminal, inventory ledger, supplier purchasing, operating expenses, and sales returns are fully native in a single subscription without demanding expensive third-party plugins.",
        bold_prefix="All-In-One Unified Ecosystem:"
    )
    add_bullet(
        " Stockwise is optimized for local market realities, natively operating in Pakistani Rupees (PKR), aligning with Asia/Karachi timestamps, and accommodating cash-dominated retail workflows.",
        bold_prefix="Regional Commercial Alignment:"
    )
    add_bullet(
        " The web platform runs on standard commercial laptops, tablets, or smartphones without locking merchants into proprietary barcode scanners or branded touch terminals.",
        bold_prefix="Zero Proprietary Hardware Lock-In:"
    )
    add_bullet(
        " In situations of intermittent network instability, Stockwise features an advanced client-side state engine that allows sales and inventory queries to continue seamlessly without data loss.",
        bold_prefix="Resilient Local-First Engine:"
    )
    add_bullet(
        " Unlike competitors that charge over PKR 12,000 to PKR 25,000 monthly, Stockwise provides an accessible pricing model with a free tier and entry-level packages starting at PKR 2,500/month.",
        bold_prefix="Unbeatable SME Price-to-Value Ratio:"
    )

    # =========================================================================
    # 7. SAAS BUSINESS MODEL
    # =========================================================================
    add_heading_1("7. SaaS Business Model")

    add_heading_2("7.1 SaaS Approach & Multi-Tenancy Architecture")
    add_paragraph(
        "Stockwise operates under a pure multi-tenant cloud Software-as-a-Service model. All software application logic is hosted centrally on resilient cloud infrastructure, and client users access the software exclusively via standard web browsers (Google Chrome, Safari, Microsoft Edge). Multi-tenancy is enforced through logical data partitioning: every business workspace is assigned a globally unique business identifier (`businessId`), and database queries strictly scope all products, transactions, customers, suppliers, and audit logs to the active business context. This guarantees complete confidentiality, privacy, and data isolation between competing merchants."
    )

    add_heading_2("7.2 Potential Customers")
    add_paragraph(
        "The primary subscriber base comprises commercial retail entrepreneurs, store managers, and small wholesale distributors who lack dedicated in-house IT departments and require a zero-maintenance cloud inventory system. Key buyer segments include multi-counter electronic shops, mobile phone retail franchises, apparel boutiques, cosmetics distributors, and grocery mini-marts."
    )

    add_heading_2("7.3 Subscription Approach & Lifecycle Management")
    add_paragraph(
        "Stockwise deploys a low-friction customer acquisition funnel:"
    )
    add_bullet(
        " Prospective merchants can sign up and immediately operate an interactive live store without entering credit card details or making upfront commitments.",
        bold_prefix="Instant 14-Day Pro Trial / Free Tier:"
    )
    add_bullet(
        " Subscribers can choose between monthly rolling subscriptions for cash flow flexibility or annual subscriptions discounted by 17% (2 months free).",
        bold_prefix="Flexible Monthly & Annual Billing:"
    )
    add_bullet(
        " Upgrades from Basic to Pro or Enterprise take effect immediately in the cloud with automatic feature unlocks.",
        bold_prefix="Frictionless On-Demand Upgrades:"
    )

    add_heading_2("7.4 Customer Value Proposition")
    add_paragraph(
        "Stockwise delivers quantifiable return on investment (ROI) to retail businesses:"
    )
    add_bullet("Reduces stock loss and shrinkage by 15%–25% through real-time movement audits and accountability.")
    add_bullet("Decreases customer counter wait times by 40% using the rapid Speed POS checkout terminal.")
    add_bullet("Saves 10 to 15 hours of manual accounting work every week by automatically calculating COGS, revenue, refunds, and gross profit margins.")
    add_bullet("Eliminates IT maintenance expenses and catastrophic server crash risks through automatic cloud backups.")

    # =========================================================================
    # 8. REVENUE MODEL
    # =========================================================================
    add_heading_1("8. Revenue Model")

    add_heading_2("8.1 Selected Revenue Model")
    add_paragraph(
        "Stockwise adopts a hybrid Freemium and Tiered Subscription Revenue Model. The freemium tier serves as an acquisition engine that introduces merchants to the platform, while tiered subscription packages monetize growing businesses based on inventory volume, staff account seats, and advanced analytics capabilities."
    )

    add_heading_2("8.2 Revenue Generation Strategy")
    add_paragraph(
        "Income is generated through recurring monthly and annual software subscription fees billed directly to retail store owners. Secondary revenue streams include optional transactional add-ons (such as branded SMS invoice dispatch bundles for customer phones) and custom on-site barcode labeling setup packages."
    )

    add_heading_2("8.3 Proposed Pricing Structure")
    pricing_table = doc.add_table(rows=4, cols=4)
    pricing_table.rows[0].cells[0].paragraphs[0].text = "Plan Tier"
    pricing_table.rows[0].cells[1].paragraphs[0].text = "Monthly Price"
    pricing_table.rows[0].cells[2].paragraphs[0].text = "Annual Price"
    pricing_table.rows[0].cells[3].paragraphs[0].text = "Included Features & Capacity Limits"

    pricing_data = [
        ("Starter / Free", "PKR 0 / mo", "PKR 0 / yr", "Up to 50 Products, 1 User Account (Owner), Basic Speed POS, Sales Receipts, Standard Inventory Valuation."),
        ("Professional Growth", "PKR 2,500 / mo", "PKR 25,000 / yr\n(Save PKR 5,000)", "Up to 1,500 Products, 5 Staff Accounts (RBAC enabled), Speed POS, Sales Returns & Profit Deductions, Customer/Supplier Ledgers, Expenses, Financial Reports."),
        ("Enterprise Multi-Store", "PKR 6,000 / mo", "PKR 60,000 / yr\n(Save PKR 12,000)", "Unlimited Products, Unlimited Staff Seats, Multi-Branch Workspaces, Full Audit Log History, CSV Financial Export, Priority Support & Automated Backup.")
    ]

    for idx, (tier, m_price, a_price, limits) in enumerate(pricing_data):
        row = pricing_table.rows[idx + 1]
        row.cells[0].paragraphs[0].text = tier
        row.cells[1].paragraphs[0].text = m_price
        row.cells[2].paragraphs[0].text = a_price
        row.cells[3].paragraphs[0].text = limits

    format_table(pricing_table, [Inches(1.5), Inches(1.2), Inches(1.5), Inches(2.3)], [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.CENTER, WD_ALIGN_PARAGRAPH.LEFT])

    add_heading_2("8.4 Revenue Model Justification")
    add_paragraph(
        "This pricing strategy directly aligns with the economic capacity of regional SMEs. A subscription fee of PKR 2,500 per month represents less than 1.5% of the monthly salary of a single retail cashier, yet prevents thousands of rupees in inventory shrinkage and accounting errors every month. The annual prepayment option provides immediate working capital to fund platform infrastructure expansion while offering merchants a compelling financial discount."
    )

    # =========================================================================
    # 9. PROPOSED TECHNOLOGY STACK
    # =========================================================================
    add_heading_1("9. Proposed Technology Stack")
    add_paragraph(
        "Stockwise employs an industry-standard modern web architecture emphasizing high performance, strict type safety, modular maintainability, and rapid responsiveness:"
    )

    tech_table = doc.add_table(rows=6, cols=3)
    tech_table.rows[0].cells[0].paragraphs[0].text = "Component Layer"
    tech_table.rows[0].cells[1].paragraphs[0].text = "Selected Technologies"
    tech_table.rows[0].cells[2].paragraphs[0].text = "Technical Rationale & Justification"

    tech_data = [
        ("Frontend Application", "React 18, TypeScript, Tailwind CSS, Vite", "React 18 provides a component-driven reactive UI; TypeScript eliminates runtime bugs with strict data modeling; Tailwind CSS enables responsive and rapid custom styling; Vite provides millisecond module bundling."),
        ("Icons & Data Visualization", "Lucide React, Recharts", "Lucide React provides clean, scalable vector iconography; Recharts renders interactive SVG charts for revenue, margins, and sales trends with zero overhead."),
        ("Backend & Auth Architecture", "Firebase Authentication, Node.js Serverless", "Provides secure token-based user credential authentication, role claiming, session persistence, and serverless scalability without complex server maintenance."),
        ("Database & Storage", "Cloud Firestore NoSQL & Client Cache Engine", "Document-oriented real-time NoSQL database structured with tenant collections (`businesses/{id}/*`); coupled with local storage caching for offline resilience."),
        ("Testing & Quality Assurance", "Vitest, TypeScript Compiler (`tsc`)", "Vitest executes automated unit and business logic calculation suites in sub-second speeds; strict `tsc` compilation ensures zero type mismatches across production builds.")
    ]

    for idx, (layer, tech, just) in enumerate(tech_data):
        row = tech_table.rows[idx + 1]
        row.cells[0].paragraphs[0].text = layer
        row.cells[1].paragraphs[0].text = tech
        row.cells[2].paragraphs[0].text = just

    format_table(tech_table, [Inches(1.6), Inches(2.2), Inches(2.7)], [WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT, WD_ALIGN_PARAGRAPH.LEFT])

    # =========================================================================
    # 10. PROJECT SCOPE AND MVP
    # =========================================================================
    add_heading_1("10. Project Scope and Minimum Viable Product (MVP)")

    add_heading_2("10.1 Features Included in MVP (Course Scope)")
    add_paragraph("The MVP developed for this Web Engineering major project includes:")
    add_bullet("Complete Multi-Tenant Store Setup (Store registration, currency, timezone, low stock levels).")
    add_bullet("Product Catalog with SKU generation, category classification, cost/selling price tracking, and stock monitoring.")
    add_bullet("Interactive Dashboard displaying live gross sales, gross profit, inventory valuation, and sales charts.")
    add_bullet("High-Speed Point of Sale (POS) terminal with cart calculations, discounts, and invoice generation.")
    add_bullet("Sales Return Workflow with dynamic restock options and automated profit/unit deduction logic.")
    add_bullet("Role-Based Access Control (RBAC) supporting Owner, Admin, Manager, Staff, and Viewer with filtered navigation and URL route protection.")
    add_bullet("Customer and Supplier Contact Registers with purchase frequency and payment tracking.")
    add_bullet("Operating Expenses Module categorized by overhead types.")
    add_bullet("Comprehensive Financial & Audit Log reports detailing stock movements and user actions.")

    add_heading_2("10.2 Future Enhancements (Post-Course Scope)")
    add_bullet("Direct hardware integration with 80mm ESC/POS thermal receipt printers and Bluetooth barcode guns.")
    add_bullet("Automated WhatsApp and SMS digital invoice dispatch directly to customer mobile numbers.")
    add_bullet("AI-powered predictive inventory forecasting to automatically generate supplier purchase order drafts before stockouts occur.")
    add_bullet("Cross-branch inventory transfers and multi-warehouse logistics management.")

    add_heading_2("10.3 Project Limitations & Out of Scope")
    add_bullet("Direct EMV Chip-and-Pin bank card hardware terminal processing (transactions are recorded as cash/card records).")
    add_bullet("Complex manufacturing raw material bill-of-materials (BOM) assembly conversions.")
    add_bullet("International freight forwarding and customs import duties tracking.")

    # =========================================================================
    # 11. EXPECTED OUTCOMES
    # =========================================================================
    add_heading_1("11. Expected Outcomes")
    add_paragraph(
        "Upon successful project completion, Stockwise will deliver a fully functional, cloud-ready web application that demonstrates master-level competency in modern full-stack web engineering. The application provides concrete value by solving acute retail challenges:"
    )
    add_bullet(
        " Eliminates the high rate of undocumented inventory shrinkage experienced by retail shops through automated real-time movement logging.",
        bold_prefix="Total Inventory Accountability:"
    )
    add_bullet(
        " Reduces checkout counter bottleneck times to under 3 seconds per ticket, boosting customer satisfaction and daily counter capacity.",
        bold_prefix="Frictionless Counter Efficiency:"
    )
    add_bullet(
        " Guarantees that returned items, refunded amounts, and supplier cost baselines are mathematically accounted for in real-time gross margin calculations.",
        bold_prefix="Definitive Financial Precision:"
    )
    add_bullet(
        " Empowers store owners to delegate checkout tasks to counter staff with complete confidence that confidential financial metrics and system configurations remain secure.",
        bold_prefix="Democratized Team Delegation:"
    )
    add_bullet(
        " Establishes a commercially viable SaaS product that can be deployed into live production to serve hundreds of paying regional SME retailers.",
        bold_prefix="Commercial & Educational Readiness:"
    )

    # =========================================================================
    # 12. REFERENCES
    # =========================================================================
    add_heading_1("12. References")
    add_paragraph("The following academic, technical, and industry resources were consulted during the preparation of this proposal:")

    refs = [
        "React Official Documentation. (2024). React 18: Concurrent Rendering and Component Architecture. Meta Open Source. https://react.dev",
        "TypeScript Documentation. (2024). Strict Typing in Enterprise Single-Page Applications. Microsoft. https://www.typescriptlang.org/docs/",
        "Google Firebase. (2024). Multi-Tenant Architectures & Cloud Firestore Security Best Practices. Google Cloud Platform. https://firebase.google.com/docs/firestore",
        "Tailwind Labs. (2024). Tailwind CSS: Utility-First CSS Framework for Scalable User Interfaces. https://tailwindcss.com/docs",
        "Vite Core Team. (2024). Next Generation Frontend Tooling and Fast Module Replacement. https://vitejs.dev",
        "Small and Medium Enterprises Development Authority (SMEDA). (2023). Retail Sector Baseline Survey and SME Digitalization Trends in Pakistan. Ministry of Industries and Production, Government of Pakistan. https://smeda.org",
        "National Retail Federation (NRF). (2023). Retail Security and Inventory Shrinkage Benchmarking Report. NRF Research Center. https://nrf.com/research",
        "Recharts Community. (2024). Composable Charting Library built on React and D3 SVG. https://recharts.org",
        "Intuit QuickBooks. (2024). Cloud Invoicing and Real-Time Business Accounting Principles. https://quickbooks.intuit.com"
    ]

    for idx, ref in enumerate(refs):
        add_paragraph(f"[{idx + 1}]  {ref}", space_after=4)

    # Save document
    filename = "Stockwise_Web_Engineering_Major_Project_Proposal.docx"
    output_path = os.path.join("E:\\SMS", filename)
    doc.save(output_path)
    print(f"Document successfully created at: {output_path}")

if __name__ == "__main__":
    create_document()
