// An empty text is not a number, although Number("") is 0.
export function parseLength(text: string): number {
  return text.trim() === "" ? NaN : Number(text);
}
