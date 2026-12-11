/**
 * What positive mental health is made of, after Corey Keyes's model of flourishing:
 * three kinds of well-being and the fourteen facets of the Mental Health Continuum–Short Form
 * (Keyes et al., 2008; items and grouping as in Lamers et al., 2011, Table 1).
 * Names follow the literature; the one-line descriptions are paraphrases, not questionnaire items.
 */

export type Group = "emotional" | "psychological" | "social";

export const GROUPS: Record<Group, { name: string; plain: string; source: string }> = {
  emotional: {
    name: "Emotional well-being",
    plain: "Feeling good",
    source: "Keyes, 2002",
  },
  psychological: {
    name: "Psychological well-being",
    plain: "Functioning well in yourself",
    source: "Ryff, 1989",
  },
  social: {
    name: "Social well-being",
    plain: "Functioning well with others",
    source: "Keyes, 1998",
  },
};

export const FACETS: { group: Group; name: string; label: string; plain: string }[] = [
  { group: "emotional", name: "Happiness", label: "Happiness", plain: "Feeling happy." },
  { group: "emotional", name: "Interest in life", label: "Interest in life", plain: "Finding life engaging, and being curious about it." },
  { group: "emotional", name: "Life satisfaction", label: "Satisfaction", plain: "Being satisfied with your life." },
  { group: "social", name: "Social contribution", label: "Contribution", plain: "Feeling you have something of value to give to society." },
  { group: "social", name: "Social integration", label: "Belonging", plain: "Feeling part of a community." },
  { group: "social", name: "Social actualization", label: "Faith in progress", plain: "Believing society can become a better place." },
  { group: "social", name: "Social acceptance", label: "Trust in people", plain: "Seeing people as basically good." },
  { group: "social", name: "Social coherence", label: "Making sense", plain: "Feeling that the way society works makes sense to you." },
  { group: "psychological", name: "Self-acceptance", label: "Self-acceptance", plain: "Liking most parts of who you are." },
  { group: "psychological", name: "Environmental mastery", label: "Mastery", plain: "Handling the demands of daily life." },
  { group: "psychological", name: "Positive relations with others", label: "Warm relationships", plain: "Having warm, trusting relationships." },
  { group: "psychological", name: "Personal growth", label: "Growth", plain: "Feeling challenged to keep growing as a person." },
  { group: "psychological", name: "Autonomy", label: "Autonomy", plain: "Being confident to think and say what you believe." },
  { group: "psychological", name: "Purpose in life", label: "Purpose", plain: "Having a sense of direction and meaning." },
];
