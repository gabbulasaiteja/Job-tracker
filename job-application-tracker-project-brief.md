# Job Application Tracker --- Project Brief

> **Purpose:** Build a focused, personal job-application tracking web
> app while learning how to design a relational database and build a
> full-stack application with AI-assisted coding.

------------------------------------------------------------------------

## 1. CONTEXT --- Your Situation

### 1.1 The problem

Applying for jobs creates information that is easy to lose track of:

-   Which companies have I applied to?
-   Which role did I apply for at each company?
-   When did I apply?
-   What stage is the application currently in?
-   When should I expect a response?
-   When should I follow up?
-   What is the next recruitment step?
-   Which applications need attention today?

A spreadsheet can store some of this information, but it becomes awkward
when applications need to be grouped into nested folders, tracked
through multiple recruitment stages, and connected to reminders and
activity history.

### 1.2 The product

Build a **Job Application Tracker**: a personal workspace where a user
can manually record job applications, organize them into folders, track
recruitment progress, and receive reminders for important dates.

This is a practical prototype, not a full autonomous career agent.

### 1.3 Main user journey

1.  Create a folder structure to organize job searches.
2.  Add a company and the role being applied for.
3.  Record the application date and current status.
4.  Add an expected response date or a next-action date.
5.  Add recruitment activities such as assessments, interviews, and
    follow-ups.
6.  Receive a reminder when an action is due.
7.  Update the application status as the recruitment process progresses.
8.  Review all applications from a dashboard.

### 1.4 Example folder structure

``` text
Job Search/
├── Software Engineering/
│   ├── MNCs/
│   │   ├── Microsoft/
│   │   └── Amazon/
│   └── Startups/
├── Data Engineering/
└── Internships/
```

Folders should support multiple nesting levels. A folder can contain
subfolders and applications.

------------------------------------------------------------------------

## 2. CONSTRAINTS --- Direction and Boundaries

### 2.1 Technology stack

Use only the following core stack for the prototype:

  Layer                          Technology
  ------------------------------ --------------
  Frontend                       React (Vite) + TypeScript
  Backend API                    Lightweight Node.js + Express (TypeScript)
  Database                       PostgreSQL
  Database access / migrations   `pg` (node-postgres, raw SQL) + SQL migration files
  Styling                        Tailwind CSS

Use Express REST API routes with parameterized `pg` SQL queries for backend operations.
Do not use an ORM (no Prisma) and do not introduce a separate Python backend.

### 2.2 Product scope: build these features

#### A. Dashboard

-   Show total applications.
-   Show counts grouped by application status.
-   Show upcoming interviews, assessments, and follow-ups.
-   Show reminders that are due or overdue.
-   Show recently updated applications.

#### B. Folder management

-   Create, rename, and delete folders.
-   Create nested folders.
-   Move a folder under another folder.
-   Move an application into a folder.
-   Display the folder hierarchy clearly.
-   Prevent a folder from being moved inside itself or one of its
    descendants.

#### C. Company management

Store reusable company information:

-   Company name
-   Website
-   Industry (optional)
-   Notes (optional)

A company can have multiple job applications. Do not duplicate the same
company details in every application record.

#### D. Application management

Each application should support:

-   Company
-   Job title / role
-   Job posting URL (optional)
-   Application type (internship, full-time, part-time, contract, etc.)
-   Folder
-   Applied date
-   Current status
-   Expected response date (optional)
-   Actual response date (optional)
-   Job reference ID (optional)
-   Notes

A company may have multiple applications, including multiple roles.

#### E. Application status and history

Suggested statuses:

-   Saved
-   Applied
-   Assessment
-   Interview
-   Offer
-   Rejected
-   Withdrawn
-   On hold

Requirements:

-   A user can update the current status.
-   Keep a history of status changes.
-   Record the previous status, new status, date/time, and an optional
    note.
-   The current status should be easy to query from the application
    record.
-   Updating the current status and inserting its history entry must
    happen in one database transaction.

#### F. Recruitment activities

Track actions connected to an application, such as:

-   Online assessment
-   Technical interview
-   HR interview
-   Managerial interview
-   Follow-up
-   Other

Each activity should have a title, description, scheduled date/time,
completion state, and optional result or notes.

