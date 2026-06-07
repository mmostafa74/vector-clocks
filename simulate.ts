import { Replica } from "./replica";

const a = new Replica<string>("A", "secret-A", { B: "secret-B" });
const b = new Replica<string>("B", "secret-B", { A: "secret-A" });

// Step 1: A writes
a.put("name", "demo");

console.log("A after first write:", a.get("name"));
console.log("B initially:", b.get("name"));

// Step 2: replicate A -> B
a.replicate("name", b);

console.log("B after receiving A:", b.get("name"));

// Step 3: B goes offline and writes different value
b.put("name", "Demo");

console.log("B after local write:", b.get("name"));

// Step 4: A writes different value too
a.put("name", "value");

console.log("A after second write:", a.get("name"));

// Step 5: sync both directions
a.replicate("name", b);
b.replicate("name", a);

// Step 6: final states
console.log("--- FINAL STATE ---");

console.log("A:", a.get("name"));
console.log("B:", b.get("name"));

// --- Forgery demonstration ---
// B attempts to forge a value that claims to be signed by A
const aVersion = a.get("name");
if (aVersion) {
    const forgedValue = "evil";
    const forgedSignature = b.generateSignature("name", forgedValue, aVersion.clock);
    const forged = {
        value: forgedValue,
        clock: aVersion.clock.clone(),
        signer: "A",
        signature: forgedSignature,
    };

    console.log("B attempts to forge A's value — A should reject this:");
    (a as any).receiveReplication("name", forged);
}
