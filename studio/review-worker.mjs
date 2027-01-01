import {serveWorker} from './worker-pool.mjs';
import {reviewBatch,closeReview} from './space-review.mjs';

// Keep the driver alive, but isolate every shot in a fresh browser context.
serveWorker(reviewBatch,closeReview);
