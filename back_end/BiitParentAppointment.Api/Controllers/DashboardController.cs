using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize(Roles = Roles.Teacher)]
[Route("api/teacher/dashboard")]
public sealed class DashboardController(AppDbContext db, CampusClock clock) : BiitController
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var today = clock.Now().Date;
        var weekStart = today.AddDays(-(((int)today.DayOfWeek + 6) % 7));
        var weekEnd = weekStart.AddDays(6);
        var query = db.Appointments.AsNoTracking().Where(item => item.Teacher.UserId == AccountId && !item.Teacher.IsRemoved);
        var approved = query.Where(item => item.Status == AppointmentStatuses.Approved);
        var appointments = await approved.Where(item => item.Date == today).OrderBy(item => item.StartTime)
            .Select(AppointmentResponse.Project).ToListAsync(ct);

        return Ok(new
        {
            today = appointments.Count,
            pending = await query.CountAsync(item => item.Status == AppointmentStatuses.Pending, ct),
            thisWeek = await approved.CountAsync(item => item.Date >= weekStart && item.Date <= weekEnd, ct),
            appointments
        });
    }
}

[Authorize(Roles = Roles.Admin)]
[Route("api/reports")]
public sealed class ReportsController(AppDbContext db) : BiitController
{
    [HttpGet]
    public async Task<IActionResult> Get([FromQuery] AppointmentFilter filter, CancellationToken ct)
    {
        var teachers = await AppointmentService.ApplyFilter(db.Appointments.AsNoTracking(), filter)
            .GroupBy(item => new { item.TeacherId, TeacherName = item.Teacher.User.FullName })
            .Select(group => new
            {
                group.Key.TeacherId, group.Key.TeacherName, total = group.Count(),
                approved = group.Count(item => item.Status == AppointmentStatuses.Approved),
                cancelled = group.Count(item => item.Status == AppointmentStatuses.Cancelled),
                completed = group.Count(item => item.Status == AppointmentStatuses.Completed)
            }).OrderBy(row => row.TeacherName).ToListAsync(ct);

        return Ok(new
        {
            total = teachers.Sum(row => row.total),
            approved = teachers.Sum(row => row.approved),
            cancelled = teachers.Sum(row => row.cancelled),
            completed = teachers.Sum(row => row.completed),
            teachers
        });
    }
}
