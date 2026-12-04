# Roadmap
- [ ] Connect Cloud school records, protected accounts and private file storage; retain browser data for administrator import and keep revision backups.
- [ ] Honor the no-outbound-email rule; secure first-administrator setup and administrator-issued credentials.
- [ ] Verify Cloud saving, reload, account access, uploads and role restrictions with real signed-in flows.
- [ ] Administrator research pass: grouped launchpad, working Add shortcuts, compact person/class records, class filters, school-year/term overview; verify desktop and phone
- [ ] Research administrator navigation, then improve homepage/launchpad, searchable record queries, exports and validated class publishing; verify browser flow
- [x] Class website matched to Veracross screenshots: tabs, teacher card, More class information, All Pages, page view, shared assignment pop-up, timeline, calendar, resources, posts; #007DDE site blue, top shadow on color/photo backgrounds, more background colors, teacher editors for pages/posts/resources
- [ ] Class website: Photos and Discussions tabs, school events on the class calendar
- [ ] Match Classes & Reports top, teacher lists, all assignments and grade calculation hover to new references
- [ ] Match daily schedule; share assignment popup across schedule, calendar and home
- [ ] Match trapezoid header and sharp envelope/resources icons; green submit action; remove student link editing
- [ ] Test teacher formatting/calculation and verify populated student flows across desktop and mobile
- [ ] Finish full teacher portraits and bulk student/teacher class membership
- [ ] Research and align course/class setup; validate and preserve entered records
- [ ] Review Recent Updates, Classes & Reports, and term attendance with supplied pictures
- [ ] Verify enrollment, photos, reports, and reload saving in the browser
- [x] Repair bounded square photo crop/drop zone and uncropped website uploads; verify reload
- [x] Polish portal switching/impersonation, original branding and simplified login
- [x] Align student grade detail, weighting and term report selection
- [x] Add scheduling sets with weekly blocks, start/end times and terms; connect class schedules
- [x] Improve administrator creation forms and verify central flows
- [x] Login page + demo accounts, role portals (student/teacher/admin)
- [x] Admin: users, courses, enrollment, portal settings (saved), messages, purchases
- [x] Teacher home, class left menu, gradebook, attendance matched to screenshots
- [x] Course → class sections with teachers, room, block, days, year/terms, publish, enrollment
- [x] Auto-generated school years/terms; Active/Future/Past classes; attendance & grading limited to class terms
- [x] Teacher-owned class website (blank/color/cropped photo, sections, pages); photo upload + crop for users
- [x] Vary assignment titles; trim sample data
- [x] Teacher assignment tools: functional compact tables and editor; remove fabricated submissions
- [x] Repair uploads and durable reload saving, blank backgrounds, visible student grades
- [x] Match assignment/grade detail and portal chooser references; refine attendance
- [x] Expand person details, admin impersonation, website colors and editable published pages
- [x] Student directories, updates, messages, grade detail: second screenshot pass
- [x] Remove sample school records, repair all photo upload paths and reload saving; refine supplied screenshots
- [x] Class website: solid top strip + gray page, white content card separate from background (teacher sidebar with full photo)
- [x] Slightly rounded corners on all photos
- [x] Unread messages / class notifications highlighted yellow only when new; normal after read
- [x] Top header style (Student Portal tab with slanted edge + portal switcher)
- [x] Assignment pop-up matches reference (category, dates, max score, weight, notes)
- [x] Scheduling sets: blocks first, rotation length, day meeting times, assign blocks to times; classes choose blocks
- [x] Review classes/reports, attendance detail, schedule report vs. references
- [x] Markbook overview review for grade rules
- [x] Category colors chosen on Weights used app-wide; teacher picks which types show in gradebook
- [x] Attendance Detail / printable schedule reports to match references
- [x] Assignment Students tab: bulk edit, select, A→Z sort, photos; gradebook header hover details

## Axiom administrator replica (17 pictures from the Nov 29 batch)

Rule from the owner: each picture must have something EXACTLY like it (new or replacing what was there); remove what is not in the picture. Work in groups, hand each group over as a `.patch` (the owner applies patches with `git am`; uploading a .patch file to GitHub does nothing). Pictures are in the owner's uploads, named `Screenshot_2026-11-29_at_5_*`, in the order below.

How to check a screen: run `npx vite dev --port 5199`, seed `localStorage["cra-school-v2"]` (see `src/test/launchpad.test.tsx` for a seed) with `sessionId: "u-admin"`, and screenshot at 1076x700 next to the picture.

