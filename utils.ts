export function serializeClock(clock: Record<string, number>): string {
    const ordered: Record<string, number> = {};
    for (const id of Object.keys(clock).sort()) ordered[id] = clock[id];
    return JSON.stringify(ordered);
}
