using System.Linq.Expressions;
using BiitParentAppointment.Api.Data;

namespace BiitParentAppointment.Api.Contracts;

public sealed record UserResponse(Guid Id, string FullName, string Email, string Phone, string Role, bool IsActive);
public sealed record StudentResponse(Guid Id, string Name, string RollNo, string Program, string Semester);
public sealed record FacultyResponse(string Department, string Designation, string OfficeRoom, int SlotMinutes);
public sealed record ParentResponse(Guid Id, string FullName, string Email, string Phone, string Address, StudentResponse? Student);
public sealed record TeacherResponse(Guid Id, Guid UserId, string FullName, string Email, string Phone,
    string Department, string Designation, string OfficeRoom, int SlotMinutes, int SlotCount);
public sealed record AvailableTime(TimeOnly StartTime, TimeOnly EndTime);
public sealed record NextAvailability(DateOnly Date, TimeOnly StartTime, TimeOnly EndTime);
public sealed record SlotResponse(Guid Id, int DayOfWeek, TimeOnly StartTime, TimeOnly EndTime, bool IsActive);
public sealed record AppointmentResponse(Guid Id, Guid TeacherId, string ParentName, string StudentName, string TeacherName,
    DateOnly Date, TimeOnly StartTime, TimeOnly EndTime, string Reason, string Status,
    string TeacherRemarks, DateTimeOffset CreatedAt, DateTimeOffset? ApprovedAt)
{
    public static readonly Expression<Func<Appointment, AppointmentResponse>> Project = item => new(
        item.Id, item.TeacherId, item.Parent.FullName, item.Student.Name, item.Teacher.User.FullName,
        item.Date, item.StartTime, item.EndTime, item.Reason, item.Status, item.TeacherRemarks, item.CreatedAt, item.ApprovedAt);
}

public static class Responses
{
    public static UserResponse User(AppUser user) =>
        new(user.Id, user.FullName, user.Email, user.Phone, user.Role, user.IsActive);

    public static ParentResponse Parent(AppUser user) =>
        new(user.Id, user.FullName, user.Email, user.Phone, user.Address, user.Student is { } student
            ? new StudentResponse(student.Id, student.Name, student.RollNo, student.Program, student.Semester)
            : null);

    public static TeacherResponse Teacher(Teacher teacher) =>
        new(teacher.Id, teacher.UserId, teacher.User.FullName, teacher.User.Email, teacher.User.Phone, teacher.Department,
            teacher.Designation, teacher.OfficeRoom, teacher.SlotMinutes, teacher.Slots.Count(slot => slot.IsActive));
}