Some activity types may need additional details. For example, an
interview may have an interviewer name and meeting link, while an
assessment may have a platform and instructions link.

#### G. Reminders

-   Create a reminder for an activity or a follow-up date.
-   Show due and overdue reminders in the app.
-   Allow a reminder to be marked as completed or dismissed.
-   Start with in-app reminders and browser notifications while the app
    is open.
-   Do not claim that basic browser notifications will reliably work
    when the browser is closed. Persistent push notifications can be
    considered later.

#### H. Search and filters

-   Search by company name or role.
-   Filter by status, folder, application type, and date.
-   Sort by applied date, next action date, or recently updated.

### 2.3 Explicitly out of scope for the first version

Do **not** build these yet:

-   Automatic job discovery or job-board scraping
-   Automatic application submission
-   AI-based resume matching or eligibility scoring
-   Autonomous career agents
-   Resume parsing or resume version management
-   Email, Telegram, or WhatsApp integrations
-   Google Calendar integration
-   Separate FastAPI/Python backend
-   Complex analytics or predictive features
-   Multi-user collaboration and organization administration

Keep the prototype small enough to understand, test, and improve.

### 2.4 Database design constraints

The database is an important learning objective, not just a place to
store frontend form data.

Apply and demonstrate these concepts where appropriate:

-   Entities, attributes, and relationships
-   ER modelling and relational mapping
-   Primary keys and foreign keys
-   One-to-many and self-referencing relationships
-   Functional dependencies
-   1NF, 2NF, and 3NF normalization
-   Generalization and specialization where they solve a real modelling
    problem
-   NOT NULL, UNIQUE, CHECK, and referential-integrity constraints
-   Joins, aggregation, subqueries, and recursive CTEs
-   Indexes for common search and filtering patterns
-   Transactions for multi-step database changes

Do not add tables merely to demonstrate a database concept. Explain why
each table or relationship exists.

### 2.5 Modelling guidance

Use separate records for concepts that have their own identity or
lifecycle.

Examples:

-   Store a company once in `companies`; connect its applications using
    a foreign key.
-   Store each application separately, even when two applications belong
    to the same company.
-   Store each status transition as a separate history record.
-   Store each interview, assessment, or follow-up as an activity
    record.
-   Use a self-referencing `parent_folder_id` for nested folders.
-   Do not store a list of interview dates or status changes as
    comma-separated text in one column.

For generalization and specialization, first consider a common
`activities` table with an activity type. Add subtype tables only if the
different activity types genuinely require their own structured fields.

For example:

-   General entity: `activities`
-   Specialized details: `interview_details` and `assessment_details`
-   The subtype record uses `activity_id` as both its primary key and a
    foreign key to `activities`.

This is a modelling option to evaluate, not a requirement to create
every possible subtype table.

### 2.6 Engineering constraints

-   Build one feature at a time.
-   Keep business logic out of presentation components.
-   Validate inputs on the server, not only in the browser.
-   Use database constraints as a second layer of protection.
-   Handle loading, empty, success, and error states in the UI.
-   Use migrations for schema changes.
-   Add sample/seed data for development.
-   Write tests for important database operations and edge cases.
-   Do not hardcode fake application data into the production UI.
-   Do not add infrastructure until a feature actually requires it.

------------------------------------------------------------------------

## 3. EXAMPLES --- Expected Product Behaviour

These examples define the expected behaviour. They are sample data, not
real applications.

### Example 1: Add an application

A user creates this application:

  Field               Example value
  ------------------- ------------------------------------------
  Company             Microsoft
  Role                Software Engineer Intern
  Application type    Internship
  Folder              Job Search / Software Engineering / MNCs
  Applied date        10 December 2026
  Status              Applied
  Expected response   20 December 2026
  Job URL             Optional job posting URL

Expected result:

-   The company is selected from an existing company or created once.
-   The application is saved and linked to the company and folder.
-   It appears in the dashboard and the selected folder.
-   Its status history starts with the initial status.

### Example 2: One company, multiple applications

A user applies to two roles at the same company:

  Company   Role              Applied date   Status
  --------- ----------------- -------------- ------------
  Amazon    SDE Intern        10 Dec 2026    Applied
  Amazon    Frontend Intern   12 Dec 2026    Assessment

