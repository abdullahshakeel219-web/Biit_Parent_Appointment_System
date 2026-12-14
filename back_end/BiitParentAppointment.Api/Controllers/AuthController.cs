using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BiitParentAppointment.Api.Controllers;

[ApiController]
public abstract class BiitController : ControllerBase
{
    protected Guid AccountId => Guid.Parse(User.FindFirst("sub")!.Value);
}

[Route("api/auth")]
public sealed class AuthController(AppDbContext db, IPasswordHasher<AppUser> passwords, JwtSettings jwt) : BiitController
{
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest input, CancellationToken ct)
    {
        await AccountDetails.RequireUniqueEmail(db, input.Email, null, ct);
        var user = new AppUser { Role = Roles.Parent };
        AccountDetails.Apply(user, input);
        user.PasswordHash = passwords.HashPassword(user, input.Password);
        user.Student = new Student { Parent = user, ParentId = user.Id, Name = input.StudentName.Trim(), RollNo = input.RollNo.Trim() };
        db.Users.Add(user);
        await db.SaveChangesAsync(ct);
        return StatusCode(StatusCodes.Status201Created, Responses.User(user));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest input, CancellationToken ct)
    {
        var email = AccountDetails.EmailKey(input.Email);
        var user = await db.Users.SingleOrDefaultAsync(item => item.NormalizedEmail == email && item.IsActive, ct);

        if (user is null || !string.Equals(user.Role, input.Role, StringComparison.Ordinal)
            || passwords.VerifyHashedPassword(user, user.PasswordHash, input.Password) == PasswordVerificationResult.Failed)
            return Unauthorized(new { message = "Check your email, password, and selected role." });

        return Ok(new { token = jwt.Issue(user), user = Responses.User(user) });
    }

    [Authorize]
    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword(PasswordRequest input, CancellationToken ct)
    {
        await using var transaction = await DatabaseGate.Begin(db, $"biit:account:{AccountId:D}", ct);
        var user = await db.Users.SingleAsync(item => item.Id == AccountId, ct);
        if (passwords.VerifyHashedPassword(user, user.PasswordHash, input.OldPassword) == PasswordVerificationResult.Failed)
            throw ApiFailure.BadRequest("The current password is incorrect.");

        user.PasswordHash = passwords.HashPassword(user, input.NewPassword);
        user.TokenVersion++;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return NoContent();
    }
}
