// The versions of the print and PDF CV. Plain JS: the build scripts (node) and the pages (Astro) both read it.
// Same roles and skills in each version. Only the headline and the order of the areas change: ATS search
// weights the job title, and a recruiter reads the first line first.
// The first version is the default: /cv/, the print shortcut, and the PDF that the site links first.

/** @typedef {{ id: string, label: string, path: string, pdf: string, title: string, headline: string[], areas: string[] }} CvVariant */

/** @type {CvVariant[]} */
export const CV_VARIANTS = [
  {
    id: 'frontend',
    label: 'Frontend first',
    path: 'cv/',
    pdf: 'Datkowski_Lukasz_CV.pdf',
    // The PDF title. ATS tools and PDF viewers show it.
    title: 'Łukasz Datkowski — CV — Senior Frontend Developer, UX Designer',
    headline: ['Senior Frontend Developer', 'UX Designer', 'Design Systems'],
    areas: ['frontend', 'ux', 'ds'],
  },
  {
    id: 'ux',
    label: 'UX first',
    path: 'cv/ux/',
    pdf: 'Datkowski_Lukasz_CV_UX.pdf',
    title: 'Łukasz Datkowski — CV — UX Designer, Senior Frontend Developer',
    headline: ['UX Designer', 'Senior Frontend Developer', 'Design Systems'],
    areas: ['ux', 'frontend', 'ds'],
  },
];
