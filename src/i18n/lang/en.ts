import type { UIStrings } from "../types";

export default {
  nav: {
    home: "Home",
    posts: "Posts",
    tags: "Tags",
    about: "About",
    search: "Search",
  },
  post: {
    publishedAt: "Published at",
    updatedAt: "Updated",
    sharePostIntro: "Share this post:",
    sharePostOn: "Share this post on {{platform}}",
    sharePostViaEmail: "Share this post via email",
    backToTop: "Back to top",
    goBack: "Go back",
    editPage: "Edit page",
    previousPost: "Previous post",
    nextPost: "Next post",
  },
  pagination: {
    prev: "Prev",
    next: "Next",
    page: "Page",
  },
  home: {
    socialLinks: "Social Links",
    allPosts: "All posts",
  },
  footer: {
    copyright: "Copyright",
    allRightsReserved: "All rights reserved.",
  },
  pages: {
    postsTitle: "Posts",
    postsDesc:
      "Notes from the work: what I tried, what broke, and what it taught me.",
    postsEmpty: "Nothing here yet. The first post is on its way.",

    tagsTitle: "Tags",
    tagsDesc: "Posts grouped by what they are about.",
    tagDesc: "Every post tagged {{tag}}, newest first.",
    postCountOne: "{{count}} post",
    postCountMany: "{{count}} posts",

    searchTitle: "Search",
    searchDesc: "Find a post by any word in it.",
  },
  a11y: {
    skipToContent: "Skip to content",
    openMenu: "Open menu",
    closeMenu: "Close menu",
    toggleTheme: "Toggle theme",
    searchPlaceholder: "Search posts...",
    noResults: "No results found",
    goToPreviousPage: "Go to previous page",
    goToNextPage: "Go to next page",
  },
  notFound: {
    title: "Page not found",
    label: "404: page not found",
    message: "This page got lost in the noise.",
    description:
      "The link may be old, or the page may have moved. Everything else is still one thought away.",
    goHome: "Back to the start",
  },
} satisfies UIStrings;
