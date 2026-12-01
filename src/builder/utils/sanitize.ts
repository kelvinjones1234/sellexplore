/**
 * Recursively removes empty objects ({}) and empty arrays ([]) from a payload.
 * Preserves primitive values like 0, false, and empty strings ("").
 */
export function sanitizePayload(data: unknown): unknown {
  // 1. Base cases: return primitives, null, or undefined immediately
  if (data === null || data === undefined || typeof data !== "object") {
    return data;
  }

  // 2. Handle Arrays
  if (Array.isArray(data)) {
    const cleanedArray = data
      .map(sanitizePayload)
      .filter((item) => item !== undefined); // Strip out items that became undefined

    // If the array is empty after cleaning, return undefined to prune it
    return cleanedArray.length > 0 ? cleanedArray : undefined;
  }

  // 3. Handle Objects
  const cleanedObject: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    const cleanedValue = sanitizePayload(value);

    // Only attach the key if the value didn't resolve to undefined
    if (cleanedValue !== undefined) {
      cleanedObject[key] = cleanedValue;
    }
  }

  // 4. If the object has no keys left, return undefined to prune it
  return Object.keys(cleanedObject).length > 0 ? cleanedObject : undefined;
}
