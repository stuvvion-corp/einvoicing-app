import { useEffect, useRef } from 'react';
import { errorMessage } from '@/lib/api';

type Batch = { ruc: string; keys: string[] };

/** Recibe las claves de acceso que entrega la extensión; solo se aceptan mensajes de esta misma página. */
export function useSriExtension(onKeys: (batches: Batch[]) => Promise<string>) {
    const handler = useRef(onKeys);
    handler.current = onKeys;
    const busy = useRef(false);

    useEffect(() => {
        const toExtension = (message: object) => window.postMessage(message, window.location.origin);
        const receive = (event: MessageEvent) => {
            if (event.source !== window || event.origin !== window.location.origin || event.data?.type !== 'stuvvion:sri:keys') return;
            toExtension({ type: 'stuvvion:sri:keys-ack' });
            if (busy.current || !Array.isArray(event.data.batches)) return;
            busy.current = true;
            void handler.current(event.data.batches as Batch[])
                .catch(errorMessage)
                .then((summary) => toExtension({ type: 'stuvvion:sri:keys-result', summary }))
                .finally(() => { busy.current = false; });
        };
        window.addEventListener('message', receive);
        return () => window.removeEventListener('message', receive);
    }, []);
}
