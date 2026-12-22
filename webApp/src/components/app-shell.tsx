import type { ReactNode } from 'react';
import { SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';

/** En tablet (768–1023px) la sidebar arranca en modo icono para dejar sitio al contenido. */
export function AppShell({ children }: { children: ReactNode }) {
    return (
        <TooltipProvider delayDuration={0}>
            <SidebarProvider defaultOpen={typeof window === 'undefined' || window.innerWidth >= 1024}>{children}</SidebarProvider>
        </TooltipProvider>
    );
}