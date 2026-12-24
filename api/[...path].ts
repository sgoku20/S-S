import { createApiApp } from '../src/server/app.ts';

// Let Express parse JSON and raw binary image/video streams directly on Vercel.
export const config = {
  api: {
    bodyParser: false,
  },
};

const app = createApiApp();

export default app;
