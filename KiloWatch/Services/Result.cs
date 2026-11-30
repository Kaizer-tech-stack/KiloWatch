namespace KiloWatch.Services;

public enum ErrorKind { None, NotFound, Validation }

/// <summary>Outcome of a service call. Lets controllers map failures to NotFound() or a ModelState error without exceptions.</summary>
public class Result
{
    public ErrorKind Kind { get; }
    public string? Message { get; }
    public string? Field { get; }
    public bool Succeeded => Kind == ErrorKind.None;

    protected Result(ErrorKind kind, string? message = null, string? field = null)
    {
        Kind = kind;
        Message = message;
        Field = field;
    }

    public static Result Ok() => new(ErrorKind.None);
    public static Result NotFound() => new(ErrorKind.NotFound);
    public static Result Invalid(string message, string? field = null) => new(ErrorKind.Validation, message, field);
}

public class Result<T> : Result
{
    public T? Value { get; }

    private Result(ErrorKind kind, T? value, string? message = null, string? field = null)
        : base(kind, message, field) => Value = value;

    public static Result<T> Ok(T value) => new(ErrorKind.None, value);
    public static new Result<T> NotFound() => new(ErrorKind.NotFound, default);
    public static new Result<T> Invalid(string message, string? field = null) => new(ErrorKind.Validation, default, message, field);
}
