# BIIT Parent Appointment System backend

The ASP.NET Core Web API targets .NET 8 and uses MVC controllers to return JSON to React. The development configuration creates a local SQLite database on first run. The solution also includes the original SQL Server migration.

## Open in Visual Studio 2022 on Windows

1. Extract the ZIP. Put the extracted `backend` folder beside your `frontend` folder. If your project already has a `backend` folder with work in it, use a separate folder for this copy.
2. In Visual Studio, use **File > Open > Project/Solution** to open `backend/BiitParentAppointment.sln`.
3. Allow Visual Studio to restore the NuGet packages. The initial restore needs internet access unless the packages are already cached.
4. Select **BIIT API (HTTP)** in the run dropdown and press **Ctrl+F5**. Open `http://localhost:5080/` and check for `"status": "running"`.

On first run, the app creates `biit-local.db` inside `BiitParentAppointment.Api` and seeds the demo accounts. Keep that file to retain appointments. The local SQLite configuration is for developing and demonstrating this version of the project.

## Use an existing SQL Server

In SQL Server Management Studio, connect to **Database Engine** and note the server name used for the successful connection. In `BiitParentAppointment.Api/appsettings.Development.json`, set `UseLocalDatabase` to `false`. The SQL Server connection string in that file points to LocalDB. If your server name is different, use a matching connection string. For example, run this command **from the backend folder** for an existing SQLEXPRESS instance with Windows Authentication:

```powershell
dotnet user-secrets set "ConnectionStrings:BiitDatabase" "Server=.\SQLEXPRESS;Database=BiitParentAppointment;Trusted_Connection=True;TrustServerCertificate=True" --project BiitParentAppointment.Api
```

Apply the migration from the same folder before starting the API:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet tool restore
dotnet ef database update --project BiitParentAppointment.Api --startup-project BiitParentAppointment.Api
```

## Connect the React frontend

Create `frontend/.env.local` with this line, then restart Vite:

```dotenv
VITE_API_BASE_URL=http://localhost:5080
```

From `frontend`, run `npm run dev`. The API accepts the default Vite origins `http://localhost:5173` and `http://127.0.0.1:5173`. If Vite prints a different port, add that exact frontend origin to `Cors:Origins` in the API configuration and restart the backend.

The first Development run seeds these accounts after the database is ready. In connected mode, enter the credentials manually and select the matching role.

| Role | Email | Password |
| --- | --- | --- |
| Parent | `parent@biit.example` | `Demo123!` |
| Teacher | `teacher@biit.example` | `Demo123!` |
| Admin | `admin@biit.example` | `Demo123!` |

The example teacher is available Monday through Friday, 09:00–12:00, in 30-minute slots. Choose a future weekday when testing. Demo records created earlier in the frontend's browser mode stay in that browser storage.

## Verify the project

1. Open `BiitParentAppointment.Api.http` in Visual Studio. Send the first request to check startup and the second to test login. The login response should include a bearer token and the Parent account. The OpenAPI description is at `http://localhost:5080/openapi/v1.json`.
2. In React, sign in as Parent, book Ali Ahmed for a future weekday, and confirm the appointment is **Pending**.
3. Sign out and sign in as Teacher. Open **Requests**, approve the booking, and enter a remark.
4. Sign back in as Parent to confirm the appointment status and notification. In **Admin > Appointment Records**, verify the same appointment and export it if needed.
5. To demonstrate booking concurrency for PDC, run `node pdc-booking-demo.mjs` from the `backend` folder while the API is running. It uses its HTTP loopback address on port 5080, signs in two parent accounts, and submits their booking requests concurrently for one available slot. Expect HTTP **201 Created** for one request and **409 Conflict** for the other. It verifies that the slot has one pending appointment and cancels that appointment at the end so you can repeat the demo.

## Code to review for your viva

| File | What it shows |
| --- | --- |
| `Program.cs` | Database setup, JWT authentication, CORS, controller routing |
| `Data/Entities.cs` and `Data/AppDbContext.cs` | Models, relationships, and indexes |
| `Controllers/AuthController.cs` | Parent registration, password hashing, and login |
| `Services/AppointmentService.cs` | Slot calculation, booking, ownership and appointment status transitions |
| `Services/ApiSupport.cs` | Transaction handling for changes to accounts and teacher schedules |
| `Services/ReminderService.cs` | Checks for tomorrow's approved appointments at startup and every hour, then writes in-app reminders |
| `Controllers/DashboardController.cs` | Teacher dashboard and the Admin reports query |
| `Controllers/UsersController.cs` and `Controllers/AdminController.cs` | Admin user and faculty management |

Booking checks availability and saves the appointment and notification in the same transaction. SQLite serializes writes, and SQL Server coordinates requests for the same teacher with a transaction lock. A second booking request sees the first reservation after it commits. Reports use a database aggregation query, and React handles CSV/PDF output.

In Development, the API generates a signing key on startup unless you configure `Jwt:Key`. Sign in again after restarting the API or changing a password. To disable sample account creation, set `DemoData:Enabled` to `false` in Development settings. The sample accounts and HTTP launch URL are for local coursework. Outside Development, supply your own database connection, a signing key of at least 32 random bytes, the intended frontend origin, and your hosting hostname.
