import * as v from "valibot";

/**
 * A photo in a form: an existing file (`id` is its file row) or a new local
 * one (no `id`, `uri` is the compressed copy). Use in schemas as
 * `v.pipe(v.array(PhotoSchema), v.maxLength(max))`.
 */
export const PhotoSchema = v.object({
  id: v.optional(v.string()),
  uri: v.string(),
});

export type Photo = v.InferOutput<typeof PhotoSchema>;
