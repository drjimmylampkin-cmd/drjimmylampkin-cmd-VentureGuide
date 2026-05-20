import { useState, useCallback } from "react";

type Locale = "en" | "es" | "fr";

const translations: Record<Locale, Record<string, string>> = {
  en: {
    "app.title": "VentureGuide",
    "app.tagline": "Launch your business with confidence",
    "nav.home": "Home",
    "nav.formation": "Formation",
    "nav.resources": "Resources",
    "nav.funding": "Funding",
    "nav.compliance": "Compliance",
    "nav.documents": "Documents",
    "nav.pricing": "Pricing",
    "nav.dashboard": "Dashboard",
    "nav.login": "Log In",
    "nav.register": "Sign Up",
    "auth.loginTitle": "Welcome back",
    "auth.registerTitle": "Create your account",
    "auth.forgotPassword": "Forgot password?",
    "error.generic": "Something went wrong",
    "error.notFound": "Page not found",
    "error.unauthorized": "Please log in to continue",
  },
  es: {
    "app.title": "VentureGuide",
    "app.tagline": "Lanza tu negocio con confianza",
    "nav.home": "Inicio",
    "nav.formation": "Formacion",
    "nav.resources": "Recursos",
    "nav.funding": "Financiamiento",
    "nav.compliance": "Cumplimiento",
    "nav.documents": "Documentos",
    "nav.pricing": "Precios",
    "nav.dashboard": "Panel",
    "nav.login": "Iniciar sesion",
    "nav.register": "Registrarse",
    "auth.loginTitle": "Bienvenido de nuevo",
    "auth.registerTitle": "Crea tu cuenta",
    "auth.forgotPassword": "Olvidaste tu contrasena?",
    "error.generic": "Algo salio mal",
    "error.notFound": "Pagina no encontrada",
    "error.unauthorized": "Inicia sesion para continuar",
  },
  fr: {
    "app.title": "VentureGuide",
    "app.tagline": "Lancez votre entreprise en toute confiance",
    "nav.home": "Accueil",
    "nav.formation": "Formation",
    "nav.resources": "Ressources",
    "nav.funding": "Financement",
    "nav.compliance": "Conformite",
    "nav.documents": "Documents",
    "nav.pricing": "Tarifs",
    "nav.dashboard": "Tableau de bord",
    "nav.login": "Connexion",
    "nav.register": "Inscription",
    "auth.loginTitle": "Bienvenue",
    "auth.registerTitle": "Creez votre compte",
    "auth.forgotPassword": "Mot de passe oublie?",
    "error.generic": "Une erreur est survenue",
    "error.notFound": "Page introuvable",
    "error.unauthorized": "Veuillez vous connecter",
  },
};

let currentLocale: Locale = "en";

export function getLocale(): Locale {
  return currentLocale;
}

export function setLocale(locale: Locale): void {
  currentLocale = locale;
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

export function t(key: string, params?: Record<string, string>): string {
  let value = translations[currentLocale]?.[key] ?? translations.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      value = value.replace(`{{${k}}}`, v);
    }
  }
  return value;
}

export function useI18n() {
  const [locale, setLocaleState] = useState<Locale>(currentLocale);

  const changeLocale = useCallback((newLocale: Locale) => {
    setLocale(newLocale);
    setLocaleState(newLocale);
  }, []);

  return { locale, changeLocale, t };
}

export const SUPPORTED_LOCALES: { code: Locale; label: string }[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Espanol" },
  { code: "fr", label: "Francais" },
];
