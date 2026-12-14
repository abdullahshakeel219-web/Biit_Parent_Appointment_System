using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize(Roles = Roles.Teacher)]
[Route("api/slots")]
public sealed class SlotsController(AppDbContext db) : BiitController
{
    [HttpGet]
    public Task<List<SlotResponse>> GetSlots(CancellationToken ct) =>
        db.AvailabilitySlots.AsNoTracking().Where(slot => slot.Teacher.UserId == AccountId && !slot.Teacher.IsRemoved)
            .OrderBy(slot => slot.DayOfWeek).ThenBy(slot => slot.StartTime)
            .Select(slot => new SlotResponse(slot.Id, (int)slot.DayOfWeek, slot.StartTime, slot.EndTime, slot.IsActive))
            .ToListAsync(ct);

    [HttpPost]
    public async Task<IActionResult> AddSlot(SlotRequest input, CancellationToken ct)
    {
        var teacherId = await FindTeacherId(ct);
        await using var transaction = await DatabaseGate.ForTeacher(db, teacherId, ct);
        var teacher = await db.Teachers.AsNoTracking().SingleOrDefaultAsync(item => item.Id == teacherId
            && !item.IsRemoved && item.User.IsActive && item.User.Role == Roles.Teacher, ct)
            ?? throw ApiFailure.NotFound("Teacher profile not found.");
        var day = (DayOfWeek)input.DayOfWeek!.Value;
        var start = input.StartTime!.Value;
        var end = input.EndTime!.Value;
        if (end <= start || (end - start).TotalMinutes < teacher.SlotMinutes)
            throw ApiFailure.BadRequest($"The availability window must be at least {teacher.SlotMinutes} minutes.");
        if (await db.AvailabilitySlots.AnyAsync(slot => slot.TeacherId == teacherId && slot.DayOfWeek == day
            && slot.StartTime < end && slot.EndTime > start, ct))
            throw ApiFailure.Conflict("This availability overlaps an existing window.");

        var slot = new AvailabilitySlot { TeacherId = teacherId, DayOfWeek = day, StartTime = start, EndTime = end };
        db.AvailabilitySlots.Add(slot);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return StatusCode(StatusCodes.Status201Created, new SlotResponse(slot.Id, (int)day, start, end, true));
    }

    [HttpPut("{id:guid}/toggle")]
    public Task<IActionResult> Toggle(Guid id, CancellationToken ct) => ChangeSlot(id, false, ct);

    [HttpDelete("{id:guid}")]
    public Task<IActionResult> Delete(Guid id, CancellationToken ct) => ChangeSlot(id, true, ct);

    private async Task<IActionResult> ChangeSlot(Guid id, bool delete, CancellationToken ct)
    {
        var teacherId = await FindTeacherId(ct);
        await using var transaction = await DatabaseGate.ForTeacher(db, teacherId, ct);
        var slot = await db.AvailabilitySlots.SingleOrDefaultAsync(item => item.Id == id && item.TeacherId == teacherId
            && item.Teacher.User.IsActive && !item.Teacher.IsRemoved, ct)
            ?? throw ApiFailure.NotFound("Availability window not found.");
        if (delete)
            db.AvailabilitySlots.Remove(slot);
        else
            slot.IsActive = !slot.IsActive;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return NoContent();
    }

    private async Task<Guid> FindTeacherId(CancellationToken ct) =>
        await db.Teachers.Where(item => item.UserId == AccountId && !item.IsRemoved)
            .Select(item => (Guid?)item.Id).SingleOrDefaultAsync(ct)
            ?? throw ApiFailure.NotFound("Teacher profile not found.");
}
