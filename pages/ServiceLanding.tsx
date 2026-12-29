import React from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { CheckSquare, ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import SEO from '../components/SEO';
import { getProfessionalServiceSchema } from '../seo/pageSchemas';
import ScrollReveal from '../components/ui/ScrollReveal';
import { liftButton, liftCard, MotionLink } from '../components/ui/lift';
import FaqList from '../components/FaqList';
import { useWhatsApp, whatsAppLink, trackWhatsAppClick, WhatsAppIcon, type WhatsAppServiceKey } from '../components/WhatsAppContact';
import { href } from '../lib/paths';
import { postsForService } from '../data/blog';
import { GUIDES } from '../data/guides';

/* ────────────────────────────────────────────────────────────────────────────
   SEO landing pages for the productized services. The count lives in
   SERVICE_PAGES below, never in this sentence — it was "five" for one branch
   too long after the sixth arrived.
   All of them are linked from the footer. The five journey services are also
   linked from the home journey; QHSE Control is not, deliberately, because it
   runs alongside the journey rather than being a step in it. Each page targets one keyword
   cluster for Guyana and the Caribbean and carries Service, FAQPage and
   ProfessionalService structured data.
   ──────────────────────────────────────────────────────────────────────────── */

const BASE_URL = 'https://preqal.org';

/* The card picture is half of the 768px column. */
const SVC_THUMB_SIZES = '(max-width: 640px) 100vw, 384px';
const svcThumb = (p: ServicePage) =>
  `${import.meta.env.BASE_URL}${p.thumbnail.src.replace(/^\//, '')}`;

interface Faq {
  q: string;
  a: string;
}

interface ScheduleDay {
  day: string;
  title: string;
  desc: string;
}

/* One row of a team-size price table. `total` carries the whole-term figure
   for monthly services, so a reader never has to multiply. */
interface PricingTier {
  size: string;
  price: string;
  total?: string;
}

/* A service either has one flat price (`priceValue`) or a price that rises
   with team size (`lowPrice`/`highPrice` plus `tiers`). Whatever the band
   shows, the structured data says the same, so search engines and visitors
   never see two different numbers. */
interface PricingBlock {
  eyebrow: string;
  amount: string;
  unit: string;
  priceCurrency: string;
  priceValue?: string;
  lowPrice?: string;
  highPrice?: string;
  /* Set for monthly services: the schema prices then read "per month". */
  unitText?: 'MONTH';
  tiers?: PricingTier[];
  tierHeads?: { size: string; price: string; total?: string };
  terms: { label: string; desc: string }[];
  note: string;
}

interface ServicePage {
  slug: string;
  waKey: WhatsAppServiceKey;
  name: string;
  metaKey: string;
  title: string;
  description: string;
  h1: React.ReactNode;
  intro: string;
  body: string[];
  deliverables: string[];
  audience: string;
  cta: string;
  /* The picture on the services index. Separate from img, which is the hero on
     the page itself: the hero predates the imagery contract and none of them
     reach the 1920px the contract asks for. Same shape as a post's or a
     guide's, hash and all, so a replacement is always a new URL. */
  thumbnail: { src: string; alt: string };
  schedule?: ScheduleDay[];
  /* The schedule block's two headings. Absent on every journey service, whose
     schedule really is a five-day week; supplied by offers that reuse the same
     card row for a sequence that is not one. */
  scheduleEyebrow?: string;
  scheduleHeading?: React.ReactNode;
  pricing?: PricingBlock;
  onePagerHref?: string;
  faqs: Faq[];
}

export const SERVICE_PAGES: ServicePage[] = [
  {
    slug: 'business-plan',
    thumbnail: {
      src: 'service-photos/business-plan/planning.9c7729f4',
      alt: 'Three colleagues around a boardroom table with laptops open, working through a plan.',
    },
    waKey: 'business-plan',
    name: 'Preqal Business Plan',
    metaKey: 'servicesBusinessPlan',
    title: 'Business Plan Writers in Guyana | Preqal Business Plan',
    description:
      'Bank-ready business plans for Guyanese entrepreneurs with compliance built in from day one. GY$45,000 fixed price, written in Guyana.',
    h1: <>Business plans that banks in Guyana <em style={{ color: '#b45309' }}>say yes to.</em></>,
    intro:
      'A good idea deserves a plan a lender can approve. Preqal writes bank-ready business plans for Guyanese entrepreneurs, and we build compliance in from the first page so you never have to undo bad habits later.',
    body: [
      'Most business plans fail at the bank because they read like dreams instead of numbers. We sit with you, put your idea on paper the way lenders and investors need to see it, and map the licences, permits and standards your business will meet along the way.',
      'Because Preqal also builds ISO and HACCP systems, your plan is written by people who know exactly what regulators and certifiers will ask of you in year one. That is what makes a Preqal plan different from a template.',
    ],
    deliverables: ['Bank-ready business plan', 'Cash-flow map', 'Compliance roadmap', 'A planning session with Dr. Gravesande'],
    audience: 'Idea-stage founders, informal businesses ready to formalise, and owners applying for loans or grants in Guyana.',
    cta: 'Get your Business Plan',
    pricing: {
      eyebrow: 'One fixed price',
      amount: 'GY$45,000',
      unit: 'for the whole plan, financial tables included',
      priceValue: '45000',
      priceCurrency: 'GYD',
      terms: [
        { label: 'Half to start', desc: 'GY$22,500 books your planning call and starts the work.' },
        { label: 'Not ready to commit?', desc: 'A 90-minute consultation is GY$21,000, and it comes off the plan price if you go ahead.' },
      ],
      note: 'No Risk Scan needed first. You get the plan as PDF and Word, with the financials in Excel.',
    },
    faqs: [
      {
        q: 'How much does a business plan cost in Guyana?',
        a: 'A Preqal business plan is GY$45,000, fixed. Half starts the work. If you would rather talk first, a 90-minute consultation is GY$21,000, and that comes off the plan price if you go ahead.',
      },
      {
        q: 'How long does it take to write?',
        a: 'About seven days from your planning call. You see a draft on day five, we edit it together, and the final plan arrives as PDF and Word with the financial tables in Excel.',
      },
      {
        q: 'Will the plan work for bank loans and grant applications?',
        a: 'Yes. We write to the format Guyanese lenders and agencies such as the Small Business Bureau expect, with realistic cash-flow projections and a compliance roadmap they can verify.',
      },
    ],
  },
  {
    slug: 'risk-scan',
    thumbnail: {
      src: 'service-photos/risk-scan/review.5f66c849',
      alt: 'A team leaning over laptops together, going through the records of a business.',
    },
    waKey: 'risk-scan',
    name: 'Preqal Risk Scan™',
    metaKey: 'servicesRiskScan',
    title: 'Virtual Quality Audit in Guyana | Preqal Risk Scan™',
    description:
      'A 5-day virtual quality audit for businesses in Guyana and the Caribbean. ISO 9001 gap analysis, quality policy and document plan, priced by team size from GY$30,000.',
    h1: <>Every gap in your business, found <em style={{ color: '#b45309' }}>in five days — online.</em></>,
    intro:
      'You are too close to your own business to see its gaps. The Risk Scan is a five-day audit delivered fully online: we study your documents, talk with your people and hand you a clear picture of where you stand. The price follows the size of your team, from GY$30,000 for a one-person business.',
    body: [
      'Everything happens over video calls and shared files, so there is no site visit to host and no travel cost hidden in the price. Your team keeps working while we audit around them. We need about one hour of your time on the first day, one hour on the last, and access to your documents in between.',
      'We measure what we find against ISO 9001, the international standard for how well-run businesses operate. You do not need any system in place before we start — most of our clients begin with almost nothing written down. The audit shows what you already do well, what is missing and what to fix first, ranked by what can hurt your business soonest.',
      'The Risk Scan is the first step before our larger programmes because we never prescribe before we diagnose. It also stands alone: many businesses book it before a tender, a big contract or a certification push, or simply to know where they stand.',
    ],
    deliverables: [
      'Organisation chart',
      'Quality policy — written for you, or revised',
      'ISO 9001 gap analysis',
      'Plain-language compliance recommendations',
      'Proposed document master list',
    ],
    audience: 'Businesses in Guyana and the Caribbean, from a one-person operation to more than a hundred staff, that want clarity before an audit, a tender or a certification project.',
    cta: 'Book the Risk Scan',
    schedule: [
      {
        day: 'Day 1',
        title: 'Opening meeting',
        desc: 'A one-hour video call to meet your team, walk through the week and agree what documents we need. You get a checklist and a secure way to share files.',
      },
      {
        day: 'Day 2',
        title: 'Document review',
        desc: 'We read everything you shared — licences, records and any policies you have — and measure it all against ISO 9001.',
      },
      {
        day: 'Day 3',
        title: 'Staff interviews',
        desc: 'Short video calls with a few staff members, picked at random. Not a test — honest conversations about how the work really gets done.',
      },
      {
        day: 'Day 4',
        title: 'Report writing',
        desc: 'We write your report: every finding, every gap and every recommendation in plain language, ranked by what matters most.',
      },
      {
        day: 'Day 5',
        title: 'Closing meeting',
        desc: 'A one-hour video call to present the full report, hand over your five deliverables and answer every question.',
      },
    ],
    /* 2026-12-03: priced by team size (Stefan's RATE AND CLASSIFICATION
       sheet). The old flat GY$100,000 one-pager PDF and story graphic carry
       the retired price, so the download link is off until they are redrawn. */
    pricing: {
      eyebrow: 'Priced by team size',
      amount: 'From GY$30,000',
      unit: 'for a one-person business. Everything included, delivered fully online.',
      priceCurrency: 'GYD',
      lowPrice: '30000',
      highPrice: '185220',
      tierHeads: { size: 'Team size', price: 'Price (GY$)' },
      tiers: [
        { size: '1 person', price: '30,000' },
        { size: '2 to 5', price: '42,000' },
        { size: '6 to 15', price: '63,000' },
        { size: '16 to 40', price: '88,200' },
        { size: '41 to 100', price: '123,480' },
        { size: 'More than 100', price: '185,220' },
      ],
      terms: [
        { label: 'Half books your week', desc: 'Half the price confirms your audit dates and starts your document checklist.' },
        { label: 'Half on delivery', desc: 'The rest is due on Day 5, when your report and all five deliverables are handed over.' },
        { label: 'It comes off your next step', desc: 'If you go on with any Preqal service, the full scan fee comes off its first invoice.' },
      ],
      note: 'No travel costs. No hidden extras.',
    },
    faqs: [
      {
        q: 'How much does the Risk Scan cost?',
        a: 'It depends on the size of your team: GY$30,000 for one person, GY$42,000 for two to five, GY$63,000 for six to fifteen, GY$88,200 for sixteen to forty, GY$123,480 for forty-one to a hundred and GY$185,220 above a hundred. Half books your audit week and half is due on Day 5. Because the audit is virtual, there are no travel costs on top, and if you go on with any Preqal service the full fee comes off its first invoice.',
      },
      {
        q: 'How can you audit my business without visiting it?',
        a: 'The whole audit runs on video calls and shared documents. We assess your operation through your records, your paperwork and your people — the same evidence a certification auditor examines first. If you want an on-site walk-through as well, we can add one as a separate service.',
      },
      {
        q: 'Is this a certification audit?',
        a: 'No. Certificates only come from independent certification bodies. The Risk Scan tells you how ready you are and what to fix first, so nothing surprises you when you go for certification or face a customer audit.',
      },
      {
        q: 'What if I have no documents or system at all?',
        a: 'Then this was built for you. Most clients start with little or nothing written down. You still walk away with a quality policy, an organisation chart and a clear list of the documents your business needs — that is your starting system.',
      },
    ],
  },
  {
    slug: 'systems-builder',
    thumbnail: {
      src: 'service-photos/systems-builder/buildout.6214a351',
      alt: 'A room of colleagues seated around a table while one of them walks them through the work.',
    },
    waKey: 'systems-builder',
    name: 'Preqal Systems Builder™',
    metaKey: 'servicesSystemsBuilder',
    title: 'ISO 9001 Certification Consultants Guyana | Systems Builder',
    description:
      'ISO 9001, ISO 14001 and ISO 45001 management systems built with your team in 9 months, including training, internal audits and a mock certification audit.',
    h1: <>ISO certification consultants for <em style={{ color: '#b45309' }}>Guyanese businesses.</em></>,
    intro:
      'Preqal Systems Builder takes your business from gaps to certification ready in nine months. We design your management system around how your business really works, train your team to own it and test everything before the real audit.',
    body: [
      'The programme covers ISO 9001 quality management, ISO 14001 environmental management and ISO 45001 occupational health and safety, alone or as one integrated system. Your documents are written in plain language your team can actually use, and your own staff are trained as internal auditors.',
      'The final step is a mock certification audit run with the same rigour as the real thing. By the time your certification body arrives, you have already been through the questions, the evidence checks and the closing meeting.',
    ],
    deliverables: ['Integrated management system design', 'Plain-language SOPs', 'Internal auditor training', 'Internal audit and management review', 'Mock certification audit'],
    audience: 'Guyanese and Caribbean businesses, from a one-person operation to five hundred staff, that want ISO 9001, ISO 14001 or ISO 45001 certification.',
    cta: 'Start the 9-month build',
    pricing: {
      eyebrow: 'Priced by team size',
      amount: 'From GY$50,000',
      unit: 'a month for nine months, GY$450,000 in all, for a business of one to five people.',
      priceCurrency: 'GYD',
      lowPrice: '50000',
      highPrice: '233333',
      unitText: 'MONTH',
      tierHeads: { size: 'Team size', price: 'A month', total: '9 months' },
      tiers: [
        { size: '1 to 5', price: '50,000', total: '450,000' },
        { size: '6 to 15', price: '90,000', total: '810,000' },
        { size: '16 to 40', price: '120,000', total: '1,080,000' },
        { size: '41 to 100', price: '180,000', total: '1,620,000' },
        { size: 'More than 100', price: '233,333', total: 'about 2.1M' },
      ],
      terms: [
        { label: 'Starts with your Risk Scan', desc: 'The build begins from your scan results, and the scan fee comes off your first month.' },
        { label: 'Paid monthly', desc: 'Each month is paid at the start of that month. Nothing is due up front for the whole programme.' },
      ],
      note: 'All prices in Guyana dollars. The certification body charges its own audit fee, paid to them directly.',
    },
    faqs: [
      {
        q: 'How long does ISO 9001 certification take in Guyana?',
        a: 'With Preqal the build takes nine months from Risk Scan to certification readiness. The certification body audit itself is scheduled separately and usually follows within weeks.',
      },
      {
        q: 'How much does ISO certification cost in Guyana?',
        a: 'Preqal prices the programme by the size of your team, paid monthly over nine months. A business of one to five people pays GY$50,000 a month, GY$450,000 in all. A hundred-person plant pays GY$180,000 a month. The certification body charges its own audit fee on top.',
      },
      {
        q: 'Do you also handle the certification audit?',
        a: 'Certification must come from an independent certification body, and we help you choose one. Our job is to make sure you walk into that audit already knowing how it ends.',
      },
    ],
  },
  {
    slug: 'certified-care',
    thumbnail: {
      src: 'service-photos/certified-care/upkeep.3dd67939',
      alt: 'A worker in a hairnet checking and packing goods on a factory floor that is still running.',
    },
    waKey: 'certified-care',
    name: 'Preqal Certified Care™',
    metaKey: 'servicesCertifiedCare',
    title: 'ISO Certification Maintenance Guyana | Preqal Certified Care',
    description:
      'Monthly support that keeps your ISO or HACCP certification valid. System upkeep, annual internal audits and surveillance-visit support in Guyana.',
    h1: <>Keep your certification, <em style={{ color: '#b45309' }}>year after year.</em></>,
    intro:
      'Getting certified was the milestone. Staying certified is the standard. Certified Care is a monthly programme that keeps your management system sharp, so every surveillance audit feels like an ordinary day.',
    body: [
      'Systems drift when businesses grow, staff change and standards update. Under Certified Care we keep your documents current, run your annual internal audit and sit beside you during every surveillance visit from your certification body.',
      'The programme also includes priority support when something goes wrong, from a failed audit finding to a customer complaint that needs a formal corrective action. You never carry the system alone.',
    ],
    deliverables: ['Monthly system upkeep', 'Annual internal audit', 'Surveillance-visit support', 'Priority support line'],
    audience: 'Businesses in Guyana and the Caribbean holding ISO 9001, ISO 14001, ISO 45001, HACCP or FSSC 22000 certification.',
    cta: 'Stay certified',
    pricing: {
      eyebrow: 'Priced by team size',
      amount: 'From GY$25,000',
      unit: 'a month for a business of one to five people. Three months minimum.',
      priceCurrency: 'GYD',
      lowPrice: '25000',
      highPrice: '115000',
      unitText: 'MONTH',
      tierHeads: { size: 'Team size', price: 'A month', total: 'First 3 months' },
      tiers: [
        { size: '1 to 5', price: '25,000', total: '75,000' },
        { size: '6 to 15', price: '45,000', total: '135,000' },
        { size: '16 to 40', price: '60,000', total: '180,000' },
        { size: '41 to 100', price: '90,000', total: '270,000' },
        { size: 'More than 100', price: '115,000', total: '345,000' },
      ],
      terms: [
        { label: 'Three months minimum', desc: 'After that it runs month to month.' },
        { label: '30 days to stop', desc: 'Give 30 days notice and it ends. Your management system stays yours.' },
      ],
      note: 'All prices in Guyana dollars. The certification body bills its own surveillance visits.',
    },
    faqs: [
      {
        q: 'What happens if I skip maintenance after certification?',
        a: 'Certificates are checked at surveillance audits every year. Businesses that let their systems drift fail those visits and can lose the certificate they worked nine months to earn.',
      },
      {
        q: 'Is there a contract lock-in?',
        a: 'There is a three-month minimum. After that it runs month to month and you can stop with 30 days notice. The management system remains yours forever.',
      },
      {
        q: 'Can you take over a system another consultant built?',
        a: 'Yes. We start with a short review of your existing system, bring the documents up to date and continue from there.',
      },
    ],
  },
  {
    slug: 'export-ready',
    thumbnail: {
      src: 'service-photos/export-ready/flock.c6e8d984',
      alt: 'A hen in close focus on a farm, with the rest of the flock behind her.',
    },
    waKey: 'export-ready',
    name: 'Preqal Export-Ready™',
    metaKey: 'servicesExportReady',
    title: 'HACCP & Export Certification for Guyana Agro-Processors',
    description:
      'Preqal Export-Ready takes agro-processors from unregulated to export certified through HACCP, ISO 22000 and GFSI readiness. Made in Guyana, trusted abroad.',
    h1: <>HACCP and export certification for <em style={{ color: '#b45309' }}>Guyanese agro-processors.</em></>,
    intro:
      'CARICOM buyers and international shelves gate on one thing, a food safety certificate they trust. Export-Ready is a fixed-scope programme that takes a small agro-processor from unregulated to export certified through three staged gates.',
    body: [
      'Gate one builds your foundation with prerequisite programmes and HACCP, the ground floor of food safety. Gate two installs a full ISO 22000 food safety management system in your daily operations. Gate three prepares you for a GFSI-recognised scheme such as FSSC 22000, BRCGS or SQF, the certificates international buyers require.',
      'Every gate delivers a gap assessment, the documented system, staff training, an internal audit and a mock certification audit. The programme is productized rather than open-ended, which means it repeats across a whole cluster of producers. One certified processor becomes a delivery model for a nation of them.',
    ],
    deliverables: ['HACCP foundation', 'ISO 22000 food safety system', 'GFSI scheme readiness', 'Staff training at every gate', 'Mock certification audits'],
    audience: 'Agro-processors, poultry operations and food manufacturers in Guyana and the Caribbean with export ambition.',
    cta: 'Start Export-Ready™',
    faqs: [
      {
        q: 'How much does Export-Ready cost?',
        a: 'Each gate is priced on its own, because the work depends on your products and your plant. Message us on WhatsApp at +592 633 5874 and you get a written price for your first gate before you commit to anything. No Risk Scan is needed first.',
      },
      {
        q: 'Do I need HACCP certification to export food from Guyana?',
        a: 'Yes in practice. HACCP is required by regulators in the United States, Canada, the United Kingdom and the European Union, and most CARICOM buyers ask for it as a minimum.',
      },
      {
        q: 'What is the difference between HACCP, ISO 22000 and GFSI?',
        a: 'HACCP is the foundation method for controlling food safety hazards. ISO 22000 wraps HACCP inside a full management system. GFSI-recognised schemes such as FSSC 22000, BRCGS and SQF sit on top and are the certificates large international buyers accept.',
      },
      {
        q: 'How does this fit the Made in Guyana certification from GNBS?',
        a: 'They complement each other. The GNBS mark tells buyers where your product comes from, while Export-Ready builds the food safety certification that lets the product cross borders.',
      },
    ],
  },
  {
    slug: 'qhse-control',
    waKey: 'qhse-control',
    name: 'Preqal QHSE Control',
    metaKey: 'servicesQhseControl',
    title: 'Custom QHSE Software in Guyana | Preqal QHSE Control',
    description:
      'Quality, health, safety and environmental software built around how your business works. Documents, risk, corrective actions and audits in one system.',
    h1: (
      <>
        Your QHSE system, built around <em style={{ color: '#b45309' }}>how you actually work.</em>
      </>
    ),
    intro:
      'Most QHSE software asks you to change how you operate so the software makes sense. We do it the other way round: we learn how your business runs, then build the system around it.',
    body: [
      'Policies in one folder, risk assessments in a spreadsheet somebody owns, corrective actions in an inbox, and a fortnight of preparation before every audit. The problem is not that your team does not care about quality and safety. It is that holding it together by hand takes the time you needed for the work itself.',
      'Generic QHSE platforms solve this by giving everyone the same system and asking each business to bend. That works until the first process that does not fit, and then the workarounds start — the spreadsheet comes back, and you are maintaining two systems instead of one.',
      'Preqal starts with a discovery process. We map how your business actually operates: what you make or do, what can go wrong, who decides, what you already have to prove to a regulator or a customer. Then we design and build software around that, and we stay with it while your team learns to use it.',
      'You do not need a QHSE system before you call us. Working out what you need is the first thing we do together.',
    ],
    deliverables: [
      'A discovery report mapping your processes, risks and obligations',
      'One working control loop first — a real problem, found and closed inside the system',
      'Controlled documents: policies, procedures, registers, forms and logs',
      'Guided risk and hazard assessment with controls and owners',
      'Nonconformities and corrective actions, tracked to verified closure',
      'Internal audit planning, checklists, findings and follow-up',
      'Dashboards showing open actions, overdue reviews and recurring problems',
      'Training for your team, and support while the system beds in',
    ],
    audience:
      'Businesses in manufacturing, agriculture, food production, logistics, construction and industrial services that already run real processes and need a QHSE system that fits them. It suits you best if you have operations worth modelling and someone accountable for quality or safety. It is not for you if you are looking for an off-the-shelf licence you install yourself, or if your processes are not yet defined — start with a Preqal Risk Scan instead.',
    cta: 'Book a free discovery call',
    thumbnail: {
      src: 'service-photos/qhse-control/record.f0b72c92',
      /* Describes only what is in the frame. It previously claimed a test
         result and a production floor, neither of which is visible — alt text
         is the only access a non-sighted visitor has, so it may not assert
         what a sighted one cannot see. */
      alt: 'A man looking down at a clipboard, pen in hand, beside racks of equipment.',
    },
    scheduleEyebrow: 'How the system works',
    scheduleHeading: (
      <>
        One problem, <em style={{ color: '#b45309' }}>start to finish.</em>
      </>
    ),
    schedule: [
      { day: 'Define', title: 'The limit', desc: 'The specification, the acceptable range, and who is accountable when it is missed.' },
      { day: 'Capture', title: 'The result', desc: 'Recorded where the work happens, on a phone or a tablet, not copied up later.' },
      { day: 'Detect', title: 'Out of spec', desc: 'The system flags it as it happens, instead of it surfacing in a monthly review.' },
      { day: 'Act', title: 'Contained', desc: 'Held, investigated, an action assigned to a person with a date.' },
      { day: 'Verify', title: 'Did it work', desc: 'Checked, closed, and counted — so a problem that keeps returning becomes visible.' },
    ],
    faqs: [
      {
        q: 'Why build our own instead of buying QHSE software?',
        a: 'Because off-the-shelf software is designed for the average of every industry, and you do not operate the average. A bought system makes you describe your work in its vocabulary; a built one uses yours. If a generic platform genuinely fits your operation, we will tell you that at the discovery call rather than sell you a build.',
      },
      {
        q: 'What does it cost?',
        a: 'It depends on how many processes, sites and users the system covers, and we will not quote before we understand that. The discovery call is free and carries no obligation. If we go further, you get a scoped proposal with a fixed implementation price before any work starts.',
      },
      {
        q: 'How long before we are using it?',
        a: 'We build in stages, and the first stage is one working control loop rather than the whole system — so you are using something real early, and the rest is added around a system your team already knows. The timeline is agreed in the proposal, after discovery.',
      },
      {
        q: 'Does this make us ISO certified?',
        a: 'No. Certification is issued by an accredited certification body after an audit, and no software grants it. What the system does is make the evidence an auditor asks for — controlled documents, risk assessments, corrective actions, internal audits — something you already have rather than something you assemble beforehand.',
      },
      {
        q: 'Who owns the software when it is built?',
        a: 'That is agreed in writing in the proposal, before the build starts, along with where your data lives and what happens to it if we stop working together. Ask about it on the call.',
      },
      {
        q: 'What if it does not do what we agreed?',
        a: 'The proposal names the workflows being delivered. At the acceptance review, if those are not working as specified, we correct them at no further configuration charge.',
      },
    ],
  },
];

/* ── shared bits ─────────────────────────────────────────────────────────── */

const glassCard = {
  background: 'rgba(255,255,255,0.72)',
  backdropFilter: 'blur(16px)',
  WebkitBackdropFilter: 'blur(16px)',
  boxShadow: '7px 8px 20px rgba(163,177,198,0.45), -4px -4px 14px rgba(255,255,255,0.9)',
  border: '1.5px solid rgba(255,255,255,0.92)',
} as React.CSSProperties;


const offerSchema = (p: ServicePage) => {
  const url = `${BASE_URL}/services/${p.slug}`;
  const pr = p.pricing;
  if (!pr) return { '@type': 'Offer', url };
  if (pr.lowPrice && pr.highPrice) {
    return {
      '@type': 'AggregateOffer',
      url,
      priceCurrency: pr.priceCurrency,
      lowPrice: pr.lowPrice,
      highPrice: pr.highPrice,
      ...(pr.unitText
        ? {
            priceSpecification: {
              '@type': 'UnitPriceSpecification',
              priceCurrency: pr.priceCurrency,
              minPrice: pr.lowPrice,
              maxPrice: pr.highPrice,
              unitText: pr.unitText,
            },
          }
        : {}),
    };
  }
  return { '@type': 'Offer', url, price: pr.priceValue, priceCurrency: pr.priceCurrency };
};

const serviceSchema = (p: ServicePage) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  '@id': `${BASE_URL}/services/${p.slug}#service`,
  name: p.name,
  serviceType: p.title.split('|')[0].trim(),
  description: p.description,
  provider: { '@id': `${BASE_URL}/#organization` },
  areaServed: [
    { '@type': 'Country', name: 'Guyana' },
    { '@type': 'Place', name: 'Caribbean' },
  ],
  offers: offerSchema(p),
});