**Group A: top bar and homepage (pictures 1 to 5) - DONE**
- [x] 1 Main homepage: sky banner with the page title, Homepage / Shared Workspace tabs, + Add and Related Pages, General / Today / Available Pages cards (`MainHomepage.tsx`, `HomepageFrame.tsx`, `main-homepage.ts`)
- [x] 2 Launchpad (rocket): white bar, columns by group, current homepage highlighted, "Launchpad" tooltip
- [x] 3 Search overlay: big "search for homepages, workspaces, queries, and students/faculty/staff"
- [x] 4 Search results: ALL / type filter on the left, RECORD tags, blue selected row, grade or Staff in italics
- [x] 5 History: HOMEPAGE / RECORD / RESULTS tags, "8 minutes ago", ring indicators
- Bar: school name + username menu (Faculty Portal, Student Portal, Log out), arrow-shaped breadcrumb, lightning (Actions) and + (Save to Workspace) buttons, history, workspaces, help (opens documentation)

**Group B: workspaces (pictures 6, 7, 13)** - TODO
- [ ] 6 Workspace Overview: title, "search workspaces...", Personal and Shared sections of gold tiles headed "WORKSPACE" (`WorkspaceTile.tsx` exists; `/admin/workspaces` still has the old layout)
- [ ] 7 One workspace: breadcrumb "Workspace Overview", path at the right, "Sort by: Description", Workspaces section with green Add Workspace and tiles headed "5 Items", Queries section with Edit, Notes panel at the right
- [ ] 13 "Save to Workspace..." dialog from the + button: Personal / Shared / Users, folder tree, Type Bookmark | New Query, Favorite star, Description, Add New Workspace..., Save New Query, Cancel (replaces `OrganizeMenu`'s dialog)

**Group C: queries (pictures 11, 12, 14, 15, 16)** - TODO
- [ ] 11 Query designer: Query / Fields tabs, field palette with search, Properties / Style panel, field roles, record type select at the bottom left
- [ ] 12 Query results grid: checkboxes, linked Person ID and Full Name, "347 records" footer, Design and Run Query in the bar
- [ ] 14 Lightning button on results: Query Results Actions (Batch Update Records, Batch Delete Records, Export to Excel, Export to CSV, Close)
- [ ] 15 Field criteria: operator list (is, is not, is blank, is not blank, begins with, does not begin with, contains)
- [ ] 16 All Classes results: School Level, Primary Grade Level, Class ID, Description, Teacher, Student Counts "3 (M: 1, F: 2)", Status

**Group D: records (pictures 8, 9, 10, 17)** - TODO
- [ ] 8 Student record General: sidebar (General, Boarding, Related People, Emergency, Attendance, Schedule, Schedule - ALL, Communication, Behavior/Comments; Programs; Grades; IB), three-column form, photo. Also owed from the earlier request: Prefix on faculty, Username separate from Email 1 (directory/contact email must use Email 1), working student tabs and some faculty tabs
- [ ] 9 Student Communication tab: Student / Parents boxes and a messages grid
- [ ] 10 Household record: sidebar, form, and a members grid (Name Prefix, First Name, Last Name, Head of House, Email 1, Roles)
- [ ] 17 Class record: sidebar (General, Attendance, Communication, Configuration, Schedule, Reports), form, Add Record students grid

**Not built yet because the app has no data or screens for them (waiting on the owner's answer):** Find Households, Find Groups, Find Group Events, Find Future Students, Find Alumni/Former Students, Find Organizations, Find Individual Events, Find Volunteers, Find Reports, Where is Student/Faculty Now?, School/Staff Calendar, Master Attendance (by level and by class), and the Launchpad's Registration, Business, Daily Logistics and System/IT columns.

## Student portal navigation and layout (from the owner's screen recording, Dec 2)

The recording shows the Veracross student portal: the top nav (Classes & Reports, Daily Schedule, Assignments, My Calendar, Resources, Directories) and Messages at the top right stay on every page; the page card keeps one set of tabs (Student Overview, Daily Schedule, Recent Updates, Assignments); each click changes the address and swaps the card's content. Frames were compared with our pages at the same window size (1470 wide); a screenshot harness is described under the Axiom replica section above.

- [x] Assignments week grid opens on yesterday with today's column yellow (it was opening on the earliest assignment because the scroll was set before the grid existed); column, row, chip and date sizes match ("Tuesday, Dec 01")
- [x] Messages: same card width as the other pages, groups Today / Yesterday / Last week / Over a week ago, rows inset like Veracross, long subjects wrap, People lists people only (not the school), tab strip sizes
- [x] Daily Schedule: row size, toggle blue, red NOW under the time of the class that is happening
- [x] Header blues and toggle blue sampled from the recording
- [ ] Not done: Veracross shows a gray spinner in an empty card for a moment when changing pages; ours changes instantly (left alone on purpose, a fake delay would only slow the app)
- [ ] Not done: photos of people on Messages > People (needs the photo feature on user records), Lunch / Office Hours / Advisory rows on Daily Schedule (needs those scheduled in the owner's data)
- [ ] Still to compare with recordings: Resources, Directories, My Calendar, Recent Updates, a class's All Assignments, Categories tab, faculty and administrator portals

