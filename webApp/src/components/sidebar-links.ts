import type { IconSvgElement } from '@hugeicons/react';

export type NavLeaf = { title: string; to: string; icon: IconSvgElement };
export type NavEntry = NavLeaf | { title: string; icon: IconSvgElement; children: NavLeaf[] };

/** Un enlace está activo por su ruta y, si la lleva, por su consulta (`?type=`). */
export function isActiveLink(to: string, pathname: string, search: string): boolean {
    const [path, query] = to.split('?');
    if (query) return pathname === path && new URLSearchParams(search).get('type') === new URLSearchParams(query).get('type');
    return path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`);
}
