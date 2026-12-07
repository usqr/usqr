// schema.org Person data for the home page (JSON-LD). Search engines and recruiter sourcing tools read it.
// Built from the same data as the CV, so it stays in sync. No email and no phone here: those are on the print CV only.
import { fullName, profile } from '../data/profile';
import { areas, skills } from '../data/skills';

interface CurrentRole {
  title: string;
  org: string;
}

/** The Person object. `site` = the site URL with the base, `image` = an absolute URL of the portrait. */
export function personJsonLd(site: string, image: string, current?: CurrentRole) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: fullName,
    givenName: profile.firstName,
    familyName: profile.lastName,
    ...(current && { jobTitle: current.title, worksFor: { '@type': 'Organization', name: current.org } }),
    description: profile.statement,
    url: site,
    image,
    address: { '@type': 'PostalAddress', addressLocality: profile.location.city, addressCountry: profile.location.countryCode },
    sameAs: profile.links.map((l) => l.href),
    knowsAbout: [...areas.map((a) => a.name), ...skills.map((s) => s.name)],
    knowsLanguage: profile.languages.map((l) => l.name),
  };
}

/** JSON for a <script type="application/ld+json">. "<" is escaped, so no string can close the script. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
