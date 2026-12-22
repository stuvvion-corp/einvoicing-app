import * as React from 'react';
import { SidebarInset } from '@/components/ui/sidebar';

type Props = React.ComponentProps<'main'> & {
    variant?: 'sidebar' | 'header';
};

export function AppContent({ variant = 'sidebar', children, ...props }: Props) {
    if (variant === 'sidebar') {
        return <SidebarInset {...props}>{children}</SidebarInset>;
    }

    return (
        <main
            className="flex h-full w-full flex-1 flex-col gap-4 rounded-xl no-scrollbar"
            {...props}
        >
            {children}
        </main>
    );
}
