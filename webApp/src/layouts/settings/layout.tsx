import { Outlet, useLocation } from 'react-router-dom';
import { settingsPages } from './nav';

/** Igual que en StuvGraph: la navegación de ajustes vive en el menú lateral; aquí solo el título y el contenido. */
export default function SettingsLayout() {
    const { pathname } = useLocation();
    const page = settingsPages.find((p) => p.to === pathname) ?? settingsPages[0];
    return (
        <div className="mx-auto w-full py-4">
            <header>
                <h1 className="text-2xl font-semibold tracking-tight">{page.title}</h1>
                <p className="mt-1 text-muted-foreground">{page.description}</p>
            </header>
            <div className="mt-8 space-y-8"><Outlet /></div>
        </div>
    );
}
