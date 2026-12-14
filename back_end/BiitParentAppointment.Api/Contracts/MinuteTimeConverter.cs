using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace BiitParentAppointment.Api.Contracts;

public sealed class MinuteTimeConverter : JsonConverter<TimeOnly>
{
    public override TimeOnly Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String
            && TimeOnly.TryParseExact(reader.GetString(), ["HH:mm", "HH:mm:ss"], CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var time) && time.Second == 0)
        {
            return time;
        }

        throw new JsonException("Use HH:mm for a time, for example 09:30.");
    }

    public override void Write(Utf8JsonWriter writer, TimeOnly value, JsonSerializerOptions options) =>
        writer.WriteStringValue(value.ToString("HH:mm", CultureInfo.InvariantCulture));
}
