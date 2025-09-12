// Centralized error logging wrappers for Convex functions
// Keep success paths untouched; only log when an error is thrown

type AnyContext = any;

function safeSerialize(input: unknown): unknown {
  try {
    if (input === undefined) return undefined;
    // Avoid logging huge payloads or non-serializable values
    if (typeof input === "string" && input.length > 2000) {
      return `${input.slice(0, 2000)}…[truncated]`;
    }
    return JSON.parse(JSON.stringify(input));
  } catch (_err) {
    return "[unserializable args]";
  }
}

// Preserve handler signature via generics
export function withErrorLogging<H extends (...params: any[]) => any>(
  name: string,
  handler: H,
): (...params: Parameters<H>) => Promise<Awaited<ReturnType<H>>> {
  return (async (...params: Parameters<H>) => {
    try {
      return await handler(...params);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      const maybeArgs = params.length >= 2 ? params[1] : undefined;
      const loggedArgs = safeSerialize(maybeArgs);
      console.error(`[ConvexError] ${name}`, { message, stack, args: loggedArgs });
      throw error;
    }
  }) as (...params: Parameters<H>) => Promise<Awaited<ReturnType<H>>>;
}

export function withHttpErrorLogging(
  name: string,
  handler: (ctx: AnyContext, req: Request) => Promise<Response> | Response,
) {
  return async (ctx: AnyContext, req: Request): Promise<Response> => {
    try {
      return await handler(ctx, req);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const stack = error instanceof Error ? error.stack : undefined;
      console.error(`[ConvexHTTPError] ${name}`, {
        message,
        stack,
        method: req.method,
        url: req.url,
      });
      throw error;
    }
  };
}


