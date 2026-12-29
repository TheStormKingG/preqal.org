export interface SEOData {
  title: string;
  description: string;
  canonical: string;
  ogImage?: string;
  ogType?: 'website' | 'article';
  noindex?: boolean;
}

const BASE_URL = 'https://preqal.org';
const DEFAULT_OG_IMAGE = `${BASE_URL}/og/home.jpg`;

export const getSeoMeta = (pageKey: string): SEOData => {
  const seoMap: Record<string, SEOData> = {
    notFound: {
      title: 'Page not found | Preqal',
      description: 'That page is not here. Find Preqal\u2019s services, free templates, guides and contact details instead.',
      canonical: `${BASE_URL}/`,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'website',
      noindex: true
    },
    ace: {
      title: 'ACE Podcast | Plain Talk on Guyana\u2019s Big Questions | Preqal',
      description: 'Watch every ACE Podcast episode with Dr. Gravesande. Plain talk on oil money, food prices, disasters and small business in Guyana.',
      canonical: `${BASE_URL}/ace/`,
      ogImage: `${BASE_URL}/og/ace.png`,
      ogType: 'website'
    },
    home: {
      title: 'Preqal | ISO 9001 System Setup for SMEs in Guyana',
      description: 'Preqal sets up ISO 9001 systems for SMEs in Guyana: process improvement and strategic direction for top management. An accredited body certifies it.',
      canonical: `${BASE_URL}/`,
      ogImage: `${BASE_URL}/og/home.jpg`,
      ogType: 'website'
    },
    about: {
      title: 'About Preqal | Quality & Compliance Systems',
      description: 'Preqal builds quality, safety & ESG management systems for all sectors—from small shops to large corporations. Evidence-driven compliance for every scale.',
      canonical: `${BASE_URL}/about/`,
      ogImage: `${BASE_URL}/og/contact.jpg`,
      ogType: 'website'
    },
    services: {
      title: 'Services | Preqal Quality & Compliance Solutions',
      description: 'Quality, safety & ESG compliance services: Quality Risk Scans, IMS Design, Documentation Systems, Training, and Audit Support from Preqal.',
      canonical: `${BASE_URL}/services/`,
      ogImage: `${BASE_URL}/og/services.jpg`,
      ogType: 'website'
    },
    contact: {
      title: 'Contact Preqal | Get in Touch',
      description: 'Contact Preqal to discuss your quality, safety, and compliance needs. We help businesses move from chaos to compliance with evidence-driven management systems.',
      canonical: `${BASE_URL}/contact/`,
      ogImage: `${BASE_URL}/og/contact.jpg`,
      ogType: 'website'
    },
    caseStudies: {
      title: 'Case Studies | Preqal Success Stories',
      description: 'Explore real case studies from Preqal clients across poultry, logistics, food-handling, eco-hospitality, oil & gas services, and waste/environmental operations.',
      canonical: `${BASE_URL}/case-studies/`,
      ogImage: `${BASE_URL}/og/home.jpg`,
      ogType: 'website'
    },
    resources: {
      title: 'Resources | Preqal Quality Templates & Tools',
      description: 'Access Preqal\'s library of quality management templates, tools, and resources to support your compliance journey.',
      canonical: `${BASE_URL}/resources/`,
      ogImage: `${BASE_URL}/og/templates.jpg`,
      ogType: 'website'
    },
    book: {
      title: 'Book a Risk Scan | Preqal',
      description: 'Book a Quality Risk Scan with Preqal. Our rapid diagnostic service finds your top compliance risks in 5 days—so you know exactly where to focus first.',
      canonical: `${BASE_URL}/book/`,
      ogImage: `${BASE_URL}/og/risk-scan.jpg`,
      ogType: 'website'
    },
    businessGrowthAssessment: {
      title: 'Business Growth Investment Assessment | Preqal',
      description: 'Help Preqal understand your organisation to get the right level of support. Request a tailored quote via our Business Growth Investment Assessment.',
      canonical: `${BASE_URL}/business-growth-assessment/`,
      ogImage: `${BASE_URL}/og/assessment.jpg`,
      ogType: 'website'
    },
    // Legacy key — kept so any existing SEO component references don't break
    quoteClassifier: {
      title: 'Business Growth Investment Assessment | Preqal',
      description: 'Help Preqal understand your organisation so we can recommend the right level of support. Complete our Business Growth Investment Assessment to request a tailored quote.',
      canonical: `${BASE_URL}/business-growth-assessment/`,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'website'
    },
    preqalNotPrequel: {
      title: 'Preqal (Not Prequel) | Brand Clarification',
      description: 'Preqal is not "prequel" and is unrelated to movies, fiction, or film terminology. Preqal is an ISO system setup consultancy for small and medium businesses in Guyana.',
      canonical: `${BASE_URL}/preqal-not-prequel/`,
      ogImage: `${BASE_URL}/og/preqal-not-prequel.jpg`,
      ogType: 'article'
    },
    privacyPolicy: {
      title: 'Privacy Policy | Preqal',
      description: 'Read Preqal\'s GDPR-compliant Privacy Policy. We collect and protect your personal data under the Guyana Data Protection Act 2023 and international standards.',
      canonical: `${BASE_URL}/privacy-policy/`,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'article'
    },
    termsOfService: {
      title: 'Terms of Service | Preqal',
      description: 'Terms of Service for Preqal Inc. Read our terms governing use of preqal.org and our quality, safety, and ESG consulting services.',
      canonical: `${BASE_URL}/terms-of-service/`,
      ogImage: DEFAULT_OG_IMAGE,
      ogType: 'article'
    },
    seoHealth: {
      title: 'SEO Health Check | Preqal',
      description: 'SEO health check page for development purposes.',
      canonical: `${BASE_URL}/seo-health/`,
      noindex: true
    }
  };

  return seoMap[pageKey] || seoMap.home;
};
