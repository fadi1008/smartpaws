export const mockNotifications = [
  { id: 1, type: "signalement", text: "Nouveau signalement à La Marsa", time: "Il y a 5 min", read: false },
  { id: 2, type: "facture", text: "Facture urgente #156 en attente", time: "Il y a 30 min", read: false },
  { id: 3, type: "match", text: "Nouveau match : Luna vous correspond !", time: "Il y a 1h", read: false },
  { id: 4, type: "reclamation", text: "Réclamation #12 reçue", time: "Il y a 2h", read: true },
  { id: 5, type: "adoption", text: "Adoption validée pour Rex", time: "Il y a 3h", read: true },
];

export const mockVeterinaires = [
  { id: 1, name: "Dr. Sami Trabelsi", ville: "Tunis", specialite: "Chirurgie", phone: "+216 71 234 567", adresse: "12 Rue de la Liberté, Tunis" },
  { id: 2, name: "Dr. Amira Hamdi", ville: "Sousse", specialite: "Dermatologie", phone: "+216 73 456 789", adresse: "45 Ave Bourguiba, Sousse" },
  { id: 3, name: "Dr. Karim Jebali", ville: "Sfax", specialite: "Urgences", phone: "+216 74 567 890", adresse: "8 Rue de l'Hôpital, Sfax" },
  { id: 4, name: "Dr. Leila Mansouri", ville: "Bizerte", specialite: "Vaccination", phone: "+216 72 345 678", adresse: "22 Ave de la République, Bizerte" },
];

export const mockAssociations = [
  { id: 1, name: "SPA Tunisie", ville: "Tunis", description: "Protection et adoption d'animaux abandonnés", members: 120 },
  { id: 2, name: "Pattes d'Or", ville: "Sousse", description: "Association de sauvetage et soin des animaux errants", members: 65 },
  { id: 3, name: "Refuge El Manar", ville: "Tunis", description: "Refuge pour chiens et chats abandonnés", members: 45 },
  { id: 4, name: "AnimalCare Sfax", ville: "Sfax", description: "Soins vétérinaires gratuits pour animaux errants", members: 30 },
];

export const mockFactures = [
  { id: 1, animal: "Luna", type: "Vaccination", montant: 85, urgence: "normal", statut: "payée", date: "25/02/2026" },
  { id: 2, animal: "Rex", type: "Chirurgie", montant: 450, urgence: "urgent", statut: "en attente", date: "26/02/2026" },
  { id: 3, animal: "Mimi", type: "Consultation", montant: 45, urgence: "normal", statut: "payée", date: "24/02/2026" },
  { id: 4, animal: "Oscar", type: "Soins intensifs", montant: 320, urgence: "critique", statut: "en attente", date: "27/02/2026" },
  { id: 5, animal: "Nala", type: "Stérilisation", montant: 150, urgence: "normal", statut: "validée", date: "23/02/2026" },
];

export const mockReclamations = [
  { id: 1, auteur: "Sarah M.", type: "Maltraitance", description: "Animal maltraité observé au marché", statut: "en cours", date: "27/02/2026" },
  { id: 2, auteur: "Youssef K.", type: "Signalement incorrect", description: "L'animal signalé n'est pas en danger", statut: "traité", date: "26/02/2026" },
  { id: 3, auteur: "Fatma B.", type: "Problème adoption", description: "Adoption annulée sans raison", statut: "en attente", date: "25/02/2026" },
];

export const mockSuggestions = [
  { id: 1, name: "Luna", species: "Chat", age: "2 ans", location: "Tunis", score: 95, image: "" },
  { id: 2, name: "Nala", species: "Chat", age: "4 ans", location: "Nabeul", score: 87, image: "" },
  { id: 3, name: "Oscar", species: "Chien", age: "1 an", location: "Bizerte", score: 72, image: "" },
];

export const mockAnimals = [
  {
    id: 1,
    name: "Luna",
    species: "Chat",
    age: "2 ans",
    sex: "Femelle",
    size: "Petit",
    location: "Tunis",
    description: "Chatte douce et affectueuse, adore les caresses et les jeux interactifs. Idéale pour une famille.",
    score: 95,
  },
  {
    id: 2,
    name: "Rex",
    species: "Chien",
    age: "3 ans",
    sex: "Mâle",
    size: "Grand",
    location: "Sousse",
    description: "Chien loyal et protecteur, excellent avec les enfants. Nécessite des promenades régulières.",
    score: 72,
  },
  {
    id: 3,
    name: "Mimi",
    species: "Chat",
    age: "6 mois",
    sex: "Femelle",
    size: "Petit",
    location: "Sfax",
    description: "Chaton joueur et curieux, plein d'énergie. Parfait pour un environnement dynamique.",
    score: 87,
  },
  {
    id: 4,
    name: "Oscar",
    species: "Chien",
    age: "1 an",
    sex: "Mâle",
    size: "Moyen",
    location: "Bizerte",
    description: "Jeune chien énergique et sociable. Aime jouer et se faire de nouveaux amis.",
    score: 65,
  },
  {
    id: 5,
    name: "Nala",
    species: "Chat",
    age: "4 ans",
    sex: "Femelle",
    size: "Moyen",
    location: "Nabeul",
    description: "Chatte calme et indépendante, très intelligente. Préfère un environnement tranquille.",
    score: 80,
  },
];

export const mockSignalements = [
  { id: 1, espece: "Chat", etat: "Blessé", lieu: "Tunis, La Marsa", date: "27/02/2026", status: "Signalé", description: "Chat blessé à la patte arrière trouvé près du marché" },
  { id: 2, espece: "Chien", etat: "Abandonné", lieu: "Sousse Centre", date: "26/02/2026", status: "Assigné", description: "Chien abandonné attaché à un poteau", assignedTo: "Sarah Mansouri" },
  { id: 3, espece: "Chat", etat: "Affamé", lieu: "Sfax Ville", date: "25/02/2026", status: "En cours", description: "Groupe de chatons affamés dans un terrain vague", assignedTo: "Ahmed Ben Ali" },
  { id: 4, espece: "Chien", etat: "En danger", lieu: "Bizerte", date: "24/02/2026", status: "Clôturé", description: "Chien secouru et placé en refuge" },
];
