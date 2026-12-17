export function getIpcErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) {
    return fallback;
  }

  const message = error.message.replace(
    /^Error invoking remote method '[^']+': (?:Error: )?/,
    "",
  );

  return message || fallback;
}
