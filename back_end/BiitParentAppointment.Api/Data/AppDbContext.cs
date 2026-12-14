using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BiitParentAppointment.Api.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<Teacher> Teachers => Set<Teacher>();
    public DbSet<AvailabilitySlot> AvailabilitySlots => Set<AvailabilitySlot>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configuration)
    {
        if (Database.IsSqlite())
            configuration.Properties<DateTimeOffset>().HaveConversion<UtcDateTimeOffsetConverter>();
    }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<AppUser>().HasIndex(user => user.NormalizedEmail).IsUnique();
        model.Entity<Student>().HasOne(student => student.Parent).WithOne(user => user.Student)
            .HasForeignKey<Student>(student => student.ParentId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<Teacher>().HasOne(teacher => teacher.User).WithOne(user => user.Teacher)
            .HasForeignKey<Teacher>(teacher => teacher.UserId).OnDelete(DeleteBehavior.Restrict);
        model.Entity<AvailabilitySlot>().HasIndex(slot => new { slot.TeacherId, slot.DayOfWeek });
        model.Entity<Appointment>().HasOne(item => item.Parent).WithMany().OnDelete(DeleteBehavior.Restrict);
        model.Entity<Appointment>().HasOne(item => item.Student).WithMany().OnDelete(DeleteBehavior.Restrict);
        model.Entity<Appointment>().HasOne(item => item.Teacher).WithMany().OnDelete(DeleteBehavior.Restrict);
        model.Entity<Appointment>().HasIndex(item => new { item.TeacherId, item.Date, item.StartTime }).IsUnique()
            .HasFilter("[Status] IN ('Pending', 'Approved')");
        model.Entity<Appointment>().HasIndex(item => new { item.TeacherId, item.Date, item.Status });
        model.Entity<Appointment>().HasIndex(item => new { item.ParentId, item.Date });
        model.Entity<Notification>().HasIndex(item => new { item.UserId, item.CreatedAt });
        model.Entity<Notification>().HasIndex(item => new { item.UserId, item.ReminderKey }).IsUnique()
            .HasFilter("[ReminderKey] IS NOT NULL");
    }
}

public sealed class UtcDateTimeOffsetConverter() : ValueConverter<DateTimeOffset, long>(
    value => value.UtcTicks,
    ticks => new DateTimeOffset(ticks, TimeSpan.Zero));
