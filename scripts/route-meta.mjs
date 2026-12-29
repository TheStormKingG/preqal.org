/* The title, description, canonical and social image of every prerendered
   route. The build stamps these into each page's static HTML; at runtime
   seo/seo.ts (via Helmet) writes the same values — the unit test in
   tests/unit/seoCopy.test.ts holds the two to each other. */
import { blogRouteMeta } from './blog-posts.mjs';

const BASE_URL = 'https://preqal.org';
const DEFAULT_OG = `${BASE_URL}/og/home.jpg`;

export const routeMeta = {
  ...blogRouteMeta,
  '/': {
    title: 'Preqal | ISO 9001 System Setup for SMEs in Guyana',
    description: 'Preqal sets up ISO 9001 systems for SMEs in Guyana: process improvement and strategic direction for top management. An accredited body certifies it.',
    canonical: `${BASE_URL}/`,
    ogImage: `${BASE_URL}/og/home.jpg`,
    ogType: 'website',
  },
  '/services': {
    title: 'Services | ISO, HACCP & Export Certification Consulting | Preqal',
    description: 'Six services for Guyanese businesses: business plans, risk scans, ISO systems, certification care, export readiness and QHSE software built to fit.',
    canonical: `${BASE_URL}/services/`,
    ogImage: `${BASE_URL}/og/services.jpg`,
    ogType: 'website',
  },
  '/services/business-plan': {
    title: 'Business Plan Writers in Guyana | Preqal Business Plan',
    description: 'Bank-ready business plans for Guyanese entrepreneurs with compliance built in from day one. Fixed price, investor-ready, written in Guyana.',
    canonical: `${BASE_URL}/services/business-plan/`,
    ogImage: `${BASE_URL}/og/business-plan.jpg`,
    ogType: 'website',
  },
  '/services/risk-scan': {
    title: 'Quality & Compliance Risk Scan Guyana | Preqal Risk Scan',
    description: 'A 5-day quality, safety and compliance diagnostic for Guyanese businesses. Red Flag Report, ISO gap check and a plain-language action roadmap.',
    canonical: `${BASE_URL}/services/risk-scan/`,
    ogImage: `${BASE_URL}/og/risk-scan.jpg`,
    ogType: 'website',
  },
  '/services/systems-builder': {
    title: 'ISO 9001 Certification Consultants Guyana | Systems Builder',
    description: 'ISO 9001, ISO 14001 and ISO 45001 management systems built with your team in 9 months, including training, internal audits and a mock certification audit.',
    canonical: `${BASE_URL}/services/systems-builder/`,
    ogImage: `${BASE_URL}/og/systems-builder.jpg`,
    ogType: 'website',
  },
  '/services/certified-care': {
    title: 'ISO Certification Maintenance Guyana | Preqal Certified Care',
    description: 'Monthly support that keeps your ISO or HACCP certification valid. System upkeep, annual internal audits and surveillance-visit support in Guyana.',
    canonical: `${BASE_URL}/services/certified-care/`,
    ogImage: `${BASE_URL}/og/certified-care.jpg`,
    ogType: 'website',
  },
  '/services/export-ready': {
    title: 'HACCP & Export Certification for Guyana Agro-Processors',
    description: 'Preqal Export-Ready takes agro-processors from unregulated to export certified through HACCP, ISO 22000 and GFSI readiness. Made in Guyana, trusted abroad.',
    canonical: `${BASE_URL}/services/export-ready/`,
    ogImage: `${BASE_URL}/og/export-ready.jpg`,
    ogType: 'website',
  },
  '/services/qhse-control': {
    title: 'Custom QHSE Software in Guyana | Preqal QHSE Control',
    description:
      'Quality, health, safety and environmental software built around how your business works. Documents, risk, corrective actions and audits in one system.',
    canonical: `${BASE_URL}/services/qhse-control/`,
    ogImage: `${BASE_URL}/og/qhse-control.jpg`,
    ogType: 'website',
  },
  '/guides': {
    title: 'Guides | HACCP, ISO & Export Answers for Guyana | Preqal',
    description: 'Plain-language guides for Guyanese businesses. HACCP certification, ISO 9001 costs, and how to export food from Guyana, written by Preqal.',
    canonical: `${BASE_URL}/guides/`,
    ogImage: `${BASE_URL}/og/guides.jpg`,
    ogType: 'website',
  },
  '/guides/haccp-certification-guyana': {
    title: 'How to Get HACCP Certified in Guyana (2026 Guide) | Preqal',
    description: 'A plain-language guide to HACCP certification for Guyanese food businesses. What it is, who needs it, the seven steps, realistic timelines and costs.',
    canonical: `${BASE_URL}/guides/haccp-certification-guyana/`,
    ogImage: `${BASE_URL}/og/guide-haccp.jpg`,
    ogType: 'article',
  },
  '/guides/iso-9001-cost-guyana': {
    title: 'ISO 9001 Certification Cost in Guyana: GY$450,000 to GY$2.1M | Preqal',
    description: 'ISO 9001 in Guyana costs GY$450,000 to GY$2.1 million to build, by team size, paid monthly over nine months. The audit fee is separate.',
    canonical: `${BASE_URL}/guides/iso-9001-cost-guyana/`,
    ogImage: `${BASE_URL}/og/guide-iso-cost.jpg`,
    ogType: 'article',
  },
  '/guides/export-food-from-guyana': {
    title: 'How to Export Food From Guyana, Step by Step | Preqal',
    description: 'The road from a Guyanese kitchen to foreign shelves. Registrations, food safety certification, what CARICOM buyers ask for, and realistic timelines.',
    canonical: `${BASE_URL}/guides/export-food-from-guyana/`,
    ogImage: `${BASE_URL}/og/guide-export-food.jpg`,
    ogType: 'article',
  },
  '/guides/guyana-development-bank-loan': {
    title: 'Guyana Development Bank Loan: How to Apply Online | Preqal',
    description: 'Apply online at gdb.gov.gy. Open an account with your ID, then pick the Quick Loan (up to G$300,000) or SME Loan (up to G$3 million). The steps, in order.',
    canonical: `${BASE_URL}/guides/guyana-development-bank-loan/`,
    ogImage: `${BASE_URL}/og/guide-gdb-loan.jpg`,
    ogType: 'article',
  },
  '/resources': {
    title: 'Free Templates | Preqal Quality Management Downloads',
    description: 'Download six professional quality management templates free — QHSE policy, document control procedure, and IMS registers. No forms, instant download.',
    canonical: `${BASE_URL}/resources/`,
    ogImage: `${BASE_URL}/og/templates.jpg`,
    ogType: 'website',
  },
  '/ace': {
    title: 'ACE Podcast | Plain Talk on Guyana\u2019s Big Questions | Preqal',
    description: 'Watch every ACE Podcast episode with Dr. Gravesande. Plain talk on oil money, food prices, disasters and small business in Guyana.',
    canonical: `${BASE_URL}/ace/`,
    ogImage: `${BASE_URL}/og/ace.png`,
    ogType: 'website',
  },
  '/contact': {
    title: 'Contact Preqal | Get in Touch',
    description: 'Contact Preqal to discuss your quality, safety, and compliance needs. We help businesses move from chaos to compliance with evidence-driven management systems.',
    canonical: `${BASE_URL}/contact/`,
    ogImage: `${BASE_URL}/og/contact.jpg`,
    ogType: 'website',
  },
  '/business-growth-assessment': {
    title: 'Business Growth Investment Assessment | Preqal',
    description: 'Help Preqal understand your organisation to get the right level of support. Request a tailored quote via our Business Growth Investment Assessment.',
    canonical: `${BASE_URL}/business-growth-assessment/`,
    ogImage: `${BASE_URL}/og/assessment.jpg`,
    ogType: 'website',
  },
  '/preqal-not-prequel': {
    title: 'Preqal (Not Prequel) | Brand Clarification',
    description: 'Preqal is not "prequel" and is unrelated to movies, fiction, or film terminology. Preqal is an ISO system setup consultancy for small and medium businesses in Guyana.',
    canonical: `${BASE_URL}/preqal-not-prequel/`,
    ogImage: `${BASE_URL}/og/preqal-not-prequel.jpg`,
    ogType: 'article',
  },
  '/privacy-policy': {
    title: 'Privacy Policy | Preqal',
    description: "Read Preqal's GDPR-compliant Privacy Policy. We collect and protect your personal data under the Guyana Data Protection Act 2023 and international standards.",
    canonical: `${BASE_URL}/privacy-policy/`,
    ogImage: DEFAULT_OG,
    ogType: 'article',
  },
  '/terms-of-service': {
    title: 'Terms of Service | Preqal',
    description: 'Terms of Service for Preqal Inc. Read our terms governing use of preqal.org and our quality, safety, and ESG consulting services.',
    canonical: `${BASE_URL}/terms-of-service/`,
    ogImage: DEFAULT_OG,
    ogType: 'article',
  },
};
