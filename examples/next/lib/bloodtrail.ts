import { createBloodtrail, fileStorage } from 'bloodtrail/server';

// Replace this with your own check, such as `(await getSession())?.role === 'admin'`.
// As it is, recordings can only be watched while developing.
export const mayWatch = async () => process.env.NODE_ENV === 'development';

// In a file of its own, so your own pages can use it too. A route file may only export its handlers.
export const trail = createBloodtrail({ storage: fileStorage('data'), authorize: mayWatch });
