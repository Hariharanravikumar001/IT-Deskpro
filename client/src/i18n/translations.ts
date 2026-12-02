import type { SupportedLocale } from '@shared/types';

export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
  hi: 'हिन्दी',
  ta: 'தமிழ்',
};

export interface PortalCopy {
  submitRequest: string;
  searchKb: string;
  virtualAssistant: string;
  askPlaceholder: string;
  send: string;
  submitBtn: string;
  serviceCatalog: string;
  myRecentTickets: string;
}

export const PORTAL_COPY: Record<SupportedLocale, PortalCopy> = {
  en: {
    submitRequest: 'Submit IT Support Request',
    searchKb: 'Search Knowledge Base',
    virtualAssistant: 'IT Virtual Assistant',
    askPlaceholder: 'Ask about ticket status, VPN, software, or appointments...',
    send: 'Ask Assistant',
    submitBtn: 'Submit Request',
    serviceCatalog: 'IT Service Catalog',
    myRecentTickets: 'My Recent Tickets',
  },
  es: {
    submitRequest: 'Enviar Solicitud de Soporte TI',
    searchKb: 'Buscar Base de Conocimiento',
    virtualAssistant: 'Asistente Virtual de TI',
    askPlaceholder: 'Consulta el estado de tu ticket, VPN o citas...',
    send: 'Consultar',
    submitBtn: 'Enviar Solicitud',
    serviceCatalog: 'Catálogo de Servicios TI',
    myRecentTickets: 'Mis Tickets Recientes',
  },
  fr: {
    submitRequest: 'Soumettre une Demande IT',
    searchKb: 'Rechercher dans la Base de Connaissances',
    virtualAssistant: 'Assistant Virtuel IT',
    askPlaceholder: 'Posez une question sur vos tickets, VPN ou rendez-vous...',
    send: 'Demander',
    submitBtn: 'Envoyer la Demande',
    serviceCatalog: 'Catalogue de Services IT',
    myRecentTickets: 'Mes Tickets Récents',
  },
  de: {
    submitRequest: 'IT-Support-Anfrage Senden',
    searchKb: 'Wissensdatenbank Durchsuchen',
    virtualAssistant: 'Virtueller IT-Assistent',
    askPlaceholder: 'Fragen Sie nach Ticketstatus, VPN oder Terminen...',
    send: 'Fragen',
    submitBtn: 'Anfrage Senden',
    serviceCatalog: 'IT-Servicekatalog',
    myRecentTickets: 'Meine Aktuellen Tickets',
  },
  hi: {
    submitRequest: 'आईटी सहायता अनुरोध सबमिट करें',
    searchKb: 'ज्ञानकोष खोजें',
    virtualAssistant: 'आईटी वर्चुअल असिस्टेंट',
    askPlaceholder: 'टिकट स्थिति, वीपीएन या अपॉइंटमेंट के बारे में पूछें...',
    send: 'पूछें',
    submitBtn: 'अनुरोध भेजें',
    serviceCatalog: 'आईटी सेवा कैटलॉग',
    myRecentTickets: 'मेरे हाल के टिकट',
  },
  ta: {
    submitRequest: 'IT உதவி கோரிக்கையை சமர்ப்பிக்கவும்',
    searchKb: 'அறிவுத் தளத்தில் தேடவும்',
    virtualAssistant: 'IT மெய்நிகர் உதவியாளர்',
    askPlaceholder: 'டிக்கெட் நிலை, VPN அல்லது சந்திப்புகள் பற்றி கேளுங்கள்...',
    send: 'கேட்கவும்',
    submitBtn: 'சமர்ப்பிக்கவும்',
    serviceCatalog: 'IT சேவை பட்டியல்',
    myRecentTickets: 'எனது சமீபத்திய டிக்கெட்டுகள்',
  },
};
