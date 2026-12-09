export function getDurationStatus(elapsedMs, durationMinutes) {
  const elapsed = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const duration = Number(durationMinutes);

  if (!Number.isFinite(duration) || duration <= 0) {
    return { level: 'normal', overrunMinutes: 0 };
  }

  const plannedMs = duration * 60_000;
  if (elapsed >= plannedMs) {
    return {
      level: 'overrun',
      overrunMinutes: Math.max(1, Math.ceil((elapsed - plannedMs) / 60_000)),
    };
  }

  if (elapsed >= plannedMs * 0.8) {
    return { level: 'warning', overrunMinutes: 0 };
  }

  return { level: 'normal', overrunMinutes: 0 };
}