Expected result:

-   There is one company record for Amazon.
-   There are two separate application records.
-   Each application has its own status, timeline, activities, and
    reminders.

### Example 3: Track a status change

An application changes from `Applied` to `Assessment`.

Expected result:

1.  Update the application's current status to `Assessment`.
2.  Insert a status-history record containing the old status, new
    status, timestamp, and optional note.
3.  Commit both changes together in one transaction.
4.  Display the new status and the historical transition in the
    application detail view.

If either database operation fails, neither change should be committed.

### Example 4: Track an interview

An application has a technical interview scheduled.

  Field                 Example value
  --------------------- ---------------------------------
  Activity type         Interview
  Title                 Technical Interview --- Round 1
  Scheduled date/time   18 December 2026, 11:00 AM
  Interviewer           Optional
  Meeting link          Optional
  Status                Upcoming

Expected result:

-   The interview is linked to the correct application.
-   It appears in the upcoming activities section.
-   A reminder can be scheduled before the interview.
-   After the interview, the user can mark it completed and add notes.

### Example 5: Follow-up reminder

An application has no response after the expected response date.

Expected result:

-   The dashboard identifies the application as needing attention.
-   The user can create a follow-up activity.
-   The follow-up has a scheduled date and reminder.
-   The user can mark it complete after contacting the company.

### Example 6: Nested folders

A user creates:

``` text
Software Engineering/
└── MNCs/
    └── Microsoft/
```

Expected result:

-   The application can be assigned to the Microsoft folder.
-   The UI displays the hierarchy.
-   The database stores each folder's parent using `parent_folder_id`.
-   A recursive query can retrieve all descendants of a folder.
-   The system prevents circular folder relationships.

### Example 7: Dashboard

The dashboard might show:

``` text
Total applications: 12

Saved:       2
Applied:     5
Assessment:  2
Interview:   2
Offer:       0
Rejected:    1

Upcoming:
- Microsoft — Technical Interview — 18 Dec
- Amazon — Follow-up — 20 Dec

Needs attention:
- Example Startup — Expected response date passed
```

The counts and lists must come from PostgreSQL queries, not manually
typed values.

------------------------------------------------------------------------

## 4. Suggested relational model

Start by evaluating this model and producing an ER diagram before
writing the application UI.

### Core tables

  -----------------------------------------------------------------------
  Table                               Responsibility
  ----------------------------------- -----------------------------------
  `users`                             Owner of the personal workspace;
                                      useful if authentication is added

  `companies`                         Reusable company information

  `folders`                           Nested folder hierarchy

  `applications`                      One record per job application

  `status_history`                    History of application status
                                      changes

  `activities`                        Interviews, assessments,
                                      follow-ups, and other actions

  `reminders`                         Scheduled reminders

  `notes`                             Notes connected to an application
  -----------------------------------------------------------------------

### Possible specialized tables

Only add these if the model benefits from structured type-specific
fields:

  Table                  Responsibility
  ---------------------- ---------------------------------------
  `interview_details`    Interviewer, round, meeting link
  `assessment_details`   Platform, duration, instructions link

### Key relationships to consider

-   One company → many applications
-   One folder → many child folders
-   One folder → many applications
-   One application → many status-history records
-   One application → many activities
-   One activity → many reminders, if multiple reminders are supported
-   One application → many notes
-   One activity → zero or one interview-details record
-   One activity → zero or one assessment-details record

Decide whether `users` is necessary for the first local prototype. If
the app is strictly single-user and has no authentication, avoid adding
unused user complexity, but design ownership cleanly if multi-user
support is planned.

------------------------------------------------------------------------

## 5. Build sequence

Work in this order. Do not generate the entire application in one AI
prompt.

### Phase 1 --- Understand and design the database

1.  List entities and attributes.
2.  Draw the ER diagram.
3.  Identify cardinality and participation.
4.  Write functional dependencies.
5.  Normalize the schema to 3NF where appropriate.
6.  Explain where generalization/specialization is useful or
    unnecessary.
7.  Define primary keys, foreign keys, and constraints.
8.  Review the model before creating migrations.

**Deliverable:** ER diagram, relationship explanation, and proposed
PostgreSQL schema.

