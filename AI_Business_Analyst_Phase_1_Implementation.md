# AI Business Analyst --- Phase 1 Implementation Plan

## Sales and Profit Intelligence

**Scope:** Phase 1 only. Do not implement Money Leakage Analysis,
Inventory Forecasting, or Ask AI until Phase 1 has been implemented,
tested, and explicitly approved.

**Target stack:** Existing Stock Management System, Firebase
Authentication, Cloud Firestore, Firebase Cloud Functions (or an
equivalent trusted server-side runtime), and the Gemini API.

**Status:** Implementation specification --- repository inspection and
coding have not yet been performed.

------------------------------------------------------------------------

## 1. Objectives

Add an **AI Insights** page that analyzes real, authorized Firestore
sales and product data to explain sales performance and profitability.

The implementation must:

-   Preserve the existing application structure, UI, authentication,
    Firestore schema, and current features.
-   Reuse the established design system and palette:
    -   Navy: `#071B2B`
    -   Teal: `#167D8D`
    -   Light cyan: `#B9E4E8`
    -   Background: `#EEEEEE`
-   Calculate all financial metrics deterministically in
    application/server code.
-   Use Gemini only to explain verified metrics and suggest actions.
-   Keep the Gemini API key exclusively on the server.
-   Enforce Firebase Authentication, business membership, and role
    permissions on every server-side request.
-   Never fabricate missing costs, prices, sales, or profit figures.
-   Avoid destructive database migrations and preserve all existing
    records.

## 2. Scope boundary

### Included in Phase 1

1.  Best-selling products by quantity and revenue.
2.  Most profitable products by total gross profit and gross-profit
    margin.
3.  Products with low or negative profit.
4.  Discount impact on revenue and gross profit.
5.  Sales and gross-profit comparisons between selected periods.
6.  Gemini-generated performance summary.
7.  Recommendations to improve sales and profitability.
8.  Date filters:
    -   Today
    -   Last 7 days
    -   Last 30 days
    -   This month
    -   Last month
    -   Custom date range
9.  Loading, empty, error, and success states.
10. Calculation, authorization, and integration tests.

### Explicitly out of scope

Do not implement any Phase 2, 3, or 4 functionality in this delivery. In
particular, do not add money-leakage detection, inventory
forecasting/reordering, or an AI chat assistant.

## 3. Mandatory repository and data-model inspection

Before editing code, inspect the existing project. Do not assume
collection names, field names, framework, routing, or role structure.

Record the findings in an implementation note:

-   Frontend framework, entry point, routing, layout, component
    conventions, and styling approach.
-   Firebase initialization and environment configuration.
-   Authentication flow and how the current user is obtained.
-   Business/tenant membership model and role definitions.
-   Firestore collection paths and document relationships for
    businesses, products, sales/orders, order items, discounts, returns,
    and expenses (only the records needed for Phase 1).
-   Existing product cost and sale-price fields, including whether
    historical cost and price snapshots are stored on sale items.
-   Order statuses and which statuses represent completed/recognized
    sales.
-   Currency handling, tax treatment, discount representation, timezone,
    and date-field formats.
-   Existing indexes, security rules, Cloud Functions setup, and
    test/build commands.

### Data-model questions that must be resolved

Do not silently choose an interpretation when the schema is ambiguous.
Confirm:

-   Whether order line items retain the product cost and sale price at
    the time of sale.
-   Whether discounts are stored per item, per order, or both.
-   Whether shipping, tax, and fees are included in revenue in the
    existing application.
-   Whether cancelled, pending, partially fulfilled, and refunded orders
    should be excluded or adjusted.
-   Whether order timestamps are stored as Firestore `Timestamp`, ISO
    strings, or another format.
-   Whether each user can belong to multiple businesses and how the
    active business is selected.

If historical cost snapshots do not exist, use only a clearly documented
fallback that is valid for the application's accounting model. If no
defensible cost is available, mark the affected amount as **cost
unavailable** and exclude it from profit totals. Do not apply today's
product cost to historical sales without clearly labeling and obtaining
approval for that assumption.

## 4. Proposed architecture

``` text
Existing Web Application
  |
  | Firebase Auth ID token + selected business context
  v
AI Insights page
  |
  | HTTPS callable function / authenticated HTTPS endpoint
  v
Firebase Cloud Function (trusted server)
  |-- Verify Firebase ID token
  |-- Resolve user and business membership
  |-- Enforce role/permission policy
  |-- Validate date range and request limits
  |-- Read authorized Firestore records
  |-- Calculate deterministic metrics
  |-- Send minimized metric summary to Gemini
  |-- Validate and normalize Gemini response
  v
Response: metrics + AI explanation + recommendations
  |
  v
AI Insights UI
```

