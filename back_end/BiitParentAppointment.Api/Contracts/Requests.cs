using System.ComponentModel.DataAnnotations;

namespace BiitParentAppointment.Api.Contracts;

public class ContactRequest
{
    [Required, StringLength(100)] public string FullName { get; init; } = "";
    [Required, EmailAddress, StringLength(254)] public string Email { get; init; } = "";
    [Required, RegularExpression(@"\+?[0-9 ]{10,16}")] public string Phone { get; init; } = "";
}

public sealed class RegisterRequest : ContactRequest
{
    [Required, StringLength(100)] public string StudentName { get; init; } = "";
    [Required, StringLength(40)] public string RollNo { get; init; } = "";
    [Required, StringLength(128, MinimumLength = 6)] public string Password { get; init; } = "";
    [Required, Compare(nameof(Password))] public string ConfirmPassword { get; init; } = "";
}

public sealed class LoginRequest
{
    [Required, EmailAddress, StringLength(254)] public string Email { get; init; } = "";
    [Required, StringLength(128)] public string Password { get; init; } = "";
    [Required, StringLength(16)] public string Role { get; init; } = "";
}

public sealed class PasswordRequest
{
    [Required, StringLength(128)] public string OldPassword { get; init; } = "";
    [Required, StringLength(128, MinimumLength = 6)] public string NewPassword { get; init; } = "";
    [Required, Compare(nameof(NewPassword))] public string ConfirmPassword { get; init; } = "";
}

public sealed class ParentProfileRequest : ContactRequest
{
    [StringLength(240)] public string? Address { get; init; }
    [Required, StringLength(100)] public string StudentName { get; init; } = "";
    [Required, StringLength(40)] public string RollNo { get; init; } = "";
    [StringLength(100)] public string? Program { get; init; }
    [RegularExpression(@"(?:[1-9]|1[0-2])?")] public string? Semester { get; init; }
}

public sealed class TeacherProfileRequest : ContactRequest
{
    [Required, StringLength(80)] public string Department { get; init; } = "";
    [Required, StringLength(80)] public string Designation { get; init; } = "";
    [StringLength(50)] public string? OfficeRoom { get; init; }
    [Range(5, 120)] public int SlotMinutes { get; init; }
}

public sealed class SaveUserRequest : ContactRequest
{
    [Required, StringLength(16)] public string Role { get; init; } = "";
    [Required] public bool? IsActive { get; init; }
    [StringLength(128)] public string? Password { get; init; }
    [StringLength(80)] public string? Department { get; init; }
    [StringLength(80)] public string? Designation { get; init; }
    [StringLength(50)] public string? OfficeRoom { get; init; }
    [Range(5, 120)] public int? SlotMinutes { get; init; }
}

public sealed class UserStatusRequest
{
    [Required] public bool? IsActive { get; init; }
}

public sealed class BookRequest
{
    [Required] public Guid? TeacherId { get; init; }
    [Required] public DateOnly? Date { get; init; }
    [Required] public TimeOnly? StartTime { get; init; }
    [Required, StringLength(500)] public string Reason { get; init; } = "";
}

public sealed class UpdateAppointmentRequest
{
    [StringLength(500)] public string? Remarks { get; init; }
}

public sealed class SlotRequest
{
    [Required, Range(0, 6)] public int? DayOfWeek { get; init; }
    [Required] public TimeOnly? StartTime { get; init; }
    [Required] public TimeOnly? EndTime { get; init; }
}

public sealed class AppointmentFilter
{
    [StringLength(100)] public string? Search { get; init; }
    [StringLength(16)] public string? Status { get; init; }
    public DateOnly? Date { get; init; }
    public DateOnly? From { get; init; }
    public DateOnly? To { get; init; }
    public Guid? TeacherId { get; init; }
    [Range(1, 1000000)] public int Page { get; init; } = 1;
    [Range(1, 100)] public int PageSize { get; init; } = 10;
}
