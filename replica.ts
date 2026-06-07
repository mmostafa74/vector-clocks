import { createHmac, timingSafeEqual } from "crypto";

import { NodeID, Signature } from "./interfaces";
import { VectorClock } from "./vector-clocks";
import { serializeClock } from "./utils";

export interface VersionedValue<T> {
    value: T;
    clock: VectorClock;
    conflict?: boolean;
    signer: NodeID;
    signature: Signature;
}

export class Replica<T> {
    private readonly nodeId: string;
    private readonly secretKey: string;
    private readonly trustedSecrets: Record<NodeID, string>;
    private store = new Map<string, VersionedValue<T>>();

    constructor(nodeId: string, secretKey: string, trustedSecrets: Record<NodeID, string> = {}) {
        this.nodeId = nodeId;
        this.secretKey = secretKey;
        this.trustedSecrets = { ...trustedSecrets };
    }

    private createPayload(key: string, signer: NodeID, value: T, clock: VectorClock) {
        return JSON.stringify({
            signer,
            key,
            value,
            clock: serializeClock(clock.toJSON()),
        });
    }

    generateSignature(key: string, value: T, clock: VectorClock): string {
        const payload = this.createPayload(key, this.nodeId, value, clock);
        return createHmac("sha256", this.secretKey).update(payload).digest("base64");
    }

    verifySignature(
        signature: string,
        key: string,
        signer: NodeID,
        value: T,
        clock: VectorClock,
    ): boolean {
        // find secret for signer
        const secret = this.trustedSecrets[signer];
        if (!secret) return false; // unknown signer => reject

        const payload = JSON.stringify({
            signer,
            key,
            value,
            clock: serializeClock(clock.toJSON()),
        });
        const expected = createHmac("sha256", secret).update(payload).digest("base64");

        const a = Buffer.from(expected, "base64");
        const b = Buffer.from(signature, "base64");
        // lengths must match before timingSafeEqual
        if (a.length !== b.length) return false;
        return timingSafeEqual(a, b);
    }

    // Local write
    put(key: string, value: T): void {
        const existing = this.store.get(key);

        const clock = existing ? existing.clock.clone() : new VectorClock();

        clock.tick(this.nodeId);

        const signature = this.generateSignature(key, value, clock);

        this.store.set(key, {
            value,
            clock,
            conflict: false,
            signer: this.nodeId,
            signature,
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
        if (
            !this.verifySignature(
                incoming.signature,
                key,
                incoming.signer,
                incoming.value,
                incoming.clock,
            )
        ) {
            console.warn("Rejected replication: invalid signature");
            return;
        }

        const local = this.store.get(key);

        // If no local value, accept remote
        if (!local) {
            this.store.set(key, {
                value: incoming.value,
                clock: incoming.clock.clone(),
                conflict: false,
                signer: incoming.signer,
                signature: incoming.signature,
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
                    signer: incoming.signer,
                    signature: incoming.signature,
                });
                return;

            case "after":
                // local is newer → ignore remote
                return;

            case "equal":
                // same version → do nothing
                return;

            case "concurrent":
                // merge the clock history and keep the local value
                const mergedClock = local.clock.clone();
                mergedClock.merge(incoming.clock);
                const mergedSignature = this.generateSignature(key, local.value, mergedClock);

                this.store.set(key, {
                    value: local.value, // keep local value
                    clock: mergedClock,
                    conflict: true,
                    signer: this.nodeId,
                    signature: mergedSignature,
                });
                return;
        }
    }
}
