import clientPromise from './mongodb';

// Name of the planner database. Keep it in one place.
export const PLANNER_DB = 'wedding-planner';

// Shared access to the planner database.
export async function plannerDb() {
  const client = await clientPromise;
  return client.db(PLANNER_DB);
}
