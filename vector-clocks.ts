import { NodeID, Clock, ComparisonResult } from "./interfaces";

export class VectorClock {
    private clock: Clock;

    constructor(initialClock?: Clock) {
        this.clock = initialClock ?? {};
    }

    tick(nodeId: NodeID): void {
        this.clock[nodeId] = (this.clock[nodeId] ?? 0) + 1;
    }

    merge(other: VectorClock): void {
        for (const nodeId in other.clock) {
            this.clock[nodeId] = Math.max(this.clock[nodeId] ?? 0, other.clock[nodeId]);
        }
    }

    compare(other: VectorClock): ComparisonResult {
        let hasLess = false;
        let hasGreater = false;
        const allNodeIds = new Set([...Object.keys(this.clock), ...Object.keys(other.clock)]);

        for (const nodeId of allNodeIds) {
            const thisValue = this.clock[nodeId] ?? 0;
            const otherValue = other.clock[nodeId] ?? 0;

            if (thisValue < otherValue) {
                hasLess = true;
            } else if (thisValue > otherValue) {
                hasGreater = true;
            }
        }

        if (hasLess && !hasGreater) {
            return ComparisonResult.BEFORE;
        } else if (!hasLess && hasGreater) {
            return ComparisonResult.AFTER;
        } else if (!hasLess && !hasGreater) {
            return ComparisonResult.EQUAL;
        } else {
            return ComparisonResult.CONCURRENT;
        }
    }

    toJSON(): Clock {
        return { ...this.clock };
    }

    clone(): VectorClock {
        return new VectorClock(this.toJSON());
    }
}
