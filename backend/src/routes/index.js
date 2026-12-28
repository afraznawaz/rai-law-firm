import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { requireUser, requireAdmin } from '../middleware/auth.js';
import { methodNotAllowed } from '../middleware/errors.js';
import { limiters } from '../middleware/rateLimit.js';
import { liveStream, notifyLiveChanges } from '../lib/live.js';

import * as blog from '../controllers/blog.controller.js';
import * as cms from '../controllers/cms.controller.js';
import * as bookings from '../controllers/bookings.controller.js';
import * as crud from '../controllers/crud.controller.js';
import * as messages from '../controllers/messages.controller.js';
import * as lawyers from '../controllers/lawyers.controller.js';
import * as chat from '../controllers/chat.controller.js';
import * as settings from '../controllers/settings.controller.js';
import * as system from '../controllers/system.controller.js';
import * as files from '../controllers/files.controller.js';

const auth = requireUser();   // any signed-in user (lawyer dashboard)
const admin = requireAdmin(); // ADMIN_EMAILS only
// Require admin only when a condition on the request holds (e.g. ?admin=1).
const adminWhen = (pred) => (req, res, next) => (pred(req) ? admin(req, res, next) : next());
// ?admin=… asks for unpublished/draft content, so it needs an admin token.
const adminQuery = adminWhen((req) => !!req.query.admin);

const uploadParser = multer({ storage: multer.memoryStorage(), limits: { fileSize: Math.max(env.uploadMaxMb, env.pdfMaxMb) * 1024 * 1024, files: 5 } });

const router = Router();

// Live updates: open pages listen on /api/live and re-read content when an
// admin change succeeds (see lib/live.js).
router.use(notifyLiveChanges);
router.route('/live').get(liveStream).all(methodNotAllowed);

// Every path keeps the same URL it had as a Vercel function: /api/<file name>.
// Each route ends in .all(methodNotAllowed) so unsupported methods get 405.

// Admin CMS content. Public GETs return published items only; ?admin=1 returns
// drafts and scheduled items too and requires an admin token. Writes are admin-only.
const cmsRoute = (path, h) => router.route(path)
  .get(adminQuery, h.list)
  .post(admin, h.create)
  .put(admin, h.update)
  .delete(admin, h.remove)
  .all(methodNotAllowed);

// Blog and Legal Articles
cmsRoute('/blog', cms.blog);
router.route('/blog-post').get(blog.getPublishedBlogPostBySlug).all(methodNotAllowed);
cmsRoute('/blog-articles', cms.articles);
router.route('/article-views').post(limiters.views, blog.incrementArticleViews).all(methodNotAllowed);

// Bookings and consultation slots
router.route('/bookings')
  .get(admin, bookings.listBookings)
  .post(limiters.publicWrite, bookings.createBooking)
  .put(admin, bookings.updateBookingStatus)
  .delete(admin, bookings.deleteBooking)
  .all(methodNotAllowed);
router.route('/slots')
  .get(bookings.listSlots)
  .post(admin, bookings.createSlot)
  .put(admin, bookings.updateSlot)
  .delete(admin, bookings.deleteSlot)
  .all(methodNotAllowed);

// Memberships & Case Records, Certificate Gallery, News & Events
cmsRoute('/memberships', cms.memberships);
cmsRoute('/case-records', cms.caseRecords);
cmsRoute('/certificates', cms.certificates);
cmsRoute('/news-events', cms.newsEvents);
router.route('/admin-session').get(admin, cms.adminSession).all(methodNotAllowed);
router.route('/admin-stats').get(admin, cms.adminStats).all(methodNotAllowed);

// FAQ and Official Legal Portals (Explore menu)
cmsRoute('/faqs', cms.faqs);
cmsRoute('/legal-portals', cms.legalPortals);

// Older collections kept for compatibility (no longer used by the admin panel)
for (const [path, h] of [['/cases', crud.cases], ['/news', crud.news]]) {
  router.route(path)
    .get(adminQuery, h.list)
    .post(admin, h.create)
    .put(admin, h.update)
    .delete(admin, h.remove)
    .all(methodNotAllowed);
}
cmsRoute('/caselaws', cms.caseLaws);

// E-Library and named PDF downloads (files in Supabase Storage)
cmsRoute('/library', cms.library);
router.route('/library-download').get(limiters.views, files.libraryDownload).all(methodNotAllowed);
router.route('/library-views').post(limiters.views, files.libraryView).all(methodNotAllowed);
router.route('/file-download').get(files.fileDownload).all(methodNotAllowed);

// Contact form and admin inbox
router.route('/contact').post(limiters.publicWrite, messages.submitContact).all(methodNotAllowed);
router.route('/messages')
  .post(limiters.publicWrite, messages.createMessage)
  .get(admin, messages.listMessages)
  .put(admin, messages.markMessageRead)
  .delete(admin, messages.deleteMessage)
  .all(methodNotAllowed);

// Comments under articles (admin moderation)
router.route('/comments')
  .get(admin, messages.listComments)
  .delete(admin, messages.deleteComment)
  .all(methodNotAllowed);

// Lawyers
router.route('/lawyer-auth')
  .post((req, res, next) => (req.body?.action === 'google' ? limiters.session : limiters.auth)(req, res, next), lawyers.lawyerAuthAction)
  .get(adminWhen((req) => req.query.action === 'list'), lawyers.listLawyerProfiles)
  .put(admin, lawyers.setLawyerProfileStatus)
  .delete(admin, lawyers.deleteLawyerProfile)
  .all(methodNotAllowed);
router.route('/lawyer-dashboard')
  .all(auth) // the original checked the token before anything else
  .get(lawyers.lawyerDashboardGet)
  .put(lawyers.lawyerDashboardPut)
  .all(methodNotAllowed);

// Chatbot
router.route('/chat').post(limiters.chat, limiters.chatHourly, chat.chat).all(methodNotAllowed);
router.route('/chatbot-settings')
  .get(settings.getChatbotSettings)
  .put(admin, settings.updateChatbotSettings)
  .all(methodNotAllowed);

// Reviews
cmsRoute('/reviews', cms.reviews); // client testimonials
router.route('/review-submissions').post(limiters.publicWrite, cms.submitReview).all(methodNotAllowed);

// System
router.route('/sitemap').get(system.sitemap).all(methodNotAllowed);
router.route('/upload').post(admin, uploadParser.any(), system.upload).all(methodNotAllowed);

export default router;
