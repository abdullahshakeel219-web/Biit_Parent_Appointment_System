using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using BiitParentAppointment.Api.Data;
using Microsoft.IdentityModel.Tokens;

namespace BiitParentAppointment.Api.Services;

public sealed record JwtSettings(string Issuer, string Audience, SymmetricSecurityKey Key)
{
    public string Issue(AppUser user)
    {
        var claims = new[]
        {
            new Claim("sub", user.Id.ToString()),
            new Claim("role", user.Role),
            new Claim("ver", user.TokenVersion.ToString(System.Globalization.CultureInfo.InvariantCulture))
        };
        var token = new JwtSecurityToken(Issuer, Audience, claims, DateTime.UtcNow, DateTime.UtcNow.AddHours(4),
            new SigningCredentials(Key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
