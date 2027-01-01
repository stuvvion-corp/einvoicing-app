import { Package } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import type { CatalogItem } from '@/lib/invoicing-types';

/** Imagen del producto (requiere la sesión, por eso no es un `<img src>` directo). */
export function ProductThumbnail({ item }: { item: CatalogItem }) {
    // `v` fuerza a releerla cuando el producto cambia.
    const image = useApi<{ image: string; type: string }>(item.hasImage ? `api/v1/catalog/${encodeURIComponent(item.id)}/image` : null, { v: item.updatedAt });
    return (
        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-muted-foreground">
            {item.hasImage && image.data ? <img alt="" className="size-full object-cover" src={`data:${image.data.type};base64,${image.data.image}`} /> : <Package className="size-4" />}
        </div>
    );
}
