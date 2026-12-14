using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Services;

public sealed class AppointmentService(AppDbContext db, CampusClock clock)
{
    public static IQueryable<Appointment> Reserved(IQueryable<Appointment> query) =>
        query.Where(item => item.Status == AppointmentStatuses.Pending || item.Status == AppointmentStatuses.Approved);

    public static IQueryable<Appointment> ApplyFilter(IQueryable<Appointment> query, AppointmentFilter filter)
    {
        if (filter.From > filter.To)
            throw ApiFailure.BadRequest("The end date must be on or after the start date.");
        if (!string.IsNullOrWhiteSpace(filter.Status))
        {
            var status = filter.Status.Trim();
            if (!AppointmentStatuses.IsValid(status))
                throw ApiFailure.BadRequest("Choose a valid appointment status.");
            query = query.Where(item => item.Status == status);
        }

        if (filter.Date is { } date)
            query = query.Where(item => item.Date == date);
        if (filter.From is { } from)
            query = query.Where(item => item.Date >= from);
        if (filter.To is { } to)
            query = query.Where(item => item.Date <= to);
        if (filter.TeacherId is { } teacherId)
            query = query.Where(item => item.TeacherId == teacherId);
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var search = filter.Search.Trim();
            query = query.Where(item => item.Parent.FullName.Contains(search) || item.Teacher.User.FullName.Contains(search));
        }
        return query;
    }

    public async Task<Teacher?> FindBookableTeacher(Guid id, CancellationToken ct) =>
        await db.Teachers.AsNoTracking().Include(teacher => teacher.Slots)
            .SingleOrDefaultAsync(teacher => teacher.Id == id && !teacher.IsRemoved && teacher.User.IsActive, ct);

    public async Task<List<AvailableTime>> AvailableFor(Teacher teacher, DateOnly date, CancellationToken ct)
    {
        var occupied = await Reserved(db.Appointments.AsNoTracking())
            .Where(item => item.TeacherId == teacher.Id && item.Date == date)
            .Select(item => new AvailableTime(item.StartTime, item.EndTime)).ToListAsync(ct);
        return AvailableTimes(teacher, date, occupied, clock.Now());
    }

    public static List<AvailableTime> AvailableTimes(Teacher teacher, DateOnly date,
        IReadOnlyList<AvailableTime> occupied, (DateOnly Date, TimeOnly Time) now)
    {
        if (date < now.Date)
            return [];

        var result = new List<AvailableTime>();
        foreach (var window in teacher.Slots.Where(slot => slot.IsActive && slot.DayOfWeek == date.DayOfWeek))
        {
            var duration = TimeSpan.FromMinutes(teacher.SlotMinutes);
            for (var start = window.StartTime.ToTimeSpan(); start + duration <= window.EndTime.ToTimeSpan(); start += duration)
            {
                var from = TimeOnly.FromTimeSpan(start);
                var to = TimeOnly.FromTimeSpan(start + duration);
                if ((date != now.Date || from >= now.Time) && !occupied.Any(item => from < item.EndTime && to > item.StartTime))
                    result.Add(new AvailableTime(from, to));
            }
        }
        return result.OrderBy(slot => slot.StartTime).ToList();
    }

    public async Task<AppointmentResponse> Book(Guid parentId, BookRequest request, CancellationToken ct)
    {
        var teacherId = request.TeacherId!.Value;
        var date = request.Date!.Value;
        await using var transaction = await DatabaseGate.Begin(db, $"biit:account:{parentId:D}", ct);
        await DatabaseGate.Acquire(db, $"biit:teacher:{teacherId:D}", ct);

        var parent = await db.Users.AsNoTracking().Include(user => user.Student)
            .SingleOrDefaultAsync(user => user.Id == parentId && user.IsActive && user.Role == Roles.Parent, ct);
        if (parent?.Student is null)
            throw ApiFailure.BadRequest("Complete the student profile before booking.");

        var teacher = await FindBookableTeacher(teacherId, ct) ?? throw ApiFailure.NotFound("Teacher not found.");
        var available = await AvailableFor(teacher, date, ct);
        var time = available.FirstOrDefault(slot => slot.StartTime == request.StartTime)
            ?? throw ApiFailure.Conflict("This time is no longer available. Select another time.");

        var appointment = new Appointment
        {
            ParentId = parentId, StudentId = parent.Student.Id, TeacherId = teacherId,
            Date = date, StartTime = time.StartTime, EndTime = time.EndTime, Reason = request.Reason.Trim()
        };
        db.Appointments.Add(appointment);
        db.Notifications.Add(new Notification
        {
            UserId = teacher.UserId, Title = "New appointment request",
            Message = $"{parent.FullName} requested a meeting on {date:yyyy-MM-dd} at {time.StartTime:HH:mm}."
        });
        await db.SaveChangesAsync(ct);
        var response = await db.Appointments.Where(item => item.Id == appointment.Id).Select(AppointmentResponse.Project).SingleAsync(ct);
        await transaction.CommitAsync(ct);
        return response;
    }

    public async Task<AppointmentResponse> ChangeStatus(Guid id, Guid accountId, bool isParent,
        string action, string? remarks, CancellationToken ct)
    {
        var owned = isParent
            ? db.Appointments.Where(item => item.ParentId == accountId)
            : db.Appointments.Where(item => item.Teacher.UserId == accountId && !item.Teacher.IsRemoved);
        var teacherId = await owned.AsNoTracking().Where(item => item.Id == id)
            .Select(item => (Guid?)item.TeacherId).SingleOrDefaultAsync(ct)
            ?? throw ApiFailure.NotFound("Appointment not found.");

        await using var transaction = await DatabaseGate.ForTeacher(db, teacherId, ct);
        var appointment = await owned.Include(item => item.Teacher).SingleOrDefaultAsync(item => item.Id == id, ct)
            ?? throw ApiFailure.NotFound("Appointment not found.");
        var previous = appointment.Status;
        var next = action switch
        {
            "approve" when !isParent && previous == AppointmentStatuses.Pending => AppointmentStatuses.Approved,
            "reject" when !isParent && previous == AppointmentStatuses.Pending => AppointmentStatuses.Rejected,
            "complete" when !isParent && previous == AppointmentStatuses.Approved => AppointmentStatuses.Completed,
            "cancel" when previous == AppointmentStatuses.Approved
                || (isParent && previous == AppointmentStatuses.Pending) => AppointmentStatuses.Cancelled,
            _ => throw ApiFailure.Conflict("This action is unavailable for the current appointment status.")
        };

        appointment.Status = next;
        if (next == AppointmentStatuses.Approved)
            appointment.ApprovedAt = DateTimeOffset.UtcNow;
        if (!isParent && !string.IsNullOrWhiteSpace(remarks))
            appointment.TeacherRemarks = remarks.Trim();

        var statusText = next.ToLowerInvariant();
        db.Notifications.Add(new Notification
        {
            UserId = isParent ? appointment.Teacher.UserId : appointment.ParentId, Title = $"Appointment {statusText}",
            Message = $"The appointment on {appointment.Date:yyyy-MM-dd} at {appointment.StartTime:HH:mm} was {statusText}."
        });
        await db.SaveChangesAsync(ct);
        var response = await db.Appointments.Where(item => item.Id == id).Select(AppointmentResponse.Project).SingleAsync(ct);
        await transaction.CommitAsync(ct);
        return response;
    }
}
