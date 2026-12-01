import { cache } from 'react';
import type { Content } from '@/config';
import { db } from '../db/client.ts';
import { loadPublishedContent } from './public-content.ts';

/**
 * The public website's content for THIS request: one database read shared by the layout, the
 * page and its metadata (React cache is per request). Nothing is kept between requests, so a
 * publication is visible on the next page load without a rebuild.
 */
export const getContent = cache(async (): Promise<Content> => loadPublishedContent(db()));
