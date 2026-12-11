import config from "@/config";

const { site, socials } = config;

/**
 * The site's author as a schema.org Person. `sameAs` lists every public
 * profile in the socials config (ORCID, GitHub, LinkedIn, X), so search
 * engines and scholarly indexers can tie them to one person. Mail and RSS
 * links are not profiles, so they are left out.
 */
export const authorSchema = {
  "@type": "Person",
  name: site.author,
  ...(site.profile && { url: site.profile }),
  sameAs: socials
    .map(({ url }) => url)
    .filter(url => url.startsWith("https://")),
};
