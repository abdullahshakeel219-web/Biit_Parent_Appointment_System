using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize(Roles = Roles.Parent)]
[Route("api/teachers")]
public sealed class TeachersController(AppDbContext db, CampusClock clock, AppointmentService schedule) : BiitController
{
    [HttpGet]
    public async Task<IActionResult> GetTeachers([FromQuery] string? search, [FromQuery] string? department, CancellationToken ct)
    {
        var query = db.Teachers.AsNoTracking().Include(item => item.User).Include(item => item.Slots)
            .Where(item => item.User.IsActive && !item.IsRemoved);
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(item => item.User.FullName.Contains(search));
        if (!string.IsNullOrWhiteSpace(department))
            query = query.Where(item => item.Department == department);

        var teachers = await query.OrderBy(item => item.User.FullName).ToListAsync(ct);
        var now = clock.Now();
        var end = now.Date.AddDays(13);
        var ids = teachers.Select(item => item.Id).ToList();
        var reserved = await AppointmentService.Reserved(db.Appointments.AsNoTracking())
            .Where(item => ids.Contains(item.TeacherId) && item.Date >= now.Date && item.Date <= end)
            .Select(item => new { item.TeacherId, item.Date, item.StartTime, item.EndTime }).ToListAsync(ct);
        var occupied = reserved.ToLookup(item => (item.TeacherId, item.Date), item => new AvailableTime(item.StartTime, item.EndTime));

        return Ok(teachers.Select(teacher =>
        {
            NextAvailability? nextAvailable = null;
            for (var date = now.Date; date <= end; date = date.AddDays(1))
            {
                var first = AppointmentService.AvailableTimes(teacher, date, occupied[(teacher.Id, date)].ToList(), now).FirstOrDefault();
                if (first is null)
                    continue;
                nextAvailable = new NextAvailability(date, first.StartTime, first.EndTime);
                break;
            }
            return new
            {
                teacher.Id, teacher.UserId, teacher.User.FullName, teacher.User.Email, teacher.Department,
                teacher.Designation, teacher.OfficeRoom, teacher.SlotMinutes, nextAvailable
            };
        }));
    }

    [HttpGet("{id:guid}/slots")]
    public async Task<List<AvailableTime>> GetSlots(Guid id, [FromQuery] DateOnly? date, CancellationToken ct)
    {
        if (date is null)
            throw ApiFailure.BadRequest("Choose a date for the appointment.");
        var teacher = await schedule.FindBookableTeacher(id, ct) ?? throw ApiFailure.NotFound("Teacher not found.");
        return await schedule.AvailableFor(teacher, date.Value, ct);
    }
}
