export function getIpcErrorMessage(error: unknown, fallback: string): string {
  // Errors rejected through contextBridge come from another realm, so
  // `instanceof Error` is not reliable in the renderer; read `.message`.
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof (error as { message?: unknown }).message === "string"
        ? (error as { message: string }).message
        : "";

  const message = raw.replace(
    /^Error invoking remote method '[^']+': (?:Error: )?/,
    "",
  );

  return message || fallback;
}
