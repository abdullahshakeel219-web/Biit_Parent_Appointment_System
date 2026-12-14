using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Data.SqlClient;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BiitParentAppointment.Api.Services;

public sealed class ApiFailure(int status, string message) : Exception(message)
{
    public int Status { get; } = status;

    public static ApiFailure BadRequest(string message) => new(StatusCodes.Status400BadRequest, message);
    public static ApiFailure Forbidden(string message) => new(StatusCodes.Status403Forbidden, message);
    public static ApiFailure NotFound(string message) => new(StatusCodes.Status404NotFound, message);
    public static ApiFailure Conflict(string message) => new(StatusCodes.Status409Conflict, message);
}

public sealed class ApiExceptionFilter : IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        var failure = context.Exception switch
        {
            ApiFailure apiFailure => apiFailure,
            SqlException { Number: 51000 or 1205 } =>
                ApiFailure.Conflict("This record is being updated. Try again."),
            SqliteException { SqliteErrorCode: 5 or 6 } or
                DbUpdateException { InnerException: SqliteException { SqliteErrorCode: 5 or 6 } } =>
                ApiFailure.Conflict("This record is being updated. Try again."),
            DbUpdateException { InnerException: SqlException { Number: 2601 or 2627 } } or
                DbUpdateException { InnerException: SqliteException { SqliteExtendedErrorCode: 1555 or 2067 } } =>
                ApiFailure.Conflict("This record conflicts with existing data. Refresh and try again."),
            _ => null
        };
        if (failure is null)
            return;

        context.Result = new ObjectResult(new ProblemDetails
        {
            Status = failure.Status,
            Title = failure.Message
        }) { StatusCode = failure.Status };
        context.ExceptionHandled = true;
    }
}

public static class AccountDetails
{
    public static string EmailKey(string email) => email.Trim().ToUpperInvariant();

    public static void Apply(AppUser user, ContactRequest input)
    {
        user.FullName = input.FullName.Trim();
        user.Email = input.Email.Trim();
        user.NormalizedEmail = EmailKey(input.Email);
        user.Phone = input.Phone.Trim();
    }

    public static async Task RequireUniqueEmail(AppDbContext db, string email, Guid? id, CancellationToken ct)
    {
        var normalized = EmailKey(email);
        if (await db.Users.AnyAsync(user => user.NormalizedEmail == normalized && user.Id != id, ct))
            throw ApiFailure.Conflict("That email address is already in use.");
    }
}

public sealed class CampusClock(TimeZoneInfo zone)
{
    public (DateOnly Date, TimeOnly Time) Now()
    {
        var local = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, zone);
        return (DateOnly.FromDateTime(local.DateTime), TimeOnly.FromDateTime(local.DateTime));
    }
}

public static class DatabaseGate
{
    public static Task<IDbContextTransaction> ForTeacher(AppDbContext db, Guid teacherId, CancellationToken ct) =>
        Begin(db, $"biit:teacher:{teacherId:D}", ct);

    public static async Task<IDbContextTransaction> Begin(AppDbContext db, string resource, CancellationToken ct)
    {
        var transaction = await db.Database.BeginTransactionAsync(ct);
        try
        {
            await Acquire(db, resource, ct);
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }

    public static async Task Acquire(AppDbContext db, string resource, CancellationToken ct)
    {
        // SQLite reserves the database for this writer when the transaction starts.
        if (db.Database.IsSqlite())
            return;

        // SQL Server releases this lock when the surrounding transaction ends.
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            DECLARE @result int;
            EXEC @result = sp_getapplock @Resource = {resource}, @LockMode = 'Exclusive',
                @LockOwner = 'Transaction', @LockTimeout = 8000;
            IF @result < 0 THROW 51000, 'Could not acquire the application lock.', 1;
            """, ct);
    }
}
