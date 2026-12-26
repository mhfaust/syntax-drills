import { z } from 'zod';

/* Zod would otherwise try eval, which the app's security policy blocks and reports. */
z.config({ jitless: true });
