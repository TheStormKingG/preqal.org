import React from 'react';
import type { WhatsAppServiceKey } from '../components/WhatsAppContact';

/* The guides, as data. They live here rather than inside GuideArticle because
   the service pages link back to them: routes are lazy-loaded, so importing
   them from the article page would pull that whole component into every
   service chunk. The h1 carries JSX, hence .tsx. */

export interface GuideSection {
  h2: string;
  paras: string[];
}

export interface Guide {
  slug: string;
  title: string;
  description: string;
  h1: React.ReactNode;
  intro: string;
  /* A short box under the intro for readers who came for one practical
     answer, such as where to apply. Optional: most guides have none. */
  applyBox?: { heading: string; text: string; linkLabel: string; url: string };
  sections: GuideSection[];
  faqs: { q: string; a: string }[];
  serviceSlug: string;
  serviceName: string;
  waKey: WhatsAppServiceKey;
  published: string;
  /* The day its words last changed, as the site's history has it. Change it
     when the words change, and only then: readers see it. Absent on a guide
     that still says what it said on the day it was written. */
  updated?: string;
  /* The picture on the guides index, same contract as a blog post's: a
     basename with no width or extension, carrying a hash of the image so a
     replacement is always a new URL. Required, so a guide cannot ship with a
     hole where its picture goes. See content/blog/knowledge-base/imagery.md. */
  thumbnail: { src: string; alt: string };
}

