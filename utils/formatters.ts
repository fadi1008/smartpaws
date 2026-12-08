/**
 * Date & Currency Utilities for Backend Integration
 * Handles ISO 8601 parsing, decimal precision, and localized formatting
 */

/**
 * Parse ISO 8601 date string from backend
 */
export const parseISO = (dateString: string): Date => {
  return new Date(dateString);
};

/**
 * Format date to user locale (French - Tunisia)
 * @param date Date object or ISO string
 * @returns Formatted date string (e.g., "24/03/2026")
 */
export const formatDate = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('fr-TN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
};

/**
 * Format date with time to user locale
 * @param date Date object or ISO string
 * @returns Formatted datetime string (e.g., "24/03/2026 14:09")
 */
export const formatDateTime = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('fr-TN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Get relative time string
 * @param date Date object or ISO string
 * @returns Relative time (e.g., "Il y a 5 min", "Demain")
 */
export const getRelativeTime = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "À l'instant";
  if (diffMins < 60) return `Il y a ${diffMins} min`;
  if (diffHours < 24) return `Il y a ${diffHours}h`;
  if (diffDays < 7) return `Il y a ${diffDays}j`;
  
  return formatDate(d);
};

/**
 * Format currency value to Tunisian Dinar (TND)
 * Handles Decimal precision from backend
 * @param value Numeric value (number or string)
 * @param decimals Decimal places (default 2)
 * @returns Formatted string (e.g., "100,50 TND")
 */
export const formatCurrency = (
  value: number | string,
  decimals: number = 2
): string => {
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  return new Intl.NumberFormat('fr-TN', {
    style: 'currency',
    currency: 'TND',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(numValue);
};

/**
 * Ensure decimal precision (2 places) for API submission
 * Prevents floating point errors
 * @param value Numeric value
 * @returns Fixed decimal string with exactly 2 places
 */
export const toDecimal2 = (value: number | string): string => {
  const numValue = typeof value === 'string' ? parseFloat(value) : value;
  return parseFloat(numValue.toFixed(2)).toString();
};

/**
 * Format animal species for display
 */
export const formatSpecies = (species: string): string => {
  const speciesMap: Record<string, string> = {
    Chat: '🐱 Chat',
    Chien: '🐕 Chien',
    Oiseau: '🐦 Oiseau',
    Lapin: '🐰 Lapin',
    Hamster: '🐹 Hamster',
    Autre: '🐾 Autre',
  };
  return speciesMap[species] || species;
};

/**
 * Format animal sex for display
 */
export const formatSex = (sex: string): string => {
  return sex === 'Male' ? '♂️ Mâle' : '♀️ Femelle';
};

/**
 * Format animal size for display
 */
export const formatSize = (size: string): string => {
  const sizeMap: Record<string, string> = {
    Petit: '🐁 Petit',
    Moyen: '🐕 Moyen',
    Grand: '🦁 Grand',
  };
  return sizeMap[size] || size;
};

/**
 * Format facture status with styling info
 */
export const formatFactureStatus = (status: string): { label: string; color: string } => {
  const statusMap: Record<string, { label: string; color: string }> = {
    'En attente': { label: 'En attente', color: '#FFA500' },     // Orange
    'Payée': { label: 'Payée', color: '#4CAF50' },               // Green
    'Annulée': { label: 'Annulée', color: '#F44336' },           // Red
  };
  return statusMap[status] || { label: status, color: '#666' };
};

/**
 * Format signalement status
 */
export const formatSignalementStatus = (status: string): { label: string; color: string } => {
  const statusMap: Record<string, { label: string; color: string }> = {
    'En attente': { label: 'En attente', color: '#FFA500' },
    'Assignée': { label: 'Assignée', color: '#2196F3' },
    'Traitée': { label: 'Traitée', color: '#4CAF50' },
    'Fermée': { label: 'Fermée', color: '#757575' },
  };
  return statusMap[status] || { label: status, color: '#666' };
};

/**
 * Format reclamation status
 */
export const formatReclamationStatus = (status: string): { label: string; color: string } => {
  const statusMap: Record<string, { label: string; color: string }> = {
    'En attente': { label: 'En attente', color: '#FFA500' },
    'En cours': { label: 'En cours', color: '#2196F3' },
    'Résolue': { label: 'Résolue', color: '#4CAF50' },
    'Fermée': { label: 'Fermée', color: '#757575' },
  };
  return statusMap[status] || { label: status, color: '#666' };
};

/**
 * Format severity level
 */
export const formatSeverity = (severity: string): { label: string; color: string } => {
  const severityMap: Record<string, { label: string; color: string }> = {
    'Basse': { label: 'Basse', color: '#4CAF50' },
    'Moyenne': { label: 'Moyenne', color: '#FFA500' },
    'Haute': { label: 'Haute', color: '#F44336' },
  };
  return severityMap[severity] || { label: severity, color: '#666' };
};

/**
 * Format priority level
 */
export const formatPriority = (priority: string): { label: string; color: string } => {
  const priorityMap: Record<string, { label: string; color: string }> = {
    'Basse': { label: 'Basse', color: '#4CAF50' },
    'Normale': { label: 'Normale', color: '#FFA500' },
    'Haute': { label: 'Haute', color: '#F44336' },
  };
  return priorityMap[priority] || { label: priority, color: '#666' };
};
