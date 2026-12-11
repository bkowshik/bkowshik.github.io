import { defineAstroPaperConfig } from "./src/types/config";

export default defineAstroPaperConfig({
  site: {
    url: "https://bkowshik.in/",
    title: "Bhargav Kowshik",
    description:
      "Bhargav Kowshik works on brain-computer interfaces: EEG decoding research and open-source tools.",
    author: "Bhargav Kowshik",
    profile: "https://bkowshik.in/",
    ogImage: "default-og.jpg",
    lang: "en",
    timezone: "Asia/Kolkata",
    dir: "ltr",
  },
  posts: {
    perPage: 6,
    perIndex: 4,
    scheduledPostMargin: 15 * 60 * 1000,
  },
  features: {
    lightAndDarkMode: true,
    dynamicOgImage: true,
    showBackButton: true,
    editPost: { enabled: false },
    search: "pagefind",
  },
  socials: [
    { name: "github",   url: "https://github.com/bkowshik" },
    { name: "orcid",    url: "https://orcid.org/0009-0000-9164-2022", linkTitle: "Bhargav Kowshik on ORCID" },
    { name: "linkedin", url: "https://www.linkedin.com/in/bkowshik/" },
    { name: "x",        url: "https://x.com/bkowshik" },
    { name: "mail",     url: "mailto:bhargav.kowshik@gmail.com" },
    { name: "rss",      url: "/rss.xml", linkTitle: "RSS feed" },
  ],
  shareLinks: [
    { name: "x",        url: "https://x.com/intent/post?url=" },
    { name: "linkedin", url: "https://www.linkedin.com/sharing/share-offsite/?url=" },
    { name: "mail",     url: "mailto:?subject=See%20this%20post&body=" },
  ],
});
