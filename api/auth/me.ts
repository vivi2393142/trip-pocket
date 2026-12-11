import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isAuthRequired, isCloudConfigured, verifyRequestSession } from '../_auth.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const authenticated = await verifyRequestSession(req);
  return res.status(200).json({
    authenticated,
    authRequired: isAuthRequired(),
    cloudConfigured: isCloudConfigured(),
    googleEnabled: Boolean(
      process.env.GOOGLE_CLIENT_ID &&
        process.env.GOOGLE_CLIENT_SECRET &&
        process.env.ALLOWED_EMAILS,
    ),
    passcodeEnabled: Boolean(process.env.APP_ACCESS_KEY),
  });
}
