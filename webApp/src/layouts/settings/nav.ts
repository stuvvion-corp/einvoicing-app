import { ApiIcon, Building02Icon, CreditCardIcon, Globe02Icon, WebhookIcon } from '@hugeicons/core-free-icons';
import { tr } from '@/i18n/tr';

/** Pestañas de la organización en el menú de ajustes, en orden; `owner` = solo quien administra. */
export const settingsPages = [
    { to: '/settings/general', title: tr('General'), icon: Globe02Icon, owner: false },
    { to: '/settings/issuers', title: tr('Emisores'), icon: Building02Icon, owner: false },
    { to: '/settings/sri', title: 'SRI', icon: Building02Icon, owner: true },
    { to: '/settings/api', title: tr('Claves de API'), icon: ApiIcon, owner: true },
    { to: '/settings/webhooks', title: 'Webhooks', icon: WebhookIcon, owner: true },
    { to: '/settings/billing', title: tr('Plan y facturación'), icon: CreditCardIcon, owner: false },
];
