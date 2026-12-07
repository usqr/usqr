// Site-level data (one instance). No phone. The email and the location are for the print and PDF CV:
// ATS tools fill the candidate record (contact, location filter) from the CV text.
export const profile = {
  firstName: 'Łukasz',
  lastName: 'Datkowski',
  hybrid: ['Frontend developer', 'UX designer', 'Design systems'],
  statement: 'I design interfaces with type and build them with code. I work where frontend, UX, and design systems meet.',
  location: { city: 'Warsaw', country: 'Poland', countryCode: 'PL' },
  email: 'datkowski.lukasz+cv@gmail.com',
  // Consent to process personal data in recruitment (klauzula RODO). Polish employers often expect it.
  // The print and PDF CV show it at the end, in small type.
  consent: {
    lang: 'pl',
    text: 'Wyrażam zgodę na przetwarzanie moich danych osobowych dla potrzeb niezbędnych do realizacji procesu rekrutacji zgodnie z Rozporządzeniem Parlamentu Europejskiego i Rady (UE) 2016/679 z dnia 27 kwietnia 2016 r. w sprawie ochrony osób fizycznych w związku z przetwarzaniem danych osobowych i w sprawie swobodnego przepływu takich danych oraz uchylenia dyrektywy 95/46/WE (RODO).',
  },
  links: [
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/lukasz-datkowski/' },
    { label: 'GitHub', href: 'https://github.com/usqr' },
  ],
  languages: [
    { name: 'Polish', level: 'Native' },
    { name: 'English', level: 'C2' },
  ],
} as const;

export const fullName = `${profile.firstName} ${profile.lastName}`;
