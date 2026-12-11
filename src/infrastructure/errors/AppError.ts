export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);

    this.statusCode = statusCode;
    this.code = code;
    this.details = details;

    // 🔑 Línea clave para que instanceof funcione correctamente
    Object.setPrototypeOf(this, new.target.prototype);

    // 🔎 Guarda un stack trace limpio (sin incluir el constructor)
    Error.captureStackTrace(this);
  }
}
