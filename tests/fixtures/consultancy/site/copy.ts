import { translations } from '../platform/localization/translations';
import { isIndexable, paths } from './indexing';

export const messages = {
  en: {
    skip: 'Skip to content',
    languages: 'Language',
    homeTitle: 'Workshop planning',
    homeDescription:
      'Plan a team workshop with Fieldwork. We help you choose a question, design exercises and agree on the next step.',
    headline: 'What should your team decide together?',
    offer:
      'Bring one decision to a planning call. We’ll design a workshop around it and send you an agenda with timings, exercises and a list of materials.',
    cta: 'Plan a workshop',
    enquiryTitle: 'Tell us about your workshop',
    enquiryDescription:
      'Ask Fieldwork to plan a team workshop. Tell us who is coming and what the group needs to decide.',
    demo: 'Both fields are required. This is a local demo. Use fictional details.',
    email: 'Email',
    message: 'Message',
    hint: 'Who is coming and what do you need to decide?',
    recovery:
      'If your enquiry is rejected, go back and correct it. If you see no clear reply, check with the demo operator before sending again.',
    submit: 'Send enquiry',
    emailError: 'Check the email address or use a different one.',
    messageError: 'Please revise your workshop description.',
    pending: 'Sending your enquiry…',
    accepted: 'Your enquiry was accepted.',
    reference: 'Keep this reference for your records.',
    rejected: 'Your enquiry was rejected. Check your entries or contact the demo operator.',
    rateLimited: 'Please wait at least 15 seconds before sending again.',
    uncertain:
      'We can’t confirm receipt. Check with the demo operator before sending again to avoid duplicates.',
  },
  de: {
    skip: 'Zum Inhalt',
    languages: 'Sprache',
    homeTitle: 'Workshop-Planung',
    homeDescription:
      'Planen Sie mit Fieldwork einen Teamworkshop. Gemeinsam legen wir die Fragestellung, passende Übungen und die nächsten Schritte fest.',
    headline: 'Was soll Ihr Team gemeinsam entscheiden?',
    offer:
      'Bringen Sie eine konkrete Frage zum Planungsgespräch mit. Wir konzipieren dazu einen Workshop und schicken Ihnen einen Ablaufplan mit Zeitangaben, Übungen und Materialliste.',
    cta: 'Workshop planen',
    enquiryTitle: 'Erzählen Sie uns von Ihrem Workshop',
    enquiryDescription:
      'Fragen Sie Fieldwork nach einem Workshop für Ihr Team. Wer nimmt teil und was soll die Gruppe entscheiden?',
    demo: 'Beide Felder sind Pflichtfelder. Bitte verwenden Sie für diese lokale Demo nur erfundene Angaben.',
    email: 'E-Mail-Adresse',
    message: 'Nachricht',
    hint: 'Wer nimmt teil und was möchten Sie entscheiden?',
    recovery:
      'Bei einer Ablehnung gehen Sie zurück und korrigieren Sie Ihre Angaben. Bleibt die Antwort unklar, fragen Sie vor dem erneuten Senden beim Demo-Team nach.',
    submit: 'Anfrage senden',
    emailError: 'Prüfen Sie die E-Mail-Adresse oder verwenden Sie eine andere.',
    messageError: 'Bitte überarbeiten Sie die Beschreibung Ihres Workshops.',
    pending: 'Ihre Anfrage wird gesendet…',
    accepted: 'Ihre Anfrage wurde angenommen.',
    reference: 'Bitte bewahren Sie diese Referenznummer auf.',
    rejected: 'Ihre Anfrage wurde abgelehnt. Prüfen Sie Ihre Angaben oder kontaktieren Sie das Demo-Team.',
    rateLimited: 'Bitte warten Sie mindestens 15 Sekunden, bevor Sie die Anfrage erneut senden.',
    uncertain:
      'Wir können den Eingang nicht bestätigen. Fragen Sie vor dem erneuten Senden beim Demo-Team nach, um eine doppelte Anfrage zu vermeiden.',
  },
};

export const pages = translations({
  locales: {
    en: { language: 'en-GB', name: 'English' },
    de: { language: 'de-DE', name: 'Deutsch' },
  },
  fallback: 'en',
  paths,
  isIndexable,
  messages,
  required: [
    'skip',
    'languages',
    'homeTitle',
    'homeDescription',
    'headline',
    'offer',
    'cta',
    'enquiryTitle',
    'enquiryDescription',
    'demo',
    'email',
    'message',
    'hint',
    'recovery',
    'submit',
    'emailError',
    'messageError',
    'pending',
    'accepted',
    'reference',
    'rejected',
    'rateLimited',
    'uncertain',
  ],
});
