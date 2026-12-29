import { createBloodtrail, fileStorage } from 'bloodtrail/server';

export const trail = createBloodtrail({
  storage: fileStorage('data'),
  // Replace this with your own check, such as `(await getSession())?.role === 'admin'`.
  // As it is, recordings can only be watched while developing.
  authorize: () => process.env.NODE_ENV === 'development',
});
