import { Outlet } from 'react-router-dom';

/** Como en StuvGraph, la navegación de ajustes vive en el menú lateral; aquí solo el contenedor. */
export default function SettingsLayout() {
    return <div className="mx-auto w-full space-y-6 py-4"><Outlet /></div>;
}
