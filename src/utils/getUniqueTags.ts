import type { CollectionEntry } from "astro:content";
import { postFilter } from "./postFilter";

export type Tag = {
  /** The tag as written and as it appears in the URL: "monkey-to-miracle". */
  tag: string;
  /** How many listed posts carry it. */
  count: number;
};

/**
 * The tags in use, each with its post count, sorted by name.
 *
 * Drafts and scheduled posts don't count (`postFilter()`), so a tag that only
 * a draft uses has no page until the draft is published.
 */
export function getUniqueTags(posts: CollectionEntry<"posts">[]): Tag[] {
  const counts = new Map<string, number>();
  for (const { data } of posts.filter(postFilter)) {
    for (const tag of data.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => a.tag.localeCompare(b.tag));
}
