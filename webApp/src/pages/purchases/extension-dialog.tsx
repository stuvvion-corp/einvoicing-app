import { Puzzle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { tr } from '@/i18n/tr';

const STORE_URL = 'https://chromewebstore.google.com/detail/stuvvion-sri/jkjgjihoppelhmibpondifcchnpefkmp';

/** Enlace a la extensión publicada (Chrome, Edge, Brave y Opera). Firefox no instala desde Chrome Web Store. */
export function ExtensionDialog({ installed }: { installed: boolean }) {
    return (
        <Button asChild variant="outline">
            <a href={STORE_URL} target="_blank" rel="noopener noreferrer"><Puzzle />{installed ? tr('Extensión instalada') : tr('Instalar extensión')}</a>
        </Button>
    );
}