const faqSchema = (p: ServicePage) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: p.faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
});

/* ── landing page ────────────────────────────────────────────────────────── */

const ServiceLanding: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { openWhatsApp } = useWhatsApp();
  /* The hero was the one block on this page that still translated under
     prefers-reduced-motion while every section below it faded only. Same
     vestibular-safe compromise as ScrollReveal: keep the fade, drop the
     movement. Shared template code, so this covers all six service pages. */
  const prefersReduced = useReducedMotion();
  const enter = (axis: 'x' | 'y', from: number) =>
    prefersReduced
      ? { initial: { opacity: 0 }, animate: { opacity: 1 } }
      : { initial: { opacity: 0, [axis]: from }, animate: { opacity: 1, [axis]: 0 } };
  const page = SERVICE_PAGES.find((p) => p.slug === slug);
  if (!page) return <Navigate to="/services" replace />;

  const others = SERVICE_PAGES.filter((p) => p.slug !== page.slug);

  const relatedGuides = GUIDES.filter((g) => g.serviceSlug === page.slug);
  /* The reverse of a post's relatedServices. Declared once on the post,
     read here, so the edge cannot exist in only one direction. */
  const relatedPosts = postsForService(page.slug);

  return (
    <>
      <SEO
        pageKey="home"
        customData={{
          title: page.title,
          description: page.description,
          canonical: `${BASE_URL}/services/${page.slug}/`,
        }}
        extraSchemas={[getProfessionalServiceSchema(), serviceSchema(page), faqSchema(page)]}
      />
      <div className="min-h-screen pb-20">

        {/* Hero */}
        <section className="pt-20 pb-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-center lg:gap-14">
              <div className="flex-1 lg:max-w-[600px]">
                <motion.p
                  className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4"
                  {...enter('y', 10)} transition={{ duration: 0.4 }}
                >
                  {page.name}
                </motion.p>
                <motion.h1
                  className="text-4xl sm:text-5xl font-black text-slate-900 leading-[1.08] mb-5"
                  {...enter('y', 18)}
                  transition={{ duration: 0.55, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                >
                  {page.h1}
                </motion.h1>
                <motion.p
                  className="text-lg text-slate-500 leading-relaxed mb-8"
                  {...enter('y', 12)} transition={{ duration: 0.45, delay: 0.22 }}
                >
                  {page.intro}
                </motion.p>
                <motion.div
                  className="flex flex-wrap items-center gap-4"
                  {...enter('y', 10)} transition={{ duration: 0.4, delay: 0.34 }}
                >
                  <motion.a
                    {...liftButton}
                    href={whatsAppLink(page.waKey)}
                    onClick={() => trackWhatsAppClick(page.waKey, 'service_hero')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 pl-5 pr-7 py-3.5 rounded-xl text-slate-900 font-bold text-sm"
                    style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', boxShadow: '5px 5px 14px rgba(217,119,6,0.38), -2px -2px 8px rgba(255,255,255,0.6)' }}
                  >
                    <WhatsAppIcon className="h-4 w-4" /> {page.cta}
                  </motion.a>
                  <button
                    type="button"
                    onClick={() => openWhatsApp('service_hero_secondary')}
                    className="tap text-sm font-semibold text-amber-600 hover:text-amber-900 transition-colors border-b-2 border-amber-300/50 hover:border-amber-500 pb-0.5"
                  >
                    Ask a question first
                  </button>
                </motion.div>
              </div>
              <motion.div
                className="hidden lg:block flex-shrink-0 w-[440px]"
                {...enter('x', 28)}
                transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="overflow-hidden rounded-3xl relative" style={{ aspectRatio: '4 / 3', boxShadow: '12px 14px 32px rgba(163,177,198,0.55), -6px -6px 20px rgba(255,255,255,0.9)' }}>
                  <picture>
                  {/* The same photograph the index card shows, at the widths a
                      440px 4:3 box needs on a 2x screen. The old heroes were
                      900 to 1600px wide and none of them met the 1920 the
                      imagery contract asks of a source. */}
                  <source
                    type="image/avif"
                    srcSet={`${svcThumb(page)}-800.avif 800w, ${svcThumb(page)}-1200.avif 1200w`}
                    sizes="440px"
                  />
                  <source
                    type="image/webp"
                    srcSet={`${svcThumb(page)}-800.webp 800w, ${svcThumb(page)}-1200.webp 1200w`}
                    sizes="440px"
                  />
                  <img
                    src={`${svcThumb(page)}-800.jpg`}
                    alt={page.thumbnail.alt}
                    className="absolute inset-0 w-full h-full object-cover"
                    width="440"
                    height="330"
                  />
                  </picture>
                  <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(160deg, rgba(245,158,11,0.10) 0%, transparent 50%, rgba(15,23,42,0.20) 100%)' }} />
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Body + deliverables */}
        <section className="px-4 sm:px-6 lg:px-8 py-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-10">
            <div className="lg:col-span-3">
              <ScrollReveal yFrom={16}>
                {page.body.map((para) => (
                  <p key={para.slice(0, 24)} className="text-base text-slate-600 leading-relaxed mb-5 max-w-[620px]">{para}</p>
                ))}
                <p className="text-sm text-slate-500 leading-relaxed max-w-[620px]">
                  <strong className="text-slate-700">Who this is for.</strong> {page.audience}
                </p>
              </ScrollReveal>
            </div>
            <div className="lg:col-span-2">
              <ScrollReveal yFrom={20} delay={100}>
                <div className="rounded-2xl p-7" style={glassCard}>
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-amber-600 mb-4">You walk away with</p>
                  <div className="flex flex-col gap-2.5">
                    {page.deliverables.map((d) => (
                      <div
                        key={d}
                        className="flex items-center gap-2.5 text-sm text-slate-600 px-3 py-2.5 rounded-xl"
                        style={{ background: '#e0e5ec', boxShadow: 'inset 2px 2px 5px rgba(163,177,198,0.45), inset -2px -2px 5px rgba(255,255,255,0.8)' }}
                      >
                        <CheckSquare className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />
                        <span>{d}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* Schedule or sequence row — five cards, headings overridable per
            service, so it reads as a week for the journey services and as
            build stages for QHSE Control. */}
        {page.schedule && (
          <section className="px-4 sm:px-6 lg:px-8 py-10">
            <div className="max-w-6xl mx-auto">
              <ScrollReveal yFrom={14}>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-3">
                  {page.scheduleEyebrow ?? 'How the week runs'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-8">
                  {page.scheduleHeading ?? (
                    <>Five days, <em style={{ color: '#b45309' }}>start to finish.</em></>
                  )}
                </h2>
              </ScrollReveal>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {page.schedule.map((s, i) => (
                  <ScrollReveal key={s.day} yFrom={18} delay={i * 80}>
                    <div className="rounded-2xl p-5 h-full" style={glassCard}>
                      <span
                        className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-extrabold uppercase tracking-wider text-amber-600 mb-3"
                        style={{ background: '#e0e5ec', boxShadow: 'inset 2px 2px 5px rgba(163,177,198,0.45), inset -2px -2px 5px rgba(255,255,255,0.8)' }}
                      >
                        {s.day}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mb-1.5">{s.title}</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">{s.desc}</p>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Transparent pricing (services that publish one) */}
        {page.pricing && (
          <div className="relative overflow-hidden py-14 sm:py-16 my-10" style={{ background: '#0f172a' }}>
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: 'repeating-linear-gradient(45deg, transparent, transparent 40px, rgba(255,255,255,0.012) 40px, rgba(255,255,255,0.012) 80px)' }}
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: 'radial-gradient(ellipse at 15% 50%, rgba(217,119,6,0.10) 0%, transparent 55%)' }}
            />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
              <ScrollReveal yFrom={16}>
                <p className="text-xs font-bold uppercase tracking-widest text-amber-400 mb-5">{page.pricing.eyebrow}</p>
                <div className="flex flex-col md:flex-row md:items-center gap-10 md:gap-16 print:flex-col! print:items-stretch! print:gap-6!">
                  <div className="flex-shrink-0">
                    <div className="text-5xl sm:text-6xl font-bold text-amber-400 leading-none">{page.pricing.amount}</div>
                    <div className="text-sm text-white/55 font-medium mt-3 max-w-[16rem]">{page.pricing.unit}</div>
                    {page.pricing.tiers && page.pricing.tierHeads && (
                      <table className="mt-6 text-sm w-full max-w-xs">
                        <thead>
                          <tr className="text-[11px] uppercase tracking-wider text-white/55">
                            <th scope="col" className="text-left font-semibold pb-2 pr-3">{page.pricing.tierHeads.size}</th>
                            <th scope="col" className="text-right font-semibold pb-2 pr-3">{page.pricing.tierHeads.price}</th>
                            {page.pricing.tierHeads.total && (
                              <th scope="col" className="text-right font-semibold pb-2">{page.pricing.tierHeads.total}</th>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {page.pricing.tiers.map((t) => (
                            <tr key={t.size} className="border-t border-white/10">
                              <th scope="row" className="text-left font-medium text-white/75 py-1.5 pr-3">{t.size}</th>
                              <td className="text-right font-bold text-white py-1.5 pr-3 tabular-nums">{t.price}</td>
                              {page.pricing!.tierHeads!.total && (
                                <td className="text-right text-white/60 py-1.5 tabular-nums">{t.total}</td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-4">
                    {page.pricing.terms.map((t) => (
                      <div
                        key={t.label}
                        className="rounded-2xl px-5 py-4"
                        style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)' }}
                      >
                        <p className="text-sm font-bold text-white mb-0.5">{t.label}</p>
                        <p className="text-sm text-white/55 leading-relaxed">{t.desc}</p>
                      </div>
                    ))}
                    <p className="text-xs text-white/60">{page.pricing.note}</p>
                    {page.onePagerHref && (
                      <a
                        href={page.onePagerHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tap self-start text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors border-b border-amber-400/40 hover:border-amber-300 pb-0.5"
                      >
                        Download this as a one-page PDF
                      </a>
                    )}
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        )}

        {/* FAQs */}
        <section className="px-4 sm:px-6 lg:px-8 py-10">
          <div className="max-w-3xl mx-auto">
            <ScrollReveal yFrom={14}>
              <h2 className="text-2xl font-bold text-slate-900 mb-6">Common questions</h2>
            </ScrollReveal>
            {/* Keyed by page: moving to another service starts afresh. */}
            <FaqList key={page.slug} items={page.faqs} />
          </div>
        </section>

        {/* Related + CTA */}
        <section className="px-4 sm:px-6 lg:px-8 py-10">
          <div className="max-w-6xl mx-auto">
            <ScrollReveal yFrom={14}>
              {/* Each guide already links to the service it belongs to; this is
                  the return leg. Without it the guides were reachable only from
                  their own index, which is why Google had barely crawled them. */}
              {relatedPosts.length > 0 && (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">
                    From the Journal
                  </p>
                  <div className="flex flex-col -my-2.5 md:-my-1 mb-7.5 md:mb-9">
                    {relatedPosts.map((bp) => (
                      <Link
                        key={bp.slug}
                        to={href(`/blog/${bp.slug}`)}
                        className="py-2.5 md:py-1 text-base font-semibold text-amber-700 hover:text-amber-900"
                      >
                        {bp.title.split('|')[0].trim()}
                      </Link>
                    ))}
                  </div>
                </>
              )}
              {relatedGuides.length > 0 && (
                <>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">
                    Read this first
                  </p>
                  <div className="flex flex-wrap gap-3 mb-10">
                    {relatedGuides.map((g) => (
                      <Link
                        key={g.slug}
                        to={href(`/guides/${g.slug}`)}
                        className="inline-flex items-center gap-2 pl-5 pr-4 py-3 rounded-xl text-sm font-semibold text-slate-600 hover:text-amber-600 transition-colors"
                        style={{ background: '#e0e5ec', boxShadow: '3px 3px 8px #a3b1c6, -3px -3px 8px #ffffff' }}
                      >
                        {g.title.replace(/\s*\|\s*Preqal$/, '')}
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </Link>
                    ))}
                  </div>
                </>
              )}

              <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">More from Preqal</p>
              <div className="flex flex-wrap gap-3 mb-12">
                {others.map((o) => (
                  <Link
                    key={o.slug}
                    to={href(`/services/${o.slug}`)}
                    className="inline-flex items-center gap-2 pl-5 pr-4 py-3 rounded-xl text-sm font-semibold text-slate-600 hover:text-amber-600 transition-colors"
                    style={{ background: '#e0e5ec', boxShadow: '3px 3px 8px #a3b1c6, -3px -3px 8px #ffffff' }}
                  >
                    {o.name} <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                ))}
                <Link
                  to="/"
                  className="px-[19px] py-[11px] rounded-xl text-sm font-semibold text-amber-600 hover:text-amber-900 transition-colors"
                  style={{ background: '#e0e5ec', boxShadow: '3px 3px 8px #a3b1c6, -3px -3px 8px #ffffff', border: '1px solid rgba(245,158,11,0.3)' }}
                >
                  See the full journey
                </Link>
              </div>
              <div
                className="rounded-3xl p-6 sm:p-10 text-center"
                style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 60%, #b45309 100%)', boxShadow: '10px 10px 28px rgba(180,83,9,0.3)' }}
              >
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">One message starts everything.</h2>
                <p className="text-slate-800 mb-7 max-w-md mx-auto">Expect no pressure and no jargon. Tell Dr. Gravesande where you are and he will show you your next move.</p>
                <motion.a
                  {...liftButton}
                  href={whatsAppLink(page.waKey)}
                  onClick={() => trackWhatsAppClick(page.waKey, 'service_cta_band')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 pl-4 pr-6 sm:pl-6 sm:pr-8 py-4 rounded-xl font-bold text-amber-700 text-base"
                  style={{ background: 'rgba(255,255,255,0.95)', boxShadow: '4px 4px 14px rgba(0,0,0,0.12)' }}
                >
                  <WhatsAppIcon className="h-5 w-5 text-[#25D366]" /> {page.cta}
                </motion.a>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </div>
    </>
  );
};

/* ── /services index ─────────────────────────────────────────────────────── */

export const ServicesIndex: React.FC = () => (
  <>
    <SEO
      pageKey="home"
      customData={{
        title: 'Services | ISO, HACCP & Export Certification Consulting | Preqal',
        description:
          'Six services for Guyanese businesses: business plans, risk scans, ISO systems, certification care, export readiness and QHSE software built to fit.',
        canonical: `${BASE_URL}/services/`,
      }}
      extraSchemas={[getProfessionalServiceSchema()]}
    />
    <div className="min-h-screen pb-20">
      <section className="pt-20 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4">Services</p>
          <h1 className="text-4xl sm:text-5xl font-black text-slate-900 leading-[1.08] mb-5">
            Six services. <em style={{ color: '#b45309' }}>One standard.</em>
          </h1>
          <p className="text-lg text-slate-500 leading-relaxed">
            Five of them take a business from first plan to export certification.
            The sixth builds the software that runs the system underneath.
          </p>
        </div>
      </section>
      <section className="px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto flex flex-col gap-4">
          {SERVICE_PAGES.map((p, i) => (
            <ScrollReveal key={p.slug} yFrom={16} delay={i * 60}>
              <MotionLink
                {...liftCard}
                to={href(`/services/${p.slug}`)}
                className="group block rounded-2xl overflow-hidden sm:flex sm:items-stretch sm:min-h-64"
                style={glassCard}
              >
                {/* Half the card, run to its edges, same as the Journal and the
                    guides. The image fills the picture absolutely: a percentage
                    height has nothing to resolve against inside a stretched
                    flex item. */}
                <picture className="relative block w-full h-44 sm:h-auto sm:w-1/2 shrink-0 self-stretch">
                  <source
                    type="image/avif"
                    srcSet={`${svcThumb(p)}-800.avif 800w, ${svcThumb(p)}-1200.avif 1200w`}
                    sizes={SVC_THUMB_SIZES}
                  />
                  <source
                    type="image/webp"
                    srcSet={`${svcThumb(p)}-800.webp 800w, ${svcThumb(p)}-1200.webp 1200w`}
                    sizes={SVC_THUMB_SIZES}
                  />
                  <img
                    src={`${svcThumb(p)}-800.jpg`}
                    alt={p.thumbnail.alt}
                    width={1200}
                    height={800}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    {...(i === 0 ? ({ fetchpriority: 'high' } as Record<string, string>) : {})}
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                </picture>
                <span className="block min-w-0 p-6 sm:w-1/2 sm:flex sm:flex-col sm:justify-center">
                  <span className="block text-base font-bold text-slate-900">{p.name}</span>
                  <span className="block text-sm text-slate-500 leading-snug mb-3">{p.description}</span>
                  {/* Inside the words, not beside them: as a sibling it became a
                      third item in the row and the halves stopped being halves. */}
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-600">
                    See it
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </MotionLink>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  </>
);

export default ServiceLanding;
