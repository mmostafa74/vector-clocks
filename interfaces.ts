export type NodeID = string;
export type Clock = Record<NodeID, number>;
export type Signature = string;

export enum ComparisonResult {
    BEFORE = "before",
    AFTER = "after",
    EQUAL = "equal",
    CONCURRENT = "concurrent",
}
