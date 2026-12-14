using System.ComponentModel.DataAnnotations;

namespace BiitParentAppointment.Api.Data;

public static class Roles
{
    public const string Parent = "Parent";
    public const string Teacher = "Teacher";
    public const string Admin = "Admin";

    public static bool IsValid(string role) => role is Parent or Teacher or Admin;
}

public static class AppointmentStatuses
{
    public const string Pending = "Pending";
    public const string Approved = "Approved";
    public const string Rejected = "Rejected";
    public const string Completed = "Completed";
    public const string Cancelled = "Cancelled";

    public static bool IsValid(string value) => value is Pending or Approved or Rejected or Completed or Cancelled;
}

public sealed class AppUser
{
    public Guid Id { get; init; } = Guid.NewGuid();
    [MaxLength(100)] public string FullName { get; set; } = "";
    [MaxLength(254)] public string Email { get; set; } = "";
    [MaxLength(254)] public string NormalizedEmail { get; set; } = "";
    [MaxLength(24)] public string Phone { get; set; } = "";
    [MaxLength(240)] public string Address { get; set; } = "";
    [MaxLength(16)] public string Role { get; set; } = Roles.Parent;
    [MaxLength(500)] public string PasswordHash { get; set; } = "";
    public int TokenVersion { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
    public Student? Student { get; set; }
    public Teacher? Teacher { get; set; }
}

public sealed class Student
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ParentId { get; init; }
    public AppUser Parent { get; init; } = null!;
    [MaxLength(100)] public string Name { get; set; } = "";
    [MaxLength(40)] public string RollNo { get; set; } = "";
    [MaxLength(100)] public string Program { get; set; } = "";
    [MaxLength(2)] public string Semester { get; set; } = "";
}

public sealed class Teacher
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public AppUser User { get; init; } = null!;
    [MaxLength(80)] public string Department { get; set; } = "";
    [MaxLength(80)] public string Designation { get; set; } = "";
    [MaxLength(50)] public string OfficeRoom { get; set; } = "";
    public int SlotMinutes { get; set; } = 30;
    public bool IsRemoved { get; set; }
    public List<AvailabilitySlot> Slots { get; } = [];
}

public sealed class AvailabilitySlot
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid TeacherId { get; init; }
    public Teacher Teacher { get; init; } = null!;
    public DayOfWeek DayOfWeek { get; init; }
    public TimeOnly StartTime { get; init; }
    public TimeOnly EndTime { get; init; }
    public bool IsActive { get; set; } = true;
}

public sealed class Appointment
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ParentId { get; init; }
    public AppUser Parent { get; init; } = null!;
    public Guid StudentId { get; init; }
    public Student Student { get; init; } = null!;
    public Guid TeacherId { get; init; }
    public Teacher Teacher { get; init; } = null!;
    public DateOnly Date { get; init; }
    public TimeOnly StartTime { get; init; }
    public TimeOnly EndTime { get; init; }
    [MaxLength(500)] public string Reason { get; init; } = "";
    [MaxLength(16)] public string Status { get; set; } = AppointmentStatuses.Pending;
    [MaxLength(500)] public string TeacherRemarks { get; set; } = "";
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ApprovedAt { get; set; }
}

public sealed class Notification
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public AppUser User { get; init; } = null!;
    [MaxLength(100)] public string Title { get; init; } = "";
    [MaxLength(500)] public string Message { get; init; } = "";
    [MaxLength(80)] public string? ReminderKey { get; init; }
    public bool IsRead { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}
