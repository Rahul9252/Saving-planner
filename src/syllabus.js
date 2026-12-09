// RPSC syllabus checklists. A topic's id is its tick key: topics common to both
// exams use the same id, so ticking it in one exam ticks it in the other.

const T = (id, t) => ({ id, t });

const RAS_SUBJECTS = [
  {
    id: 'rh', name: 'History, Art & Culture of Rajasthan', icon: '🏰',
    topics: [
      T('rh1', 'Prehistoric sites (Palaeolithic to Chalcolithic & Bronze Age)'),
      T('rh2', 'Sources of history: archaeological, archival, literary, numismatic'),
      T('rh3', 'Historical centres of early Christian era; ancient society, religion & culture'),
      T('rh4', 'Dynasties: Guhila, Pratihar, Chauhan, Parmar, Rathore, Sisodiya, Kachchawa'),
      T('rh5', 'Administrative & revenue system in medieval Rajasthan'),
      T('rh6', '18th–19th century political & social conditions'),
      T('rh7', '20th century peasant & tribal movements'),
      T('rh8', 'Praja Mandal movements & mass awakening'),
      T('rh9', 'Integration of Rajasthan'),
      T('rh10', 'Architecture: temples, forts, palaces, monuments, water bodies'),
      T('rh11', 'Painting schools & handicrafts'),
      T('rh12', 'Performing arts: folk dance & drama'),
      T('rh13', 'Classical & folk music, instruments'),
      T('rh14', 'Rajasthani dialects, Rajasthani & folk literature'),
      T('rh15', 'Religious life: communities, saints & sects, folk deities'),
      T('rh16', 'Social life: fairs & festivals, customs, attire & ornaments'),
      T('rh17', 'Leading personalities of Rajasthan'),
    ],
  },
  {
    id: 'ih', name: 'Indian History', icon: '📜',
    topics: [
      T('ih1', 'Indus & Vedic age'),
      T('ih2', '6th century BC religious ideas: Ajivika, Buddhism, Jainism'),
      T('ih3', 'Maurya, Kushan, Satavahana, Gupta, Chalukya, Pallava, Chola'),
      T('ih4', 'Ancient art, architecture & scientific development'),
      T('ih5', 'Indian knowledge system: varna, ashrama, purusharthas, samskaras'),
      T('ih6', 'Delhi Sultanate; Vijayanagara empire'),
      T('ih7', 'Mughal administration & policies; Marathas'),
      T('ih8', 'Medieval art, architecture, literature, painting & music'),
      T('ih9', 'Bhakti & Sufi movements'),
      T('ih10', 'British expansion & resistance (Maratha, Mysore, Sikh)'),
      T('ih11', 'Revolt of 1857'),
      T('ih12', 'British policies; rise of nationalism; socio-religious movements'),
      T('ih13', 'Freedom struggle: stages & major events'),
      T('ih14', 'Revolutionary & regional movements; Partition'),
      T('ih15', 'Post-independence: states reorganisation, Nehru era, planning, reforms'),
    ],
  },
  {
    id: 'wg', name: 'Geography of World & India', icon: '🌍',
    topics: [
      T('wg1', 'World: mountains, plateaus, plains, deserts'),
      T('wg2', 'World: rivers, lakes, natural vegetation'),
      T('wg3', 'World: agriculture types & crops'),
      T('wg4', 'World: industrial regions & transport'),
      T('wg5', 'Environment: desertification, deforestation, climate change, ozone'),
      T('wg6', 'India: physiographic divisions'),
      T('wg7', 'India: climate'),
      T('wg8', 'India: rivers, lakes & irrigation'),
      T('wg9', 'India: agriculture & crops'),
      T('wg10', 'India: minerals (metallic & non-metallic)'),
      T('wg11', 'India: industrial regions & industries'),
    ],
  },
  {
    id: 'rg', name: 'Geography of Rajasthan', icon: '🏜️',
    topics: [
      T('rg1', 'Location, extent & physiography'),
      T('rg2', 'Rivers & lakes'),
      T('rg3', 'Climate'),
      T('rg4', 'Natural vegetation, biodiversity & conservation'),
      T('rg5', 'Soils'),
      T('rg6', 'Agriculture & crops'),
      T('rg7', 'Livestock'),
      T('rg8', 'Irrigation projects & water conservation'),
      T('rg9', 'Population: growth, density, literacy, sex ratio'),
      T('rg10', 'Urbanisation & tribes'),
      T('rg11', 'Minerals & energy resources'),
      T('rg12', 'Tourism'),
    ],
  },
  {
    id: 'ip', name: 'Indian Constitution & Polity', icon: '⚖️',
    topics: [
      T('ip1', 'Making of the Constitution; Preamble'),
      T('ip2', 'Citizenship'),
      T('ip3', 'Fundamental Rights, DPSP, Fundamental Duties'),
      T('ip4', 'Union executive: President, PM, Council of Ministers'),
      T('ip5', 'Parliament'),
      T('ip6', 'Supreme Court & judiciary'),
      T('ip7', 'Centre–state relations; emergency provisions'),
      T('ip8', 'Urban & rural local government (73rd/74th amendments)'),
      T('ip9', 'Election Commission, UPSC, NHRC, NCW, NCPCR, NITI Aayog'),
      T('ip10', 'Public policy, citizen charter, social audit, grievance redressal'),
      T('ip11', 'Lokpal, CVC, CIC'),
    ],
  },
  {
    id: 'ra', name: 'Rajasthan Political & Admin System', icon: '🏛️',
    topics: [
      T('ra1', 'Governor'),
      T('ra2', 'Chief Minister & Council of Ministers'),
      T('ra3', 'Rajasthan Legislative Assembly'),
      T('ra4', 'High Court, subordinate courts, Advocate General'),
      T('ra5', 'Chief Secretary & Secretariat; directorates'),
      T('ra6', 'Divisional Commissioner, Collector, SP, SDO, Tehsildar'),
      T('ra7', 'RPSC, State Election Commission, State Information Commission'),
      T('ra8', 'State Women Commission, Board of Revenue, Lokayukta'),
      T('ra9', 'Panchayati Raj & municipal administration'),
    ],
  },
  {
    id: 'ie', name: 'Economic Concepts & Indian Economy', icon: '📊',
    topics: [
      T('ie1', 'Growth vs development; sustainable development'),
      T('ie2', 'Measuring development: HDI & other indices'),
      T('ie3', 'Monetary & fiscal policy'),
      T('ie4', 'Latest Union Budget; resource mobilisation'),
      T('ie5', 'Fiscal federalism; Finance Commission'),
      T('ie6', 'Agriculture: reforms, challenges, govt initiatives'),
      T('ie7', 'Industry: growth, policy; LPG reforms'),
      T('ie8', 'Services; energy, transport, communication'),
      T('ie9', 'Skill development, employment programmes, social justice'),
    ],
  },
  {
    id: 're', name: 'Economy of Rajasthan', icon: '💹',
    topics: [
      T('re1', 'Macro overview (GSDP, sectors) & State Budget'),
      T('re2', 'Agriculture: status, issues, initiatives'),
      T('re3', 'Industry: status, policies, initiatives'),
      T('re4', 'Services sector'),
      T('re5', 'Infrastructure: energy, transport, communication'),
      T('re6', 'Rural development & State Finance Commission'),
      T('re7', 'Education & health services'),
      T('re8', 'Major welfare schemes of Rajasthan'),
    ],
  },
  {
    id: 'st', name: 'Science & Technology', icon: '🔬',
    topics: [
      T('st1', 'Everyday science'),
      T('st2', 'Computers & ICT'),
      T('st3', 'Defence & space technology (India)'),
      T('st4', 'Heredity, genetic engineering, biotech, nanotech'),
      T('st5', 'Human health, nutrition, diseases, public health programmes'),
      T('st6', 'Environment & ecology, impact assessment'),
      T('st7', 'Biodiversity & conservation of resources'),
      T('st8', 'Agriculture, horticulture, forestry, animal husbandry (Rajasthan)'),
      T('st9', 'S&T policies of India & Rajasthan'),
      T('st10', 'Recent advancements & Indian contributions'),
    ],
  },
  {
    id: 'rm', name: 'Reasoning & Maths', icon: '🧮',
    topics: [
      T('rm1', 'Statements: assumptions, arguments, conclusions, course of action'),
      T('rm2', 'Analytical & critical reasoning'),
      T('rm3', 'Number & letter series'),
      T('rm4', 'Coding–decoding'),
      T('rm5', 'Blood relations'),
      T('rm6', 'Direction sense'),
      T('rm7', 'Venn diagrams'),
      T('rm8', 'Ranking & seating arrangement; shapes'),
      T('rm9', 'Ratio, proportion & partnership'),
      T('rm10', 'Percentage, profit & loss'),
      T('rm11', 'Simple & compound interest'),
      T('rm12', 'Perimeter & area'),
      T('rm13', 'Data interpretation: tables, bar, line, pie charts'),
      T('rm14', 'Mean, median, mode'),
      T('rm15', 'Permutation, combination, probability'),
    ],
  },
  {
    id: 'ca', name: 'Current Affairs (Rajasthan focus)', icon: '📰',
    topics: [
      T('ca1', 'Persons, places & issues in news'),
      T('ca2', 'New welfare & development schemes'),
      T('ca3', 'Economic & political developments'),
      T('ca4', 'Sports & games'),
      T('ca5', 'Awards, books & authors'),
      T('ca6', 'Rajasthan Public Examination (Unfair Means) Act, 2022'),
    ],
  },
];