### Phase 2 --- Set up the project

1.  Create the React (Vite) TypeScript frontend and Node/Express TypeScript API.
2.  Configure Tailwind CSS.
3.  Set up PostgreSQL.
4.  Configure `pg` connection pool and SQL migration runner.
5.  Create the first SQL migration.
6.  Add development seed data.

**Deliverable:** A running application connected to PostgreSQL.

### Phase 3 --- Build the core workflow

1.  Company create, read, update, and delete.
2.  Application create, read, update, and delete.
3.  Folder creation and nesting.
4.  Assign and move applications between folders.
5.  Application detail page.

**Deliverable:** The user can organize and manage job applications.

### Phase 4 --- Track recruitment progress

1.  Status updates.
2.  Status history.
3.  Activities.
4.  Interview and assessment details, if justified.
5.  Notes.

**Deliverable:** Each application has a useful recruitment timeline.

### Phase 5 --- Reminders and dashboard

1.  Create and manage reminders.
2.  Show due and overdue reminders.
3.  Add browser notifications while the app is open.
4.  Build dashboard counts and upcoming activity lists.
5.  Add search, filters, and sorting.

**Deliverable:** The user can see what needs attention and when.

### Phase 6 --- Quality

1.  Test folder-cycle prevention.
2.  Test company/application relationships.
3.  Test status updates and transaction rollback.
4.  Test reminder completion and duplicate delivery handling.
5.  Test empty, loading, and error states.
6.  Review indexes and query performance.

**Deliverable:** A stable prototype with documented database decisions.

------------------------------------------------------------------------

## 6. How AI should help build this project

The goal is to learn while building. AI should act as a coding tutor and
implementation assistant, not silently generate a large codebase that is
difficult to understand.

For each feature, follow this cycle:

1.  **Explain:** Ask AI to explain the concept and the proposed design.
2.  **Plan:** Ask for the smallest implementation plan.
3.  **Implement:** Build one small piece at a time.
4.  **Review:** Ask AI to explain every file and important line.
5.  **Test:** Ask for edge cases and tests.
6.  **Challenge:** Ask questions to check your understanding before
    moving on.

### Working rules for AI coding tools

-   Do not create the whole application in one response.
-   Before changing the database schema, explain the change and its
    impact.
-   Before adding a dependency, explain why it is needed.
-   Do not invent tables or abstractions without explaining their
    purpose.
-   Show the SQL or Prisma model behind important database operations.
-   Explain how a UI action reaches the server and changes PostgreSQL.
-   Include validation and error handling.
-   Ask before making major architectural changes.
-   Keep a short `DECISIONS.md` file documenting important technical
    decisions.

------------------------------------------------------------------------

## 7. First task for the coding assistant

Start with database design only. Do not generate the UI or application
code yet.

Use this instruction:

> Read this project brief and help me design the PostgreSQL database for
> the Job Application Tracker.
>
> First, identify the entities, attributes, relationships, and
> cardinalities. Then propose an ER model and explain every
> relationship.
>
> Analyse functional dependencies and normalize the proposed relational
> schema to 3NF where appropriate. Explain any design trade-offs,
> especially the nested-folder self-reference, status history,
> activities, and the possible use of generalization and specialization
> for interview and assessment details.
>
> Define primary keys, foreign keys, unique constraints, check
> constraints, and important indexes. Explain how folder cycles should
> be prevented and how a status update plus its history entry should be
> handled transactionally.
>
> Do not write frontend code. Do not create migrations yet. First
> present the design, explain it in beginner-friendly language, and
> identify decisions that need my approval.

------------------------------------------------------------------------

## 8. Definition of done for the prototype

The prototype is successful when a user can:

-   Create and organize nested folders.
-   Add companies without duplicating company records.
-   Create multiple applications for the same company.
-   Track each application's current status and full status history.
-   Add interviews, assessments, and follow-ups.
-   Set reminders and see which ones are due.
-   View an accurate dashboard based on PostgreSQL data.
-   Search, filter, and sort applications.
-   Understand the database design and explain why its main
    relationships and constraints exist.

**Guiding principle:** Build a small, well-modelled application that you
understand deeply. Add complexity only when a real requirement justifies
it.