### Security requirements

-   Store the Gemini key using Firebase Functions secrets or the secret
    manager supported by the deployment environment.
-   Never put the Gemini key in Vite/React environment variables,
    browser bundles, Firestore documents, source control, or client-side
    requests.
-   Verify the Firebase ID token on every request.
-   Derive the user identity from the verified token; never trust a
    client-supplied user ID.
-   Verify the requested business is one the authenticated user belongs
    to.
-   Enforce the existing role permissions. Read-only analytics should be
    available only to roles authorized to view the relevant sales and
    financial information.
-   Scope every Firestore query to the authorized business. Do not
    accept arbitrary collection paths or unrestricted filters from the
    client.
-   Validate date ranges, cap the maximum analysis window if required,
    and paginate/chunk reads where appropriate.
-   Do not send customer names, phone numbers, addresses, payment
    credentials, or other unnecessary personal data to Gemini.
-   Apply rate limits and sensible request-size/time limits.
-   Return safe error messages; do not expose secrets, stack traces, or
    unauthorized record details.

## 5. Phase 1 metric definitions

The final definitions must match the inspected schema and the
application's existing accounting conventions. Document any approved
deviations.

### 5.1 Sales revenue

For each eligible sale line:

`Net line revenue = line sale amount after line-level discounts`

