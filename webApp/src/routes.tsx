import { createBrowserRouter, Navigate } from 'react-router-dom';
import { RequireAuth } from '@/components/route-guards';
import SettingsLayout from '@/layouts/settings/layout';
import ForgotPassword from '@/pages/auth/forgot-password';
import Login from '@/pages/auth/login';
import ResetPassword from '@/pages/auth/reset-password';
import Catalog from '@/pages/directory/catalog';
import Contacts from '@/pages/directory/contacts';
import Issuers from '@/pages/directory/issuers';
import DocumentDetail from '@/pages/documents/detail';
import Documents from '@/pages/documents/index';
import Home from '@/pages/home';
import NewInvoice from '@/pages/invoices/new';
import BulkInvoices from '@/pages/bulk';
import Quotes from '@/pages/quotes';
import Purchases from '@/pages/purchases';
import Reports from '@/pages/reports';
import RecurringInvoices from '@/pages/recurring';
import Billing from '@/pages/settings/billing';
import General from '@/pages/settings/general';
import Profile from '@/pages/settings/profile';
import Sri from '@/pages/settings/sri';
import Users from '@/pages/users';
import NewVoucher from '@/pages/vouchers/new';
import Webhooks from '@/pages/webhooks';
import ApiKeys from '@/pages/api-keys';
import { tr } from '@/i18n/tr';

const crumbs = (...c: Array<[string, string]>) => ({ crumbs: c.map(([title, href]) => ({ title, href })) });

export const router = createBrowserRouter(
    [
        { path: '/login', element: <Login /> },
        { path: '/forgot-password', element: <ForgotPassword /> },
        { path: '/reset-password', element: <ResetPassword /> },
        {
            element: <RequireAuth />,
            children: [
                { path: '/', element: <Home />, handle: crumbs(['Dashboard', '/']) },
                { path: '/invoices/new', element: <NewInvoice />, handle: crumbs([tr('Nueva factura'), '/invoices/new']) },
                { path: '/invoices/bulk', element: <BulkInvoices />, handle: crumbs([tr('Emisión masiva'), '/invoices/bulk']) },
                { path: '/recurring', element: <RecurringInvoices />, handle: crumbs([tr('Recurrentes'), '/recurring']) },
                { path: '/quotes', element: <Quotes />, handle: crumbs([tr('Proformas'), '/quotes']) },
                { path: '/purchases', element: <Purchases />, handle: crumbs([tr('Compras recibidas'), '/purchases']) },
                { path: '/reports', element: <Reports />, handle: crumbs([tr('Reportes'), '/reports']) },
                { path: '/vouchers/new', element: <NewVoucher />, handle: crumbs([tr('Otros comprobantes'), '/vouchers/new']) },
                { path: '/documents', element: <Documents />, handle: crumbs([tr('Comprobantes'), '/documents']) },
                { path: '/documents/:id', element: <DocumentDetail />, handle: crumbs([tr('Comprobantes'), '/documents'], [tr('Detalle'), '/documents']) },
                { path: '/contacts', element: <Contacts />, handle: crumbs([tr('Contactos'), '/contacts']) },
                { path: '/catalog', element: <Catalog />, handle: crumbs([tr('Catálogo'), '/catalog']) },
                { path: '/users', element: <Users />, handle: crumbs([tr('Usuarios'), '/users']) },
                // Direcciones anteriores, por si están guardadas.
                { path: '/issuers', element: <Navigate to="/settings/issuers" replace /> },
                { path: '/webhooks', element: <Navigate to="/settings/webhooks" replace /> },
                { path: '/api-keys', element: <Navigate to="/settings/api" replace /> },
                {
                    path: '/settings', element: <SettingsLayout />, handle: crumbs([tr('Ajustes'), '/settings/general']),
                    children: [
                        { index: true, element: <Navigate to="general" replace /> },
                        { path: 'appearance', element: <Navigate to="/settings/general" replace /> },
                        { path: 'profile', element: <Profile /> },
                        { path: 'general', element: <General /> },
                        { path: 'issuers', element: <Issuers /> },
                        { path: 'api', element: <ApiKeys /> },
                        { path: 'webhooks', element: <Webhooks /> },
                        { path: 'billing', element: <Billing /> },
                        { path: 'sri', element: <Sri /> },
                    ],
                },
                { path: '*', element: <p className="text-sm text-muted-foreground">{tr('Página no encontrada')}</p> },
            ],
        },
    ],
    { future: { v7_relativeSplatPath: true, v7_fetcherPersist: true, v7_normalizeFormMethod: true, v7_partialHydration: true, v7_skipActionErrorRevalidation: true } },
);
