using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize]
[Route("api/appointments")]
public sealed class AppointmentsController(AppDbContext db, AppointmentService schedule) : BiitController
{
    [Authorize(Roles = Roles.Parent)]
    [HttpPost]
    public async Task<IActionResult> Book(BookRequest input, CancellationToken ct)
    {
        var appointment = await schedule.Book(AccountId, input, ct);
        return CreatedAtAction(nameof(GetAppointment), new { id = appointment.Id }, appointment);
    }

    [Authorize(Roles = Roles.Parent)]
    [HttpGet("my")]
    public Task<List<AppointmentResponse>> Mine([FromQuery] AppointmentFilter filter, CancellationToken ct) =>
        ListAppointments(db.Appointments.Where(item => item.ParentId == AccountId), filter, ct);

    [Authorize(Roles = Roles.Parent)]
    [HttpGet("{id:guid}")]
    public async Task<AppointmentResponse> GetAppointment(Guid id, CancellationToken ct) =>
        await db.Appointments.AsNoTracking().Where(item => item.Id == id && item.ParentId == AccountId)
            .Select(AppointmentResponse.Project).SingleOrDefaultAsync(ct)
            ?? throw ApiFailure.NotFound("Appointment not found.");

    [Authorize(Roles = Roles.Teacher)]
    [HttpGet("teacher")]
    public Task<List<AppointmentResponse>> ForTeacher([FromQuery] AppointmentFilter filter, CancellationToken ct) =>
        ListAppointments(db.Appointments.Where(item => item.Teacher.UserId == AccountId && !item.Teacher.IsRemoved), filter, ct);

    [Authorize(Roles = Roles.Admin)]
    [HttpGet]
    public async Task<IActionResult> Records([FromQuery] AppointmentFilter filter, CancellationToken ct)
    {
        var query = AppointmentService.ApplyFilter(db.Appointments.AsNoTracking(), filter);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(item => item.Date).ThenByDescending(item => item.StartTime).ThenBy(item => item.Id)
            .Skip((filter.Page - 1) * filter.PageSize).Take(filter.PageSize).Select(AppointmentResponse.Project).ToListAsync(ct);
        return Ok(new { items, total });
    }

    [Authorize(Roles = Roles.Teacher)]
    [HttpPut("{id:guid}/approve")]
    public Task<AppointmentResponse> Approve(Guid id, UpdateAppointmentRequest? input, CancellationToken ct) =>
        schedule.ChangeStatus(id, AccountId, false, "approve", input?.Remarks, ct);

    [Authorize(Roles = Roles.Teacher)]
    [HttpPut("{id:guid}/reject")]
    public Task<AppointmentResponse> Reject(Guid id, UpdateAppointmentRequest? input, CancellationToken ct) =>
        schedule.ChangeStatus(id, AccountId, false, "reject", input?.Remarks, ct);

    [Authorize(Roles = Roles.Teacher)]
    [HttpPut("{id:guid}/complete")]
    public Task<AppointmentResponse> Complete(Guid id, UpdateAppointmentRequest? input, CancellationToken ct) =>
        schedule.ChangeStatus(id, AccountId, false, "complete", input?.Remarks, ct);

    [Authorize(Roles = Roles.Parent + "," + Roles.Teacher)]
    [HttpPut("{id:guid}/cancel")]
    public Task<AppointmentResponse> Cancel(Guid id, UpdateAppointmentRequest? input, CancellationToken ct) =>
        schedule.ChangeStatus(id, AccountId, User.IsInRole(Roles.Parent), "cancel", input?.Remarks, ct);

    private static Task<List<AppointmentResponse>> ListAppointments(IQueryable<Appointment> query, AppointmentFilter filter, CancellationToken ct) =>
        AppointmentService.ApplyFilter(query.AsNoTracking(), filter).OrderBy(item => item.Date).ThenBy(item => item.StartTime)
            .Select(AppointmentResponse.Project).ToListAsync(ct);
}
