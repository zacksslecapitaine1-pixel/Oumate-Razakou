// Données des projets (16 dépôts publics). Pour changer un statut : modifier `status` ('done' | 'wip').
export const GH = 'https://github.com/zacksslecapitaine1-pixel';
export const GH_PAGES = 'https://zacksslecapitaine1-pixel.github.io';

export const CONTACT = {
  email: 'zacksslecapitaine.1@gmail.com',
  phone: '+228 92 10 19 69',
  phoneRaw: '+22892101969',
  whatsapp: 'https://wa.me/22892101969',
  linkedin: 'https://www.linkedin.com/in/zackss-oumate-338a2326a',
  github: GH,
  services: 'https://dev-zak.netlify.app',
};

// kind : type de bâtiment dans le monde 3D
export const PROJECTS = [
  {
    id: 'maison-bahnel', name: 'Maison Bahnel', featured: 1, status: 'done', kind: 'spa',
    preview: 'maison-bahnel', repo: 'maison-bahnel', demo: 'https://maison-bahnel.com',
    tags: ['React', 'Vite', 'Three.js', 'WhatsApp'],
    fr: 'Site premium d’un spa à Lomé : hero 3D en particules dorées et réservation en plusieurs étapes via WhatsApp.',
    en: 'Premium website for a spa in Lomé: a 3D gold-particle hero and a multi-step booking flow through WhatsApp.',
  },
  {
    id: 'bahnel-beauty', name: 'Bahnel Beauty Institute', featured: 2, status: 'done', kind: 'salon',
    preview: 'bahnel-beauty', repo: 'bahnel-beauty', demo: GH_PAGES + '/bahnel-beauty/',
    tags: ['React', 'Tailwind', 'Supabase', 'Recharts'],
    fr: 'Application de gestion d’un institut de beauté : rendez-vous, clients, prestations, stock, ventes, finances et rapports.',
    en: 'Management app for a beauty institute: appointments, clients, services, stock, sales, finances and reports.',
  },
  {
    id: 'kantara', name: 'Kantara', featured: 3, status: 'done', kind: 'kanban',
    preview: 'kantara', repo: 'kantara', demo: GH_PAGES + '/kantara/',
    tags: ['JavaScript', 'Supabase', 'Kanban'],
    fr: 'Logiciel de gestion de projets : tableau Kanban, jalons, clients, équipe, documents, recherche globale et export CSV.',
    en: 'Project management software: Kanban board, milestones, clients, team, documents, global search and CSV export.',
  },
  {
    id: 'hotel-majeste', name: 'Hôtel Résidence Majesté', featured: 4, status: 'done', kind: 'hotel',
    preview: 'hotel-majeste', repo: 'hotel-majeste', demo: GH_PAGES + '/hotel-majeste/',
    tags: ['HTML', 'CSS', 'JavaScript', 'SEO'],
    fr: 'Site vitrine d’un hôtel d’Adidogomé : chambres, restaurant, événements et réservation par chatbot.',
    en: 'Showcase website for a hotel in Adidogomé: rooms, restaurant, events and chatbot-based booking.',
  },
  {
    id: 'carte-reseau-3d', name: 'Carte réseau 3D', featured: 5, status: 'done', kind: 'nic',
    preview: 'carte-reseau-3d', repo: 'carte-reseau-3d', demo: null,
    tags: ['Three.js', 'JavaScript', 'Hors ligne'],
    fr: 'Explorateur 3D interactif d’une carte réseau : clic sur chaque pièce, visite guidée et vue éclatée, utilisable hors ligne.',
    en: 'Interactive 3D explorer of a network card: click each part, guided tour and exploded view, works offline.',
  },
  {
    id: 'carte-graphique', name: 'Carte graphique 3D', featured: 6, status: 'done', kind: 'gpu',
    preview: 'carte-graphique', repo: 'carte-graphique', demo: null,
    tags: ['Three.js', 'PWA', 'Hors ligne'],
    fr: 'Carte graphique 3D décomposable : 11 pièces expliquées et mode « flux de données » pas à pas.',
    en: 'Explodable 3D graphics card: 11 explained parts and a step-by-step “data flow” mode.',
  },
  {
    id: 'klb-studio', name: 'KLB Studio', featured: 7, status: 'done', kind: 'studio',
    preview: 'klb-studio', repo: 'klb-studio', demo: GH_PAGES + '/klb-studio/',
    tags: ['HTML', 'CSS', 'JavaScript'],
    fr: 'Site portfolio d’un vidéaste et photographe : services, galerie, blog et réservation.',
    en: 'Portfolio website for a videographer and photographer: services, gallery, blog and booking.',
  },
  {
    id: 'elc-site', name: 'English Language Center', featured: 8, status: 'done', kind: 'school',
    preview: 'elc-site', repo: 'elc-site', demo: GH_PAGES + '/elc-site/',
    tags: ['HTML', 'CSS', 'JavaScript'],
    fr: 'Site d’un centre de langues à Lomé : cours d’anglais, programme EI3MONTHS et préparation au TOEFL.',
    en: 'Website for a language centre in Lomé: English courses, the EI3MONTHS programme and TOEFL preparation.',
  },
  // --- visibles dans le monde 3D et sur GitHub ---
  {
    id: 'marguo-city', name: 'Hôtel Marguo City', status: 'done', kind: 'hotel2',
    preview: 'marguo-city', repo: 'marguo-city', demo: GH_PAGES + '/marguo-city/',
    tags: ['HTML', 'Three.js', 'SEO'],
    fr: 'Site d’un hôtel-bar-restaurant à Lomé avec animation 3D et réservation par chatbot.',
    en: 'Website for a hotel-bar-restaurant in Lomé with a 3D animation and chatbot booking.',
  },
  {
    id: 'mesure-de--l-informatique-', name: 'Mesures de l’informatique', status: 'done', kind: 'bits',
    preview: 'mesure-de--l-informatique', repo: 'mesure-de--l-informatique-', demo: null,
    tags: ['Three.js', 'PWA', 'Hors ligne'],
    fr: 'Quatre scènes 3D pour comprendre les unités : stockage, débit, fréquence et pixels, avec petits calculateurs.',
    en: 'Four 3D scenes to understand units: storage, throughput, frequency and pixels, with small calculators.',
  },
  {
    id: 'dev.zak', name: 'Dev.zak', status: 'done', kind: 'monolith',
    preview: 'dev.zak', repo: 'dev.zak', demo: 'https://dev-zak.netlify.app',
    tags: ['HTML', 'SEO', 'Netlify'],
    fr: 'Site de ma marque de services : sites web, boutiques, logiciels de gestion, applications, agents IA et automatisation.',
    en: 'Website of my services brand: websites, online shops, business software, apps, AI agents and automation.',
  },
  {
    id: 'ceec', name: 'CEEC Jérusalem’s Blessing', status: 'done', kind: 'church',
    preview: 'ceec', repo: 'ceec', demo: GH_PAGES + '/ceec/',
    tags: ['React', 'TypeScript', 'Tailwind'],
    fr: 'Site d’une église : services, rendez-vous, veille, taxi et fondation.',
    en: 'Website for a church: services, appointments, vigil, taxi and foundation pages.',
  },
  {
    id: 'petition', name: 'Pétition de classe', status: 'done', kind: 'agora',
    preview: 'petition', repo: 'petition', demo: null,
    tags: ['React', 'Supabase', 'Framer Motion'],
    fr: 'Projet étudiant : pétition en ligne avec parcours animé, signature dessinée et un seul vote par personne.',
    en: 'Student project: an online petition with an animated flow, hand-drawn signature and one vote per person.',
  },
  {
    id: 'boutique-', name: 'Mano-shop', status: 'wip', kind: 'shop',
    preview: 'boutique', repo: 'boutique-', demo: GH_PAGES + '/boutique-/',
    tags: ['React', 'TypeScript', 'Tailwind'],
    fr: 'Boutique en ligne de linge et décoration : catalogue, fiches produit, panier et commande.',
    en: 'Online shop for linen and home decor: catalogue, product pages, cart and checkout.',
  },
  {
    id: 'base-de-donne', name: 'CRM Pro', status: 'wip', kind: 'db',
    preview: 'base-de-donne', repo: 'base-de-donne', demo: GH_PAGES + '/base-de-donne/',
    tags: ['JavaScript', 'Supabase'],
    fr: 'CRM léger : pipeline commercial, types de clients, devis et suivi des projets.',
    en: 'Lightweight CRM: sales pipeline, client types, quotes and project tracking.',
  },
  {
    id: 'tableau-de-bord-auto-ecole-', name: 'Tableau de bord auto-école', status: 'wip', kind: 'drive',
    preview: 'tableau-de-bord-auto-ecole', repo: 'tableau-de-bord-auto-ecole-', demo: GH_PAGES + '/tableau-de-bord-auto-ecole-/',
    tags: ['JavaScript', 'Supabase'],
    fr: 'Gestion d’auto-école : inscriptions, élèves, planning, examens, paiements et alertes.',
    en: 'Driving-school management: enrolments, students, schedule, exams, payments and alerts.',
  },
];

export const repoUrl = (p) => `${GH}/${p.repo}`;
export const previewUrl = (p) => `assets/projects/${p.preview}.webp`;
export const FEATURED = PROJECTS.filter((p) => p.featured).sort((a, b) => a.featured - b.featured);
