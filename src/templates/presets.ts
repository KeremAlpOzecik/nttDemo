import type { AppBlueprint } from '../types/studio';
import { PIPE_SALES_BLUEPRINT } from './pipeSalesPreset';
import { SAP_PORTAL_BLUEPRINT } from './sapPortalPoc';
import { FIELD_SERVICE_BLUEPRINT } from './fieldServicePoc';
import { CONSUMER_COFFEE_BLUEPRINT } from './consumerCoffeePoc';

export {
  SAP_PORTAL_BLUEPRINT,
  FIELD_SERVICE_BLUEPRINT,
  CONSUMER_COFFEE_BLUEPRINT,
  PIPE_SALES_BLUEPRINT,
};

export const DEFAULT_POC_BLUEPRINT: AppBlueprint = SAP_PORTAL_BLUEPRINT;

export const PRESET_BLUEPRINTS: {
  id: string;
  title: string;
  sector: string;
  description: string;
  blueprint: AppBlueprint;
}[] = [
  {
    id: 'sap-b2b-portal',
    title: 'SAP S/4HANA Bayi Portalı',
    sector: 'SAP S/4HANA · SD/MM/FI',
    description: 'Kredi limiti, VKM3 bloke onay, ATP katalog, BAPI sipariş & e-Fatura.',
    blueprint: SAP_PORTAL_BLUEPRINT,
  },
  {
    id: 'bosch-saha-servis',
    title: 'Bosch / BSH Saha Servis',
    sector: 'SAP CS / MM · Mobil',
    description: 'SLA sayacı, lazer barkod tarayıcı, yedek parça stoğu & dijital imza.',
    blueprint: FIELD_SERVICE_BLUEPRINT,
  },
  {
    id: 'gloria-jeans-mobil',
    title: "Gloria Jean's Mobil",
    sector: 'CRM & POS Sadakat · Mobil',
    description: 'Sadakat halkası, içecek özelleştirme çekmecesi & Gel-Al QR fişi.',
    blueprint: CONSUMER_COFFEE_BLUEPRINT,
  },
];
