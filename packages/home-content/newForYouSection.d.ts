export const NEW_FOR_YOU_KEY: 'new-for-you';
export function withNewForYouSection<T extends { key: string; title?: string | null }>(sections: T[], create: () => T): T[];
