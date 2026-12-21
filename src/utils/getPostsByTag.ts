import type { CollectionEntry } from "astro:content";
import { getSortedPosts } from "./getSortedPosts";

/** The listed posts that carry a tag, newest first. */
export function getPostsByTag(posts: CollectionEntry<"posts">[], tag: string) {
  return getSortedPosts(posts.filter(({ data }) => data.tags.includes(tag)));
}
