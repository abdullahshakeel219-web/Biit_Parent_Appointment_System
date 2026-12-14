using BiitParentAppointment.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Services;

public sealed class ReminderService(IServiceScopeFactory scopes, CampusClock clock, ILogger<ReminderService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        do
        {
            try
            {
                await SendReminders(stoppingToken);
            }
            catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogWarning(exception, "Could not process appointment reminders. The service will retry at the next interval.");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    private async Task SendReminders(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await using var transaction = await DatabaseGate.Begin(db, "biit:reminders", ct);
        var tomorrow = clock.Now().Date.AddDays(1);
        var appointments = await db.Appointments.AsNoTracking()
            .Where(item => item.Date == tomorrow && item.Status == AppointmentStatuses.Approved)
            .Select(item => new { item.Id, item.ParentId, item.Teacher.UserId, item.StartTime }).ToListAsync(ct);

        var prefix = $"reminder:{tomorrow:yyyy-MM-dd}:";
        var sent = (await db.Notifications.AsNoTracking()
            .Where(item => item.ReminderKey != null && item.ReminderKey.StartsWith(prefix))
            .Select(item => new { item.UserId, item.ReminderKey }).ToListAsync(ct))
            .Select(item => (item.UserId, item.ReminderKey!)).ToHashSet();

        foreach (var item in appointments)
        {
            var key = prefix + item.Id;
            foreach (var recipient in new[] { item.ParentId, item.UserId })
            {
                if (sent.Add((recipient, key)))
                    db.Notifications.Add(new Notification
                    {
                        UserId = recipient, ReminderKey = key, Title = "Appointment reminder",
                        Message = $"You have an appointment tomorrow at {item.StartTime:HH:mm}."
                    });
            }
        }
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
    }
}
