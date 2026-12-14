using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Authorize]
[Route("api/notifications")]
public sealed class NotificationsController(AppDbContext db) : BiitController
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct) =>
        Ok(await db.Notifications.AsNoTracking().Where(item => item.UserId == AccountId)
            .OrderByDescending(item => item.CreatedAt)
            .Select(item => new { item.Id, item.Title, item.Message, item.IsRead, item.CreatedAt }).ToListAsync(ct));

    [HttpPut("{id:guid}/read")]
    public async Task<IActionResult> Read(Guid id, CancellationToken ct)
    {
        var count = await db.Notifications.Where(item => item.Id == id && item.UserId == AccountId)
            .ExecuteUpdateAsync(change => change.SetProperty(item => item.IsRead, true), ct);
        if (count == 0)
            throw ApiFailure.NotFound("Notification not found.");
        return NoContent();
    }

    [HttpPut("read-all")]
    public async Task<IActionResult> ReadAll(CancellationToken ct)
    {
        await db.Notifications.Where(item => item.UserId == AccountId && !item.IsRead)
            .ExecuteUpdateAsync(change => change.SetProperty(item => item.IsRead, true), ct);
        return NoContent();
    }
}
