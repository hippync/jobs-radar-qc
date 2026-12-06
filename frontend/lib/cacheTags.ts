/** Cache tag on every cached query that reads job data. The daily fetch
 *  workflow expires it via POST /api/revalidate once new data has landed. */
export const JOBS_CACHE_TAG = "jobs";