export const GUIDES: Guide[] = [
  {
    slug: 'haccp-certification-guyana',
    thumbnail: {
      src: 'guide-photos/haccp-certification-guyana/sorting.1a7a2f16',
      alt: 'Women at a long table sorting through produce by hand, picking out what should not go on.',
    },
    title: 'How to Get HACCP Certified in Guyana (2026 Guide) | Preqal',
    description:
      'A plain-language guide to HACCP certification for Guyanese food businesses. What it is, who needs it, the seven steps, realistic timelines and costs.',
    h1: <>How to get HACCP certified in <em style={{ color: '#b45309' }}>Guyana</em></>,
    intro:
      'HACCP is the certificate that opens doors for Guyanese food businesses. Buyers ask for it, regulators expect it, and export markets require it. This guide explains what it is and how to get it, in plain language.',
    published: '2026-07-07',
    serviceSlug: 'export-ready',
    serviceName: 'Export-Ready™',
    waKey: 'export-ready',
    sections: [
      {
        h2: 'What HACCP actually is',
        paras: [
          'HACCP stands for Hazard Analysis and Critical Control Points. Behind the long name sits a simple idea. You look at every step where your food is made, you find the points where something could make it unsafe, and you put a control at each of those points with a record to prove the control worked.',
          'It is not a piece of paper you buy. It is a way of running your kitchen, plant or processing room that an independent auditor then certifies. That distinction matters, because auditors can tell quickly whether a system lives in the business or only in a binder.',
        ],
      },
      {
        h2: 'Who needs it in Guyana',
        paras: [
          'If you process, package or handle food commercially in Guyana, HACCP is either already expected of you or soon will be. The Guyana Food Safety Authority oversees food safety locally, and buyers in CARICOM and further abroad ask for HACCP as their minimum before they will stock your product.',
          'Exporters feel it first. The United States, Canada, the United Kingdom and the European Union all build HACCP requirements into their food import rules. A Guyanese agro-processor without HACCP is effectively locked out of those shelves regardless of how good the product tastes.',
        ],
      },
      {
        h2: 'The seven steps, in order',
        paras: [
          'First, get your prerequisite programmes right. These are the basics that make everything else possible, such as clean premises, pest control, safe water, staff hygiene and proper storage. Auditors check these before they look at anything clever.',
          'Second, map your process from raw material to finished product. Third, analyse each step for biological, chemical and physical hazards. Fourth, decide which steps are critical control points, the places where a failure would actually make food unsafe. Fifth, set measurable limits at each of those points, such as cooking temperatures or pH levels.',
          'Sixth, build monitoring and record keeping so you can prove each control worked on each production day. Seventh, verify the whole system with an internal audit and then invite a certification body to audit you for the certificate.',
        ],
      },
      {
        h2: 'How long it takes and what it costs',
        paras: [
          'A small processor with committed management can be certification ready in four to eight months. The spread depends on how far your prerequisite programmes are from where they need to be, and how quickly your team absorbs the new records and habits.',
          'Costs come in two parts. The consultant who builds the system with you, and the certification body that audits it. Beware of anyone selling a cheap certificate without an on-site audit, because buyers and regulators check the issuing body, and a certificate from a mill is worse than none.',
        ],
      },
      {
        h2: 'The mistakes that sink first attempts',
        paras: [
          'The most common failure we see in Guyana is paperwork written for the auditor instead of the team. If your staff cannot explain the records they sign, the audit fails no matter how thick the manual is. The second is skipping prerequisite programmes and jumping straight to HACCP charts. The third is treating certification as the finish line and letting the system decay the week after the certificate arrives.',
          'Preqal builds HACCP through our Export-Ready programme, where HACCP is gate one of three on the road to full export certification. Your team gets trained, your documents get written in plain language, and you sit a mock audit before the real one.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Is HACCP mandatory to export food from Guyana?',
        a: 'In practice yes. The major import markets including the United States, Canada, the United Kingdom and the European Union require it, and most CARICOM buyers ask for it as their minimum standard.',
      },
      {
        q: 'How long does HACCP certification take in Guyana?',
        a: 'A focused small processor typically reaches certification readiness in four to eight months, depending on the state of their premises and prerequisite programmes when they start.',
      },
      {
        q: 'What is the difference between HACCP and ISO 22000?',
        a: 'HACCP is the core method for controlling food safety hazards. ISO 22000 wraps that method inside a full management system with leadership, planning and improvement requirements. Most export journeys do HACCP first and ISO 22000 second.',
      },
      {
        q: 'Can I do HACCP without a consultant?',
        a: 'Yes, and some businesses do. A consultant mainly buys you speed and a much lower risk of failing the audit, because they know what auditors check and where first attempts usually go wrong.',
      },
    ],
  },
  {
    slug: 'iso-9001-cost-guyana',
    thumbnail: {
      src: 'guide-photos/iso-9001-cost-guyana/shopfront.800aaf08',
      alt: 'A shop owner behind her counter, with the shelves of her business stocked behind her.',
    },
    title: 'ISO 9001 Certification Cost in Guyana: GY$450,000 to GY$2.1M | Preqal',
    description:
      'ISO 9001 in Guyana costs GY$450,000 to GY$2.1 million to build, by team size, paid monthly over nine months. The audit fee is separate.',
    h1: <>What ISO 9001 certification really costs in <em style={{ color: '#b45309' }}>Guyana</em></>,
    intro:
      'Everyone asks the price first and the answer is usually vague. So here are the numbers. Building an ISO 9001 system with Preqal costs between GY$450,000 and about GY$2.1 million, depending on the size of your team, and the certification body charges its own audit fee on top.',
    published: '2026-07-07',
    updated: '2026-12-04',
    serviceSlug: 'systems-builder',
    serviceName: 'Systems Builder™',
    waKey: 'systems-builder',
    sections: [
      {
        /* The guide ranked for twenty phrasings of "how much does ISO 9001
           cost" and did not contain a single price. In Guyana it sat at
           position 3.8 for three months and earned no clicks at all (Search
           Console, 2026-11-12, content/seo/). These are the live programme
           rates from STEP_RATES in pages/BusinessGrowthAssessment.tsx, which
           the assessment already shows to anyone who picks a team size. If
           those rates change, this section changes with them. */
        h2: 'The short answer, in figures',
        paras: [
          'Building an ISO 9001 system with Preqal costs between GY$450,000 and about GY$2.1 million in total. The figure is set by the size of your team. It is paid monthly across the nine-month programme, not up front.',
          'A solo founder or a team of up to five pays GY$50,000 a month, which comes to GY$450,000. Six to fifteen staff pay GY$90,000 a month, or GY$810,000. Sixteen to forty pay GY$120,000 a month, or GY$1,080,000. Forty-one to a hundred pay GY$180,000 a month, or GY$1,620,000. Above a hundred staff the fee is GY$233,333 a month, about GY$2.1 million in all.',
          'Two things sit beside those figures. The Risk Scan that starts the work is priced by team size too, from GY$30,000 for one person to GY$185,220 for more than a hundred staff, and its fee comes off the first invoice of the build. It is also sold on its own to a business that wants the diagnosis before it commits. And the certification body charges its own fee for the audit, paid to the auditor you choose. That one is not ours to quote.',
          'For readers outside Guyana, GY$100,000 is roughly US$480. So the programme runs from about US$2,160 for a solo founder to about US$10,080 for a company of more than a hundred.',
        ],
      },
      {
        h2: 'Separate the three costs first',
        paras: [
          'Most confusion about ISO pricing comes from mixing three different bills into one number. The first is the consultant who designs and builds the management system with your team. The second is the certification body, the independent auditor who checks the system and issues the certificate. The third is your own staff time, which is real money even though no invoice arrives for it.',
          'Any quote that does not tell you which of these it covers is hiding something. A consultant cannot sell you the certificate, and a certification body cannot build your system. You will always deal with both.',
        ],
      },
      {
        h2: 'What actually drives the price',
        paras: [
          'Size matters most. A five-person workshop needs far fewer documented processes, less training and a shorter audit than a hundred-person plant, so every honest provider prices by headcount and complexity. The number of standards matters too. Adding ISO 14001 for environment or ISO 45001 for safety to your ISO 9001 project raises the work, though an integrated system costs far less than three separate ones.',
          'The state of your business today is the third driver. A company that already keeps good records climbs faster than one starting from scratch. This is why Preqal begins every engagement with a Risk Scan, because pricing a nine-month build without diagnosing the starting point is guesswork.',
        ],
      },
      {
        h2: 'How Preqal prices it',
        paras: [
          'Preqal prices the full nine-month Systems Builder programme by the size of your team, paid monthly, with the tier confirmed before you commit. A solo founder pays a fraction of what a large organisation pays, and the price includes the system design, plain-language documents, staff training, internal audit, management review and a full mock certification audit.',
          'The certification body fee sits outside that and is paid to the auditor you choose. We help you pick a reputable body and prepare you for that final audit with a full practice run first.',
        ],
      },
      {
        h2: 'Cheap paper versus a working system',
        paras: [
          'You will find offers online for ISO certificates at prices that look too good to be true. They are. Certificate mills sell paper without building anything, and serious buyers check the issuing body in seconds. A tender committee that discovers a mill certificate does not just reject the bid, it remembers the company that submitted it.',
          'The return on a genuine system shows up in won tenders, fewer repeated mistakes, smoother audits from your own customers, and a business that runs on process instead of memory. That is what the money buys.',
        ],
      },
    ],
    faqs: [
      {
        q: 'How much does ISO 9001 cost for a small business in Guyana?',
        a: 'A business of one to five people pays GY$50,000 a month for nine months, GY$450,000 in total. Six to fifteen staff pay GY$90,000 a month, GY$810,000 in total. The certification body charges its own audit fee separately. Message us on WhatsApp at +592 633 5874 and we will confirm your tier within a day.',
      },
      {
        q: 'Does that price include the certificate itself?',
        a: 'No. A consultant builds the system and prepares you for the audit. The certificate comes from an independent certification body, which charges its own fee for the audit. Any quote that folds the two into one number is hiding which one it covers.',
      },
      {
        q: 'How long does ISO 9001 certification take?',
        a: 'With Preqal the build takes nine months from Risk Scan to certification readiness. The certification body audit is scheduled after that and usually follows within weeks.',
      },
      {
        q: 'Are there ongoing costs after certification?',
        a: 'Yes. Certification bodies run surveillance audits yearly, and your system needs upkeep as staff and standards change. Our Certified Care retainer covers that upkeep, the annual internal audit and support during every surveillance visit.',
      },
      {
        q: 'Can I get certified without a consultant?',
        a: 'It is possible if someone in your team knows the standard well and has time to build the system. Most businesses find the consultant pays for itself in avoided rework and a passed first audit.',
      },
    ],
  },
  {
    slug: 'export-food-from-guyana',
    thumbnail: {
      src: 'guide-photos/export-food-from-guyana/containers.b1bab6b6',
      alt: 'Shipping containers stacked in rows across a working port, seen from above.',
    },
    title: 'How to Export Food From Guyana, Step by Step | Preqal',
    description:
      'The road from a Guyanese kitchen to foreign shelves. Registrations, food safety certification, what CARICOM buyers ask for, and realistic timelines.',
    h1: <>How to export food from Guyana, <em style={{ color: '#b45309' }}>step by step</em></>,
    intro:
      'Guyanese food sells wherever it lands. The diaspora wants it, CARICOM wants it, and the world is discovering it. What stands between a great product and a foreign shelf is paperwork and certification, and both are beatable. Here is the road.',
    published: '2026-07-07',
    updated: '2026-07-31',
    serviceSlug: 'export-ready',
    serviceName: 'Export-Ready™',
    waKey: 'export-ready',
    sections: [
      {
        h2: 'Get your house papers first',
        paras: [
          'Before any border matters, your business needs to stand properly at home. That means business registration, tax registration, and the food safety basics for your premises under the Guyana Food Safety Authority. The Guyana Marketing Corporation publishes requirements for agro-processor certification and supports new exporters, and the Guyana National Bureau of Standards runs the Made in Guyana mark that tells buyers where your product comes from.',
          'None of this is difficult, but buyers and border agencies check it, and missing basics stall deals that took months to win.',
        ],
      },
      {
        h2: 'Climb the certification ladder',
        paras: [
          'Food safety certification works like a ladder, and each rung opens a bigger market. Good manufacturing practices and prerequisite programmes are the ground floor. HACCP sits above them and is the minimum for most cross-border trade. ISO 22000 wraps HACCP inside a full management system. At the top sit the GFSI-recognised schemes such as FSSC 22000, BRCGS and SQF, which the largest international buyers treat as their entry ticket.',
          'You do not need the top rung to start exporting. Many CARICOM deals close with HACCP alone. But every rung you climb widens who will buy from you and strengthens your price.',
        ],
      },
      {
        h2: 'What buyers actually ask for',
        paras: [
          'A serious buyer will ask for your certification, a sample of your labels with correct ingredient and allergen declarations, shelf-life evidence, and traceability, meaning you can show which batch of raw material went into which carton. Exporters who can answer those four questions quickly get taken seriously. Exporters who cannot get polite silence.',
          'The certificate matters most because it stands in for everything the buyer cannot see. They will never visit your plant. Your HACCP or FSSC certificate is your plant, as far as they are concerned.',
        ],
      },
      {
        h2: 'Timelines, costs and the cluster advantage',
        paras: [
          'From informal kitchen to HACCP-certified exporter typically takes six to twelve months of real work. The cost splits between upgrading premises where needed, the consultant who builds your system, and the certification audit itself.',
          'There is also strength in numbers. Preqal built Export-Ready as a fixed-scope programme that repeats across a whole cluster of producers, which lowers the cost per business and matches the national push to get Guyanese agro-processed food meeting global standards. One certified processor becomes a path that neighbours can follow.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Do I need HACCP to export food to Trinidad or Barbados?',
        a: 'Most commercial buyers in CARICOM ask for HACCP as their minimum, and import authorities expect food from certified facilities. Treat it as required.',
      },
      {
        q: 'What is GFSI and do I need it?',
        a: 'GFSI is a global benchmark that recognises top food safety schemes such as FSSC 22000, BRCGS and SQF. You need one of those certificates when you target large international retailers. For regional trade HACCP usually opens the door.',
      },
      {
        q: 'I cook from home. Where do I start?',
        a: 'Start with business registration and the food safety basics for your space, then a gap assessment so you know exactly what stands between you and certification. Preqal\'s Risk Scan does that in five days, fully online.',
      },
      {
        q: 'How does the Made in Guyana mark fit in?',
        a: 'The GNBS Made in Guyana certification tells buyers your product is genuinely local, which helps marketing. Food safety certification like HACCP is what lets the product legally and commercially cross borders. Strong exporters carry both.',
      },
    ],
  },
  {
    /* Written from Search Console on 2026-11-28: the Business Plan page is the
       best-placed service page in search and Guyana finds the site almost
       only by its name. Every fact about the Bank below comes from the
       Government of Guyana portal (portal.gov.gy, Guyana Development Bank
       agency and Quick Loan pages) or the Department of Public Information
       release of 5 October 2026, both read on 2026-11-28. The Bank's terms
       can change, so re-read those two sources before editing a figure. */
    slug: 'guyana-development-bank-loan',
    /* Borrowed from the Business Plan service page until this guide has a
       photograph of its own, fetched through scripts/fetch-blog-photo.mjs. */
    thumbnail: {
      src: 'service-photos/business-plan/planning.9c7729f4',
      alt: 'Three colleagues around a boardroom table with laptops open, working through a plan.',
    },
    /* Retitled 2026-12-22 from Search Console: most people who saw this
       guide in Google were looking for where to apply online (the portal,
       the website, the online application), so the title and the box below
       the intro answer that first. */
    title: 'Guyana Development Bank Loan: How to Apply Online | Preqal',
    description:
      'Apply online at gdb.gov.gy. Open an account with your ID, then pick the Quick Loan (up to G$300,000) or SME Loan (up to G$3 million). The steps, in order.',
    h1: <>How to get a loan from the <em style={{ color: '#b45309' }}>Guyana Development Bank</em></>,
    intro:
      'The Guyana Development Bank opened its online portal on 5 October 2026. It lends up to G$3 million at zero interest, and the Government says it asks for no collateral. So the Bank decides on what you tell it about your business. This guide sets out what it asks for and how to get ready.',
    applyBox: {
      heading: 'Where to apply',
      text: 'You apply on the Bank\'s own website, gdb.gov.gy. Open an account there with your ID, then choose a loan. The Bank\'s sign-in page says applying is free. Preqal is not part of the Bank. This guide explains the steps, and we can help you write the plan the SME Loan asks for.',
      linkLabel: 'Go to the Bank\'s website',
      url: 'https://gdb.gov.gy/',
    },
    published: '2026-11-28',
    updated: '2026-12-22',
    serviceSlug: 'business-plan',
    serviceName: 'Business Plan',
    waKey: 'business-plan',
    sections: [
      {
        h2: 'The two loans, side by side',
        paras: [
          'The Bank offers two loans. The Quick Loan goes up to G$300,000 and is meant for small traders such as market vendors, salons, food sellers and mechanics. The SME Loan goes up to G$3 million and is meant for small and medium businesses in fields such as agriculture, agro-processing, manufacturing and tourism. Those limits come from the Government of Guyana portal.',
          'Both are zero interest, so you repay only what you borrowed. It is still a loan. Your letter of offer sets the term and the instalment, and you are expected to keep to both.',
        ],
      },
      {
        h2: 'What the Quick Loan asks for',
        paras: [
          'The Quick Loan form is short. It can be finished on a phone. You need one valid ID to open your account, which can be an E-ID, a National ID card, a driver\'s licence or a passport. You also need a phone number and a short description of your business and what the loan is for.',
          'Bank details come later. They must be given before the money is paid out, so have a bank account ready. The Bank\'s sign-in page says applying is free.',
        ],
      },
      {
        h2: 'What the SME Loan asks for',
        paras: [
          'Borrow more and the Bank asks more. The Department of Public Information reported on 5 October 2026 that loans above G$300,000 need more detail on how the money will be used, including business proposals and plans.',
          'That means a written plan. It should say what you sell, who buys it, what the loan will pay for and how the business will earn enough to repay it. Put a figure beside each claim. A credit officer reads every application, and a plan with costs and quotations answers the questions before they are asked.',
        ],
      },
      {
        h2: 'The steps, in order',
        paras: [
          'First, open an account at gdb.gov.gy with your ID. Second, choose the Quick Loan or the SME Loan and fill in the form. Third, a credit officer reviews it and may ask you for more information. Fourth, you receive a letter of offer that states the amount, the term and the instalment. Last, you accept and sign the letter online and the loan is paid into your bank account.',
          'You can follow each application under My Applications. Some people would rather have help in person. They can book an appointment through the website, and the Government portal says the Bank makes contact within two working days.',
        ],
      },
      {
        h2: 'How to prepare before you apply',
        paras: [
          'Ask for a figure you can defend. Pick the one purchase that will earn the most, such as a machine or stock for a season, and build the request around it. A loan tied to one clear purpose is easier to judge than a loan meant to start everything at once.',
          'Then cost it. Get quotations for what you plan to buy and add them up, so the amount you ask for matches the amount you can show. Keep a simple record of money coming in and going out, even if it lives in a notebook. Expect follow-up questions. The officer may come back for a breakdown, and a fast answer keeps your application moving.',
          'Preqal writes business plans for Guyanese entrepreneurs applying to the Bank and to commercial banks. The plan is fixed price and written in plain language, around what a lender needs to see.',
        ],
      },
    ],
    faqs: [
      {
        q: 'How much can I borrow from the Guyana Development Bank?',
        a: 'Up to G$300,000 with the Quick Loan and up to G$3 million with the SME Loan, according to the Government of Guyana portal.',
      },
      {
        q: 'Does the Guyana Development Bank charge interest?',
        a: 'No. Both loans are zero interest, so you repay only the amount you borrowed. The instalments are set out in your letter of offer.',
      },
      {
        q: 'Do I need collateral for a Guyana Development Bank loan?',
        a: 'The Government says the loans need no collateral. A credit officer reviews each application and may ask you for more information.',
      },
      {
        q: 'Do I need a business plan to apply?',
        a: 'For the Quick Loan you give a short description of the business and what the loan is for. For the SME Loan the Bank asks for more detail, including business proposals and plans, so a written plan is the safe way to apply.',
      },
      {
        q: 'Where do I apply for a Guyana Development Bank loan?',
        a: 'Online at gdb.gov.gy. You can also book an appointment through the website if you want help in person.',
      },
    ],
  },
];
