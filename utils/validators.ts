
// Validateurs pour les formulaires
export const validators = {
  email: (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  phone: (phone: string) => {
    const phoneRegex = /^(\+\d{1,3}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,9}$/;
    return phoneRegex.test(phone);
  },

  password: (password: string) => {
    return password.length >= 6;
  },

  required: (value: string) => {
    return value && value.trim().length > 0;
  },

  minLength: (value: string, min: number) => {
    return value.length >= min;
  },

  maxLength: (value: string, max: number) => {
    return value.length <= max;
  },

  url: (url: string) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  },
};

// Exports nommés pour compatibilité avec les imports des écrans d'authentification
export function validateEmail(email: string): boolean {
  return validators.email(email);
}

export function validatePassword(password: string): { valid: boolean; message?: string } {
  if (!password || password.length < 8) {
    return { valid: false, message: 'Le mot de passe doit contenir au moins 8 caractères.' };
  }
  if (!/\d/.test(password)) {
    return { valid: false, message: 'Le mot de passe doit contenir au moins un chiffre.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Le mot de passe doit contenir au moins une majuscule.' };
  }
  return { valid: true };
}

export function validateName(name: string): { valid: boolean; message?: string } {
  if (!name || name.trim().length < 2) {
    return { valid: false, message: 'Le nom doit contenir au moins 2 caractères.' };
  }
  if (name.length > 255) {
    return { valid: false, message: 'Le nom ne peut pas dépasser 255 caractères.' };
  }
  return { valid: true };
}

export function getPasswordRequirements(password: string) {
  return {
    minLength: password.length >= 8,
    hasDigit: /\d/.test(password),
    hasUppercase: /[A-Z]/.test(password),
  };
}

export const validateForm = (data: any, schema: any) => {
  const errors: any = {};

  for (const [key, rules] of Object.entries(schema)) {
    const value = data[key];

    if ((rules as any).required && !validators.required(value)) {
      errors[key] = `${key} est obligatoire`;
    }

    if ((rules as any).email && value && !validators.email(value)) {
      errors[key] = "Email invalide";
    }

    if ((rules as any).phone && value && !validators.phone(value)) {
      errors[key] = "Téléphone invalide";
    }

    if ((rules as any).minLength && value && !validators.minLength(value, (rules as any).minLength)) {
      errors[key] = `Minimum ${(rules as any).minLength} caractères`;
    }
  }

  return errors;
};
