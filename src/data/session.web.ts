// Browser sessions use an HttpOnly cookie. No bearer token enters browser storage.
export const readSession = async (): Promise<string | null> => null;
export const saveSession = async (_token: string) => {};
export const clearSession = async () => {};
