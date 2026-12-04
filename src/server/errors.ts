// Free of Next.js imports, so services stay usable from seeders and scripts.

export type FieldErrors = Record<string, string>;

/** An expected failure whose message is safe to show to the editor. */
export class ActionError extends Error {
  constructor(
    message: string,
    public fieldErrors?: FieldErrors,
  ) {
    super(message);
  }
}
