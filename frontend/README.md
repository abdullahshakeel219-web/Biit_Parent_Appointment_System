# BIIT Parent Appointment System

React + Vite frontend for the 20 screens in the semester project specification.

## Copy into your project

1. Extract the ZIP.
2. Rename your current project's `frontend` folder to `frontend-backup`.
3. Copy the extracted `frontend` folder into your project, next to `backend`.
4. In VS Code, open a terminal in the new `frontend` folder and run:

   ```sh
   npm ci
   npm run dev
   ```

5. Open the local URL Vite prints. Use Node.js 22.13+ from the 22.x line, or Node.js 24 LTS.

Use the buttons under the login form to fill an example account, or enter these details manually. Select the matching role before signing in.

| Role | Email | Demo password |
| --- | --- | --- |
| Parent | parent@biit.example | Demo123! |
| Teacher | teacher@biit.example | Demo123! |
| Admin | admin@biit.example | Demo123! |

In demo mode, registration, appointments, availability, and other changes are saved in this browser. Sign out and switch roles in the same browser to see updates. Use example details only. To reset the demo, clear site data for the Vite URL. The reminder is simulated when a user opens Notifications. In the connected app, the ASP.NET Core background service creates scheduled reminders.

In Appointment Reports, **Download PDF** opens the browser's print dialog. Choose **Save as PDF** in the dialog. Appointment Records exports all filtered rows as CSV.

## Connect your ASP.NET Core API

1. Copy `.env.example` to `.env.local` inside this folder.
2. Set `VITE_API_BASE_URL` to the running ASP.NET Core server origin, including the scheme and port. Leave out the `/api` suffix.
3. Restart Vite. Configure ASP.NET Core CORS for the Vite origin printed in the terminal.

With an API URL configured, the frontend sends REST calls with the bearer token returned by login. Client-side route guards control navigation. Enforce roles, record ownership, booking conflicts, and password hashing in your API. The frontend uses demo mode when the API URL is empty.

The adapter in `src/api/client.js` lists all methods and paths. If your controllers return a different response shape, normalize it there. This table shows the response shapes the current frontend uses. Lists are JSON arrays unless listed otherwise. Use consistent string or numeric IDs, ISO dates (`YYYY-MM-DD`), times such as `09:30`, and status names from the specification.

| Endpoint | Expected response |
| --- | --- |
| `POST /api/auth/login` | `{token, user: {id, fullName, email, role}}` with role `Parent`, `Teacher`, or `Admin` |
| `GET /api/parents/me` | Parent fields `id, fullName, email, phone, address` and `student: {id, name, rollNo, program, semester}` or `null` |
| `GET /api/teachers/me` | Teacher fields `id, userId, fullName, email, phone, department, designation, officeRoom, slotMinutes` |
| `GET /api/teachers`, `GET /api/admin/teachers` | Teachers with `id, userId, fullName, department, designation, email`; admin results include `slotCount`. Parent results may include `nextAvailable: {date, startTime}` |
| `GET /api/teachers/{id}/slots?date=...` | Bookable times with `startTime, endTime` |
| `GET /api/slots` | The teacher's weekly availability windows with `id, dayOfWeek, startTime, endTime, isActive`. Sunday is 0 |
| `POST /api/appointments`, `GET /api/appointments/{id}` | One appointment object. Creation must return the appointment ID |
| `GET /api/appointments/my`, `GET /api/appointments/teacher` | Appointment objects with `id, parentName, studentName, teacherName, date, startTime, endTime, reason, status, teacherRemarks` |
| `GET /api/appointments` (Admin) | `{items, total}` with the same appointment fields. Accepts `search, status, from, to, page, pageSize` |
| `GET /api/notifications` | Notifications with `id, title, message, isRead, createdAt` |
| `GET /api/teacher/dashboard` | `{today, pending, thisWeek, appointments}` |
| `GET /api/admin/stats` | `{parents, teachers, appointments, pending, recent}` |
| `GET /api/users`, `GET /api/users/{id}` | User fields `id, fullName, email, phone, role, isActive`. For editing a teacher, the detail response includes `teacher: {department, designation, officeRoom, slotMinutes}` |
| `GET /api/reports` | `{total, approved, cancelled, completed, teachers}`. Each teacher row has those counts plus `teacherId, teacherName` |

Booking sends `{teacherId, date, startTime, reason}`. Use the authenticated parent and their student on the server, and validate the selected start time against availability. Teacher actions send optional `remarks`. Registration sends `{fullName, phone, email, studentName, rollNo, password, confirmPassword}`. Other form DTOs use the field names marked in their JSX.

## Checks

```sh
npm run lint
npm run build
```
