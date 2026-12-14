using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[Route("api")]
public sealed class ProfileController(AppDbContext db) : BiitController
{
    [Authorize(Roles = Roles.Parent)]
    [HttpGet("parents/me")]
    public async Task<ParentResponse> GetParent(CancellationToken ct) =>
        Responses.Parent(await db.Users.AsNoTracking().Include(user => user.Student)
            .SingleAsync(user => user.Id == AccountId, ct));

    [Authorize(Roles = Roles.Parent)]
    [HttpPut("parents/me")]
    public async Task<ParentResponse> SaveParent(ParentProfileRequest input, CancellationToken ct)
    {
        await using var transaction = await DatabaseGate.Begin(db, $"biit:account:{AccountId:D}", ct);
        var user = await db.Users.Include(item => item.Student).SingleAsync(item => item.Id == AccountId, ct);
        if (!user.IsActive || user.Role != Roles.Parent)
            throw ApiFailure.Forbidden("This parent account is unavailable.");
        await AccountDetails.RequireUniqueEmail(db, input.Email, user.Id, ct);
        AccountDetails.Apply(user, input);
        user.Address = input.Address?.Trim() ?? "";
        user.Student ??= new Student { Parent = user, ParentId = user.Id };
        user.Student.Name = input.StudentName.Trim();
        user.Student.RollNo = input.RollNo.Trim();
        user.Student.Program = input.Program?.Trim() ?? "";
        user.Student.Semester = input.Semester?.Trim() ?? "";
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return Responses.Parent(user);
    }

    [Authorize(Roles = Roles.Teacher)]
    [HttpGet("teachers/me")]
    public async Task<TeacherResponse> GetTeacher(CancellationToken ct) =>
        Responses.Teacher(await FindTeacher(AccountId, ct));

    [Authorize(Roles = Roles.Teacher)]
    [HttpPut("teachers/me")]
    public async Task<TeacherResponse> SaveTeacher(TeacherProfileRequest input, CancellationToken ct)
    {
        await using var accountLock = await DatabaseGate.Begin(db, $"biit:account:{AccountId:D}", ct);
        var teacher = await FindTeacher(AccountId, ct);
        await DatabaseGate.Acquire(db, $"biit:teacher:{teacher.Id:D}", ct);
        await AccountDetails.RequireUniqueEmail(db, input.Email, teacher.UserId, ct);
        AccountDetails.Apply(teacher.User, input);
        teacher.Department = input.Department.Trim();
        teacher.Designation = input.Designation.Trim();
        teacher.OfficeRoom = input.OfficeRoom?.Trim() ?? "";
        teacher.SlotMinutes = input.SlotMinutes;
        await db.SaveChangesAsync(ct);
        await accountLock.CommitAsync(ct);
        return Responses.Teacher(teacher);
    }

    private async Task<Teacher> FindTeacher(Guid accountId, CancellationToken ct) =>
        await db.Teachers.Include(item => item.User).Include(item => item.Slots)
            .SingleOrDefaultAsync(item => item.UserId == accountId && item.User.IsActive && !item.IsRemoved, ct)
            ?? throw ApiFailure.NotFound("Teacher profile not found.");
}
