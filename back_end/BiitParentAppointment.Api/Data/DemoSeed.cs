using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Data;

public static class DemoSeed
{
    public static async Task InitializeAsync(IServiceProvider provider)
    {
        await using var scope = provider.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (!await db.Database.CanConnectAsync())
            throw new InvalidOperationException("The BIIT database is unavailable. Start SQL Server and run dotnet ef database update from the backend folder.");
        if (db.Database.IsSqlServer() && (await db.Database.GetPendingMigrationsAsync()).Any())
            throw new InvalidOperationException("The BIIT database has pending migrations. Run dotnet ef database update from the backend folder.");

        await using var transaction = await DatabaseGate.Begin(db, "biit:demo-seed", CancellationToken.None);
        var passwords = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AppUser>>();
        await AddIfMissing("parent@biit.example", "Ayesha Khan", Roles.Parent, "03001234567");
        await AddIfMissing("teacher@biit.example", "Ali Ahmed", Roles.Teacher, "03011234567");
        await AddIfMissing("admin@biit.example", "Sara Malik", Roles.Admin, "03021234567");
        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        async Task AddIfMissing(string email, string name, string role, string phone)
        {
            var normalized = AccountDetails.EmailKey(email);
            if (await db.Users.AnyAsync(user => user.NormalizedEmail == normalized))
                return;

            var user = new AppUser { Email = email, NormalizedEmail = normalized, FullName = name, Role = role, Phone = phone };
            user.PasswordHash = passwords.HashPassword(user, "Demo123!");
            if (role == Roles.Parent)
                user.Student = new Student
                {
                    Parent = user, ParentId = user.Id, Name = "Zain Khan", RollNo = "2026-BSCS-012",
                    Program = "BS Computer Science", Semester = "1"
                };
            if (role == Roles.Teacher)
            {
                var teacher = new Teacher
                {
                    User = user, UserId = user.Id, Department = "Computer Science", Designation = "Lecturer", OfficeRoom = "A-12"
                };
                user.Teacher = teacher;
                for (var day = DayOfWeek.Monday; day <= DayOfWeek.Friday; day++)
                    teacher.Slots.Add(new AvailabilitySlot
                    {
                        Teacher = teacher, TeacherId = teacher.Id, DayOfWeek = day,
                        StartTime = new TimeOnly(9, 0), EndTime = new TimeOnly(12, 0)
                    });
            }
            db.Users.Add(user);
        }
    }
}