const EORO_SUBJECTS = [
  {
    id: 'e_rh', name: 'Rajasthan History, Art & Culture', icon: '🏰', note: 'Part A',
    topics: ['rh4', 'rh7', 'rh8', 'rh9', 'rh10', 'rh11', 'rh12', 'rh14', 'rh15', 'rh16', 'rh17']
      .map((id) => RAS_SUBJECTS[0].topics.find((x) => x.id === id))
      .concat([T('e_rh1', 'Cultural tourism')]),
  },
  {
    id: 'e_rg', name: 'Geography of Rajasthan', icon: '🏜️', note: 'Part A',
    topics: RAS_SUBJECTS[3].topics,
  },
  {
    id: 'e_ip', name: 'Indian Constitution & Polity', icon: '⚖️', note: 'Part A',
    topics: ['ip1', 'ip3', 'ip4', 'ip5', 'ip6', 'ip9'].map((id) => RAS_SUBJECTS[4].topics.find((x) => x.id === id)),
  },
  {
    id: 'e_ra', name: 'Rajasthan Political & Admin System', icon: '🏛️', note: 'Part A',
    topics: RAS_SUBJECTS[5].topics,
  },
  {
    id: 'e_pg', name: 'Public Policy, Rights & Governance', icon: '📋', note: 'Part A',
    topics: [
      T('e_pg1', 'Policy implementation in Rajasthan'),
      T('e_pg2', 'Legal rights, citizen charter'),
      T('e_pg3', 'Transparency & accountability'),
      T('e_pg4', 'Rajasthan Public Service Guarantee Act, 2011'),
    ],
  },
  {
    id: 'e_ca', name: 'Current Affairs', icon: '📰', note: 'Part A',
    topics: [
      T('ca1', 'Persons, places & issues in news'),
      T('e_ca1', 'National & international events'),
      T('ca4', 'Sports & games'),
    ],
  },
  {
    id: 'e_ma', name: 'Rajasthan Municipalities Act, 2009', icon: '🏙️', note: 'Part B',
    topics: [
      T('e_ma1', 'Constitution & types of municipalities'),
      T('e_ma2', 'Composition, elections, chairperson & members'),
      T('e_ma3', 'Powers & functions of municipalities'),
      T('e_ma4', 'Committees & ward committees'),
      T('e_ma5', 'Municipal officers & staff'),
      T('e_ma6', 'Municipal property'),
      T('e_ma7', 'Municipal fund, budget & accounts'),
      T('e_ma8', 'Revenue & taxation'),
      T('e_ma9', 'Town planning, land use & building control'),
      T('e_ma10', 'Public health, sanitation & nuisances'),
      T('e_ma11', 'State government control'),
      T('e_ma12', 'Offences, penalties, prosecutions & suits'),
    ],
  },
  {
    id: 'e_mr', name: 'Municipal Rules', icon: '📘', note: 'Part B',
    topics: [
      T('e_mr1', 'Purchase of Goods & Contracts Rules, 1974'),
      T('e_mr2', 'Conduct of Business Rules, 2009'),
      T('e_mr3', 'Powers, Duties & Functions of Committees Rules, 2009'),
    ],
  },
  {
    id: 'e_us', name: 'Urban Schemes', icon: '🏗️', note: 'Part B',
    topics: [
      T('e_us1', 'Swachh Bharat Mission (Urban)'),
      T('e_us2', 'PM Awas Yojana (Urban)'),
      T('e_us3', 'AMRUT'),
      T('e_us4', 'DAY-NULM (urban livelihood)'),
      T('e_us5', 'Smart Cities Mission'),
      T('e_us6', 'State urban employment & food schemes'),
      T('e_us7', 'E-governance in urban local bodies'),
    ],
  },
];

export const EXAMS = [
  {
    key: 'ras', name: 'RAS Pre',
    info: '150 MCQs · 200 marks · 3 hrs · ⅓ negative · syllabus revised 09-01-2026',
    syllabusUrl: 'https://rpsc.rajasthan.gov.in/',
    subjects: RAS_SUBJECTS,
  },
  {
    key: 'eoro', name: 'EO / RO',
    info: '120 MCQs · 120 marks · 2 hrs · ⅓ negative · Part A GK (80) + Part B Municipal (40)',
    syllabusUrl: 'https://rpsc.rajasthan.gov.in/',
    caution: 'Topic list compiled from coaching sites — check against the official RPSC syllabus.',
    subjects: EORO_SUBJECTS,
  },
];

/** Every topic id that belongs to an exam (custom topics included). */
export function examTopicIds(exam, custom) {
  const ids = new Set();
  exam.subjects.forEach((sub) => {
    sub.topics.forEach((t) => ids.add(t.id));
    (custom[`${exam.key}:${sub.id}`] || []).forEach((t) => ids.add(t.id));
  });
  return [...ids];
}
