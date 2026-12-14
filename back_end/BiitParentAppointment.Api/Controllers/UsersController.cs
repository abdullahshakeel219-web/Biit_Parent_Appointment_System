using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize(Roles = Roles.Admin)]
[Route("api/users")]
public sealed class UsersController(AppDbContext db, IPasswordHasher<AppUser> passwords) : BiitController
{
    [HttpGet]
    public Task<List<UserResponse>> GetUsers([FromQuery] string? search, [FromQuery] string? role,
        [FromQuery] string? status, CancellationToken ct)
    {
        var query = db.Users.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(user => user.FullName.Contains(search) || user.Email.Contains(search));
        if (!string.IsNullOrWhiteSpace(role))
        {
            if (!Roles.IsValid(role))
                throw ApiFailure.BadRequest("Choose a valid role.");
            query = query.Where(user => user.Role == role);
        }
        if (!string.IsNullOrWhiteSpace(status))
        {
            var isActive = status switch
            {
                "active" => true,
                "disabled" => false,
                _ => throw ApiFailure.BadRequest("Choose a valid account status.")
            };
            query = query.Where(user => user.IsActive == isActive);
        }
        return query.OrderBy(user => user.FullName)
            .Select(user => new UserResponse(user.Id, user.FullName, user.Email, user.Phone, user.Role, user.IsActive))
            .ToListAsync(ct);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetUser(Guid id, CancellationToken ct)
    {
        var user = await FindUser(id, ct);
        var teacher = user.Teacher is { IsRemoved: false } faculty
            ? new FacultyResponse(faculty.Department, faculty.Designation, faculty.OfficeRoom, faculty.SlotMinutes)
            : null;
        return Ok(new { user.Id, user.FullName, user.Email, user.Phone, user.Role, user.IsActive, teacher });
    }

    [HttpPost]
    public async Task<IActionResult> Add(SaveUserRequest input, CancellationToken ct)
    {
        Validate(input, creating: true);
        var user = new AppUser();
        await Apply(user, input, ct);
        db.Users.Add(user);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(GetUser), new { id = user.Id }, Responses.User(user));
    }

    [HttpPut("{id:guid}")]
    public async Task<UserResponse> Edit(Guid id, SaveUserRequest input, CancellationToken ct)
    {
        Validate(input, creating: false);
        await using var transaction = await DatabaseGate.Begin(db, $"biit:account:{id:D}", ct);
        var user = await FindUser(id, ct);
        if (user.Teacher is { } teacher)
            await DatabaseGate.Acquire(db, $"biit:teacher:{teacher.Id:D}", ct);
        if (id == AccountId && (input.Role != Roles.Admin || input.IsActive != true))
            throw ApiFailure.BadRequest("Keep your own administrator account active.");

        var newRole = !string.Equals(user.Role, input.Role, StringComparison.Ordinal);
        var teacherId = user.Teacher?.Id;
        if (newRole && await db.Appointments.AnyAsync(item => item.ParentId == id || item.TeacherId == teacherId, ct))
            throw ApiFailure.Conflict("Keep the current role to preserve this account's appointment history.");
        if (input.Role == Roles.Teacher && user.Teacher is { IsRemoved: true } && input.IsActive == true)
            throw ApiFailure.Conflict("This teacher was removed. Create a new faculty account.");

        if (newRole && user.Teacher is { } formerTeacher && input.Role != Roles.Teacher)
        {
            db.Teachers.Remove(formerTeacher);
            user.Teacher = null;
        }

        if (newRole || user.IsActive != input.IsActive || !string.IsNullOrEmpty(input.Password))
            user.TokenVersion++;
        await Apply(user, input, ct);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Responses.User(user);
    }

    [HttpPut("{id:guid}/status")]
    public async Task<IActionResult> SetStatus(Guid id, UserStatusRequest input, CancellationToken ct)
    {
        if (id == AccountId)
            throw ApiFailure.BadRequest("You cannot disable your own administrator account.");

        await using var transaction = await DatabaseGate.Begin(db, $"biit:account:{id:D}", ct);
        var user = await FindUser(id, ct);
        if (user.Teacher is { } teacher)
            await DatabaseGate.Acquire(db, $"biit:teacher:{teacher.Id:D}", ct);
        if (input.IsActive == true && user.Role == Roles.Teacher && user.Teacher is not { IsRemoved: false })
            throw ApiFailure.Conflict("This faculty profile is no longer available.");
        if (user.IsActive != input.IsActive)
        {
            user.IsActive = input.IsActive!.Value;
            user.TokenVersion++;
            await db.SaveChangesAsync(ct);
        }
        await transaction.CommitAsync(ct);
        return NoContent();
    }

    private async Task<AppUser> FindUser(Guid id, CancellationToken ct) =>
        await db.Users.Include(item => item.Teacher).SingleOrDefaultAsync(item => item.Id == id, ct)
        ?? throw ApiFailure.NotFound("User not found.");

    private static void Validate(SaveUserRequest input, bool creating)
    {
        if (!Roles.IsValid(input.Role))
            throw ApiFailure.BadRequest("Choose a valid role.");
        if ((creating || !string.IsNullOrEmpty(input.Password)) && (input.Password is null || input.Password.Length < 6))
            throw ApiFailure.BadRequest("Set a password of at least six characters.");
        if (input.Role == Roles.Teacher && (string.IsNullOrWhiteSpace(input.Department)
            || string.IsNullOrWhiteSpace(input.Designation) || input.SlotMinutes is null))
            throw ApiFailure.BadRequest("Enter the teacher's department, designation, and slot duration.");
    }

    private async Task Apply(AppUser user, SaveUserRequest input, CancellationToken ct)
    {
        await AccountDetails.RequireUniqueEmail(db, input.Email, user.Id, ct);
        AccountDetails.Apply(user, input);
        user.Role = input.Role;
        user.IsActive = input.IsActive!.Value;
        if (!string.IsNullOrEmpty(input.Password))
            user.PasswordHash = passwords.HashPassword(user, input.Password);
        if (input.Role == Roles.Teacher)
        {
            user.Teacher ??= new Teacher { User = user, UserId = user.Id };
            user.Teacher.Department = input.Department!.Trim();
            user.Teacher.Designation = input.Designation!.Trim();
            user.Teacher.OfficeRoom = input.OfficeRoom?.Trim() ?? "";
            user.Teacher.SlotMinutes = input.SlotMinutes!.Value;
        }
    }
}
