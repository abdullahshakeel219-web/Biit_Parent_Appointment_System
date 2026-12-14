using System.Security.Cryptography;
using System.Text;
using BiitParentAppointment.Api.Contracts;
using BiitParentAppointment.Api.Data;
using BiitParentAppointment.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
var useLocalDatabase = builder.Environment.IsDevelopment()
    && builder.Configuration.GetValue<bool>("UseLocalDatabase");
if (useLocalDatabase)
{
    var localDatabasePath = Path.Combine(builder.Environment.ContentRootPath, "biit-local.db");
    var connection = new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder
    {
        DataSource = localDatabasePath,
        ForeignKeys = true
    };
    builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlite(connection.ToString()));
}
else
{
    var connection = builder.Configuration.GetConnectionString("BiitDatabase")
        ?? throw new InvalidOperationException("Set ConnectionStrings:BiitDatabase to your SQL Server connection string.");
    builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlServer(connection));
}

builder.Services.AddProblemDetails();
builder.Services.AddControllers(options => options.Filters.Add<ApiExceptionFilter>())
    .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new MinuteTimeConverter()));
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod()));

var keyText = builder.Configuration["Jwt:Key"];
var keyBytes = string.IsNullOrWhiteSpace(keyText)
    ? builder.Environment.IsDevelopment()
        ? RandomNumberGenerator.GetBytes(32)
        : throw new InvalidOperationException("Configure a JWT signing key outside Development.")
    : Encoding.UTF8.GetBytes(keyText);
if (keyBytes.Length < 32)
    throw new InvalidOperationException("Jwt:Key must contain at least 32 bytes.");

var jwt = new JwtSettings(
    builder.Configuration["Jwt:Issuer"] ?? "BiitParentAppointment.Api",
    builder.Configuration["Jwt:Audience"] ?? "BiitParentAppointment.React",
    new SymmetricSecurityKey(keyBytes));
builder.Services.AddSingleton(jwt);
builder.Services.AddSingleton(new CampusClock(
    TimeZoneInfo.FindSystemTimeZoneById(builder.Configuration["Scheduling:TimeZone"] ?? "Asia/Karachi")));
builder.Services.AddScoped<IPasswordHasher<AppUser>, PasswordHasher<AppUser>>();
builder.Services.AddScoped<AppointmentService>();
builder.Services.AddHostedService<ReminderService>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = jwt.Issuer,
        ValidAudience = jwt.Audience,
        IssuerSigningKey = jwt.Key,
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateIssuerSigningKey = true,
        ValidateLifetime = true,
        RoleClaimType = "role",
        NameClaimType = "sub",
        ClockSkew = TimeSpan.FromSeconds(30)
    };
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var principal = context.Principal;
            if (!Guid.TryParse(principal?.FindFirst("sub")?.Value, out var userId)
                || !int.TryParse(principal?.FindFirst("ver")?.Value, out var version))
            {
                context.Fail("Invalid account claims.");
                return;
            }

            var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var role = principal.FindFirst("role")?.Value;
            var valid = await db.Users.AnyAsync(user => user.Id == userId && user.IsActive
                && user.TokenVersion == version && user.Role == role, context.HttpContext.RequestAborted);
            if (!valid)
                context.Fail("The account or session is no longer active.");
        }
    };
});
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseExceptionHandler();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger(options => options.RouteTemplate = "openapi/{documentName}.json");
    if (useLocalDatabase)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await database.Database.EnsureCreatedAsync();
    }
    if (app.Configuration.GetValue<bool>("DemoData:Enabled"))
        await DemoSeed.InitializeAsync(app.Services);
}

app.MapGet("/", () => Results.Ok(new { service = "BIIT Parent Appointment API", status = "running" }));
app.MapControllers();
await app.RunAsync();