If an order-level discount exists, allocate it across eligible lines
using a documented, consistent method (for example, proportional to each
line's pre-order-discount value). Avoid subtracting the same discount
twice.

Aggregate eligible line revenue by product and period. Exclude cancelled
orders. Handle refunds/returns only if the existing records support
reliable attribution; otherwise disclose that revenue is gross of
unmodeled refunds.

### 5.2 Quantity sold

Sum the quantity of eligible sold line items, applying the application's
established treatment of cancellations and returns. Do not count draft
or cancelled orders as completed sales.

### 5.3 Cost of goods sold (COGS)

`Line COGS = eligible quantity × recorded unit cost at sale`

Prefer a historical unit-cost snapshot on the order line. If the data
model has no historical snapshot, inspect and document the existing cost
model before selecting a fallback.

If unit cost is missing or invalid:

-   Mark the product/line as **missing cost**.
-   Do not treat missing cost as zero.
-   Do not include that line in calculated gross-profit totals.
-   Show the affected sales amount and count/quantity separately as
    incomplete-cost data.

### 5.4 Gross profit

`Gross profit = eligible net line revenue − eligible line COGS`

Only calculate gross profit for lines with valid revenue and cost data.
Aggregate known gross profit separately from incomplete-cost revenue.
Label totals clearly so users cannot mistake partial coverage for
complete business profit.

### 5.5 Gross-profit margin

`Gross-profit margin (%) = known gross profit ÷ known net revenue × 100`

Only calculate when the denominator is greater than zero and
revenue/cost coverage is clearly stated. Do not display a misleading
margin when material cost data is missing; show coverage and a
limitation label.

### 5.6 Discount impact

Where original/pre-discount prices and discounts are recorded:

-   Discount amount: sum of recorded discounts, without double-counting
    order-level and line-level discounts.
-   Net revenue: revenue after discounts.
-   Estimated gross profit after discount: net revenue less recorded
    COGS.
-   Counterfactual gross profit before discount: pre-discount revenue
    less the same recorded COGS.
-   Gross-profit reduction attributable to discount: counterfactual
    gross profit minus actual gross profit.

Label this as a calculated discount impact, not proof that the sale
would have occurred at the undiscounted price. If the required
original-price or discount data is missing, report the metric as
unavailable or partial.

### 5.7 Period comparison

Compare the selected period with a clearly defined previous period of
equal duration, unless the selected preset has a documented calendar
comparison rule.

For custom dates, use the immediately preceding equal-length date range.
Display both date ranges and the business timezone. Calculate absolute
and percentage changes. If the previous-period value is zero, show the
absolute change and render percentage change as unavailable rather than
dividing by zero.

## 6. Date-filter behavior

All date boundaries must use the business's configured timezone where
available. If no business timezone exists, use the application's
established timezone convention and make it visible.

-   **Today:** start of current local day through the current time.
-   **Last 7 days:** current local day and the preceding six calendar
    days.
-   **Last 30 days:** current local day and the preceding 29 calendar
    days.
-   **This month:** first day of the current month through the current
    time.
-   **Last month:** first through last day of the previous calendar
    month.
-   **Custom:** user-selected inclusive local start and end dates,
    converted to correct query boundaries.

Validate that custom start date is not after end date. Avoid off-by-one
errors when converting local dates to Firestore timestamp boundaries.
Keep the selected period visible on the page and in every analysis
response.

## 7. AI Insights page

Follow existing routing, layout, component, and responsive design
conventions. Reuse existing UI components where possible.

### Recommended page structure

1.  Page heading: **AI Insights**
2.  Date-filter control and analyzed-period label.
3.  KPI summary:
    -   Net sales revenue
    -   Known gross profit
    -   Gross-profit margin (only when valid)
    -   Units sold
    -   Cost-data coverage / incomplete-cost warning
4.  Best-selling products:
    -   Rank by quantity
    -   Rank by net revenue
    -   Product name, quantity, revenue, analyzed period, explanation,
        suggested action
5.  Most profitable products:
    -   Known gross profit
    -   Gross-profit margin
    -   Cost-data coverage
    -   Explanation and suggested action
6.  Low/negative-profit products:
    -   Product name
    -   Revenue, COGS, gross profit, margin where calculable
    -   Clear warning for negative/low profit
    -   Explanation and suggested action
7.  Discount impact:
    -   Discount amount
    -   Revenue before/after discount where recorded
    -   Calculated gross-profit reduction
    -   Coverage and assumptions
8.  Period comparison:
    -   Current and comparison periods
    -   Sales and gross-profit values
    -   Absolute and percentage movement
9.  AI-generated business summary:
    -   What is performing well
    -   What needs attention
    -   Prioritized recommendations
    -   Data limitations and assumptions

Every insight must show the product (where applicable), relevant
figures, analyzed period, a concise explanation, and a practical
suggested action. Do not display an AI-generated recommendation as a
verified financial fact.

### UI states

-   **Loading:** skeletons or existing loading component; prevent
    misleading zero-value flashes.
-   **Success:** show calculated metrics and AI interpretation.
-   **Empty:** explain that no eligible sales exist for the selected
    period; provide a clear next step.
-   **Partial data:** show available metrics and explicit
    missing-cost/discount-data warnings.
-   **Error:** show a safe, actionable message and retry option.
-   **AI unavailable:** keep deterministic metrics visible and explain
    that the AI summary could not be generated.

Ensure the page works on mobile, tablet, and desktop and uses the
existing palette rather than introducing a new theme.

## 8. Gemini integration

Gemini must not calculate or invent financial values. The server
computes metrics first, then sends a minimized, structured metric
summary to Gemini.

### Suggested prompt contract

Provide Gemini with:

-   The analyzed period and comparison period.
-   Aggregated product metrics calculated by the server.
-   Discount metrics and coverage.
-   Missing-cost counts and revenue coverage.
-   Explicit assumptions and limitations.
-   A strict instruction to use only supplied figures and not invent
    numbers.

Request a structured response with fields such as:

-   `performance_summary`
-   `what_is_working`
-   `areas_of_concern`
-   `recommendations`
-   `data_limitations`

Validate the response against a server-side schema before returning it.
If the response is malformed, times out, or the Gemini service fails,
return the deterministic metrics with a safe AI-unavailable state.

Do not provide Gemini with direct Firestore access, arbitrary tools, or
unrestricted query capability.

## 9. Suggested code organization

These are logical responsibilities, not assumed filenames. Adapt them to
the existing project after inspection.

### Frontend

-   AI Insights route/page.
-   Date-filter component.
-   KPI and metric cards.
-   Product performance tables/lists.
-   Period comparison component.
-   AI summary and recommendations component.
-   Loading, empty, partial-data, and error components.
-   Typed API client for the server-side analysis endpoint.

### Cloud Functions / server

-   Authenticated analysis endpoint.
-   Firebase token verification.
-   Business membership and role authorization helper.
-   Date-range validation and timezone utilities.
-   Firestore data-access functions scoped to one authorized business.
-   Pure metric calculation module.
-   Gemini client wrapper using server-side secret configuration.
-   Gemini output schema validation and response normalization.

### Tests

-   Unit tests for calculations and date boundaries.
-   Integration tests for Firestore query scoping and endpoint behavior.
-   Authorization tests for unauthenticated users, non-members, and
    insufficient roles.
-   UI tests for loading, empty, populated, partial-data, and error
    states.

Do not create duplicate Firebase initialization or a second
authentication system.

## 10. Testing and verification plan

### 10.1 Calculation tests

Use controlled fixtures that represent the existing Firestore schema.
Verify expected results independently.

Test at minimum:

-   Multiple products and multiple order lines.
-   Different quantities and sale prices.
-   Line-level discounts.
-   Order-level discounts and allocation.
-   Missing, zero, negative, and invalid costs.
-   Negative gross profit.
-   Zero revenue and zero previous-period values.
-   Cancelled and ineligible order statuses.
-   Refund/return records if supported by the current schema.
-   Products with no sales.
-   Empty business dataset.
-   Date boundaries, month transitions, leap years, and timezone
    boundaries.

### 10.2 Firestore verification

For a populated test business:

1.  Identify the exact source order and product documents.
2.  Manually calculate quantities, revenue, COGS, gross profit, margin,
    and discount impact.
3.  Compare each expected value with the server calculation.
4.  Verify the analyzed period includes and excludes the correct
    records.
5.  Verify incomplete cost data is excluded from profit and reported
    separately.
6.  Verify no records from another business are included.

For an empty test business, verify the page displays a useful empty
state and no fabricated metrics.

### 10.3 Authorization tests

-   No Firebase token: reject.
-   Invalid/expired token: reject.
-   Authenticated user who is not a member of the business: reject.
-   Member without financial-view permission: reject.
-   Authorized user: return only that business's permitted data.
-   Client attempts to alter user identity or query another business:
    reject or ignore untrusted identity fields.

### 10.4 Gemini tests

-   Valid structured response.
-   Malformed response.
-   Timeout.
-   API error / quota failure.
-   Missing server secret.
-   Prompt input with incomplete financial data.

Verify deterministic metrics remain available when Gemini fails.

### 10.5 Build and regression checks

-   Run the project's existing lint, type-check, test, and
    production-build commands.
-   Fix all introduced errors.
-   Verify existing login, role-based navigation, product management,
    sales/order workflows, and other existing features still work.
-   Check browser console and server logs for new errors.
-   Confirm no Gemini secret appears in built frontend assets or client
    network requests.

## 11. Implementation sequence and phase gate

Complete the work in this order:

1.  Inspect repository and document the actual schema and authorization
    model.
2.  Confirm financial definitions against the existing data model.
3.  Implement and unit-test pure calculation functions.
4.  Implement authenticated, business-scoped server endpoint.
5.  Configure Gemini secret securely and implement validated
    interpretation.
6.  Build the AI Insights page and date filters using the existing
    design system.
7.  Connect the page to the server endpoint.
8.  Test populated, empty, incomplete, and failure datasets.
9.  Verify calculations against actual Firestore records.
10. Run build and regression checks.
11. Report changed files, test evidence, calculation coverage, known
    limitations, and deployment steps.

**Phase 1 is complete only when** the calculations have been checked
against actual Firestore records, empty and populated datasets work,
permissions are verified, Gemini is server-side only, and the production
build passes.

Do not begin Phase 2 until the user reviews the Phase 1 completion
report and explicitly instructs continuation.

## 12. Completion report template

At the end of Phase 1, provide:

-   **Repository inspected:** framework, key directories, and relevant
    data model.
-   **Files changed:** each file and its responsibility.
-   **Metrics implemented:** list each metric and its exact calculation.
-   **Security:** authentication, business membership, role checks, and
    secret storage.
-   **Firestore verification:** records/fixtures checked and
    expected-versus-actual results.
-   **UI verification:** loading, empty, populated, partial-data, and
    error states.
-   **Gemini verification:** success and failure behavior.
-   **Build/test results:** exact commands and pass/fail status.
-   **Known limitations:** missing historical costs, unsupported refund
    logic, incomplete discounts, or other schema constraints.
-   **Deployment steps:** required secrets, function deployment,
    indexes/rules if any, and frontend deployment.
-   **Phase status:** complete or blocked, with reasons.

------------------------------------------------------------------------

**Final instruction:** Implement Phase 1 only. Inspect the existing
project before changing code. Do not replace the current application or
redesign unrelated screens. Do not invent schema fields or financial
values. Stop after Phase 1 verification and wait for explicit approval
before starting Phase 2.
