import { Replica } from "./replica";

const a = new Replica<string>("A");
const b = new Replica<string>("B");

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
console.log("\n--- FINAL STATE ---");

console.log("A:", a.get("name"));
console.log("B:", b.get("name"));
