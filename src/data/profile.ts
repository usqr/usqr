// Site-level data (one instance). No phone. The email and the location are for the print and PDF CV:
// ATS tools fill the candidate record (contact, location filter) from the CV text.
export const profile = {
  firstName: 'Łukasz',
  lastName: 'Datkowski',
  hybrid: ['Frontend developer', 'UX designer', 'Design systems'],
  // The CV headline. ATS search weights job titles: use the words of the target job ads.
  cvHeadline: ['Senior Frontend Developer', 'UX Designer', 'Design Systems'],
  statement: 'I design interfaces with type and build them with code. I work where frontend, UX, and design systems meet.',
  location: 'Warsaw, Poland',
  email: 'datkowski.lukasz+cv@gmail.com',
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
