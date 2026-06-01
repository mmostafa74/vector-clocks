import { VectorClock } from "./vector-clocks";

export interface VersionedValue<T> {
    value: T;
    clock: VectorClock;
    conflict?: boolean;
}

export class Replica<T> {
    private readonly nodeId: string;
    private store = new Map<string, VersionedValue<T>>();

    constructor(nodeId: string) {
        this.nodeId = nodeId;
    }

    // Local write
    put(key: string, value: T): void {
        const existing = this.store.get(key);

        const clock = existing
            ? existing.clock.clone()
            : new VectorClock();

        clock.tick(this.nodeId);

        this.store.set(key, {
            value,
            clock,
            conflict: false,
        });
    }

    // Read
    get(key: string): VersionedValue<T> | undefined {
        return this.store.get(key);
    }

    // Send version to another replica
    replicate(key: string, target: Replica<T>): void {
        const version = this.store.get(key);
        if (!version) return;

        target.receiveReplication(key, version);
    }

    // Receive remote version (conflict detection only)
    receiveReplication(key: string, incoming: VersionedValue<T>): void {
        const local = this.store.get(key);

        // If no local value, accept remote
        if (!local) {
            this.store.set(key, {
                value: incoming.value,
                clock: incoming.clock.clone(),
                conflict: false,
            });
            return;
        }

        const comparison = local.clock.compare(incoming.clock);

        switch (comparison) {
            case "before":
                // remote is newer → overwrite
                this.store.set(key, {
                    value: incoming.value,
                    clock: incoming.clock.clone(),
                    conflict: false,
                });
                return;

            case "after":
                // local is newer → ignore remote
                return;

            case "equal":
                // same version → do nothing
                return;

            case "concurrent":
                // ONLY detect conflict, do not resolve
                this.store.set(key, {
                    value: local.value, // keep local value
                    clock: local.clock.clone(),
                    conflict: true,
                });
                return;
        }
    }
}
