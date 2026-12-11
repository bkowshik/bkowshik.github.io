/** The landing page's lists: a new paper, competition or library is a new entry. */

import config from "@/config";

export type Link = { label: string; href: string };

export type Entry = {
  title: string;
  meta?: string;
  description: string;
  links?: Link[];
};

export type Section = {
  id: string;
  label: string;
  /** Plain text, or text and links in reading order. */
  intro?: string | (string | Link)[];
  entries: Entry[];
};

const universalBrain = "https://github.com/facebookresearch/universal-brain";
const orcid = config.socials.find(({ name }) => name === "orcid")?.url;
// The single-subject track; the cross-subject track adds "-cross-subject".
const rehab =
  "https://www.kaggle.com/competitions/low-cost-motor-imagery-decoding-for-rehab";
const mergedPrs = (repo: string) => ({
  label: "My merged pull requests",
  href: `https://github.com/${repo}/pulls?q=is%3Apr+author%3Abkowshik+is%3Amerged`,
});

export const sections: Section[] = [
  {
    id: "research",
    label: "Research",
    entries: [
      {
        title: "A decoder should understand you from a handful of tries.",
        description:
          "Most brain-computer interfaces begin with a long calibration session: imagine your left hand, now your right, again and again, until the decoder learns your signal. That's a lot to ask of someone who is tired, unwell or just curious. My research asks how far a decoder can get from only a handful of labelled trials.",
      },
    ],
  },
  {
    id: "papers",
    label: "Papers",
    ...(orcid && {
      intro: [
        "The full list is on my ",
        { label: "ORCID record", href: orcid },
        ".",
      ],
    }),
    entries: [
      {
        title:
          "Universal Brain Model: a unified architecture to scale with human brain activity",
        meta: "Preprint · 2026 · one of 32 authors",
        description:
          "EEG, MEG, intracranial EEG, fMRI and fNIRS each record the brain in their own way, and each has grown its own models and benchmarks. Universal Brain Model, led by Meta's Brain & AI team, is a single foundation model trained on more than 100,000 hours of recordings from all five.",
        links: [
          {
            label: "Paper",
            href: `${universalBrain}/blob/main/paper/universal_brain_model.pdf`,
          },
          { label: "Code", href: universalBrain },
          {
            label: "Demo",
            href: "https://aidemos.atmeta.com/universal-brain/",
          },
        ],
      },
    ],
  },
  // The landing page fills this one with the posts.
  { id: "writing", label: "Writing", entries: [] },
  {
    id: "competitions",
    label: "Competitions",
    entries: [
      {
        title: "Low Cost Motor Imagery Decoding for Rehab",
        meta: "Kaggle · ongoing",
        description:
          "Read the intention to move from an affordable EEG headset, so a robot can help someone recovering from a stroke practise the movement. I'm competing in both tracks.",
        links: [
          { label: "Single-subject track", href: `${rehab}/` },
          { label: "Cross-subject track", href: `${rehab}-cross-subject/` },
        ],
      },
    ],
  },
  {
    id: "open-source",
    label: "Open source",
    intro:
      "The field stands on a few shared libraries. When I find a crack in one, I mend it, so the next researcher doesn't lose a week to the same bug.",
    entries: [
      {
        title: "MOABB",
        description:
          "The Mother of all BCI Benchmarks: open EEG datasets, and a common way to score decoders on them.",
        links: [mergedPrs("NeuroTechX/moabb")],
      },
      {
        title: "braindecode",
        description:
          "Deep learning for decoding raw EEG and MEG signals: models, datasets and preprocessing.",
        links: [mergedPrs("braindecode/braindecode")],
      },
      {
        title: "NeuroAI",
        description:
          "Meta's Python suite for neuroscience research, across every way of recording the brain.",
        links: [mergedPrs("facebookresearch/neuroai")],
      },
    ],
  },
];
