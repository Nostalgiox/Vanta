// Linux exposes process names through /proc/<pid>/comm, which is truncated to
// 15 characters (TASK_COMM_LEN - 1).
const LINUX_COMM_MAX_LENGTH = 15;

function normalizeName(value: string): string {
  return value.trim().toLowerCase();
}

function executableName(path: string): string {
  const normalized = path.replace(/\\/g, "/");
  const separator = normalized.lastIndexOf("/");

  return normalizeName(
    separator >= 0 ? normalized.slice(separator + 1) : normalized,
  );
}

export function findTrainerProcesses(
  trainer: TrainerManifest,
  processes: ProcessInfo[],
): ProcessInfo[] {
  const executables = [
    ...(trainer.executables.windows ?? []),
    ...(trainer.executables.linux ?? []),
  ]
    .map(normalizeName)
    .filter(Boolean);

  if (executables.length === 0) {
    return [];
  }

  const executableSet = new Set(executables);

  return processes.filter((process) => {
    const processName = normalizeName(process.name);
    const processExecutable = process.path
      ? executableName(process.path)
      : "";

    if (processExecutable && executableSet.has(processExecutable)) {
      return true;
    }

    if (executableSet.has(processName)) {
      return true;
    }

    return (
      processName.length === LINUX_COMM_MAX_LENGTH &&
      executables.some((executable) => executable.startsWith(processName))
    );
  });
}

export function matchTrainerProcess(
  trainer: TrainerManifest,
  processes: ProcessInfo[],
): ProcessInfo | null {
  return findTrainerProcesses(trainer, processes)[0] ?? null;
}
