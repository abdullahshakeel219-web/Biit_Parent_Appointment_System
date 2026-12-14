using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize(Roles = Roles.Admin)]
[Route("api/admin")]
public sealed class AdminController(AppDbContext db, CampusClock clock) : BiitController
{
    [HttpGet("stats")]
    public async Task<IActionResult> Stats(CancellationToken ct) => Ok(new
    {
        parents = await db.Users.CountAsync(user => user.Role == Roles.Parent, ct),
        teachers = await db.Teachers.CountAsync(teacher => !teacher.IsRemoved, ct),
        appointments = await db.Appointments.CountAsync(ct),
        pending = await db.Appointments.CountAsync(item => item.Status == AppointmentStatuses.Pending, ct),
        recent = await db.Appointments.AsNoTracking().OrderByDescending(item => item.CreatedAt)
            .Take(5).Select(AppointmentResponse.Project).ToListAsync(ct)
    });

    [HttpGet("teachers")]
    public Task<List<TeacherResponse>> Teachers(CancellationToken ct) =>
        db.Teachers.AsNoTracking().Where(teacher => !teacher.IsRemoved).OrderBy(teacher => teacher.User.FullName)
            .Select(teacher => new TeacherResponse(teacher.Id, teacher.UserId, teacher.User.FullName, teacher.User.Email,
                teacher.User.Phone, teacher.Department, teacher.Designation, teacher.OfficeRoom,
                teacher.SlotMinutes, teacher.Slots.Count(slot => slot.IsActive))).ToListAsync(ct);

    [HttpDelete("teachers/{id:guid}")]
    public async Task<IActionResult> RemoveTeacher(Guid id, CancellationToken ct)
    {
        var accountId = await db.Teachers.AsNoTracking().Where(item => item.Id == id && !item.IsRemoved)
            .Select(item => (Guid?)item.UserId).SingleOrDefaultAsync(ct)
            ?? throw ApiFailure.NotFound("Teacher not found.");
        await using var transaction = await DatabaseGate.Begin(db, $"biit:account:{accountId:D}", ct);
        await DatabaseGate.Acquire(db, $"biit:teacher:{id:D}", ct);
        var teacher = await db.Teachers.Include(item => item.User).Include(item => item.Slots)
            .SingleOrDefaultAsync(item => item.Id == id && !item.IsRemoved, ct)
            ?? throw ApiFailure.NotFound("Teacher not found.");

        var (today, time) = clock.Now();
        if (await AppointmentService.Reserved(db.Appointments).AnyAsync(item => item.TeacherId == id
            && (item.Date > today || (item.Date == today && item.StartTime >= time)), ct))
            throw ApiFailure.Conflict("This teacher has upcoming appointments.");

        // Keep the faculty record so reports can still identify its past appointments.
        teacher.IsRemoved = true;
        teacher.User.IsActive = false;
        teacher.User.TokenVersion++;
        db.AvailabilitySlots.RemoveRange(teacher.Slots);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return NoContent();
    }
}
