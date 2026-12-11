import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { requireUser, requireAdmin } from '../middleware/auth.js';
import { methodNotAllowed } from '../middleware/errors.js';
import { limiters } from '../middleware/rateLimit.js';

import * as blog from '../controllers/blog.controller.js';
import * as bookings from '../controllers/bookings.controller.js';
import * as crud from '../controllers/crud.controller.js';
import * as messages from '../controllers/messages.controller.js';
import * as lawyers from '../controllers/lawyers.controller.js';
import * as chat from '../controllers/chat.controller.js';
import * as settings from '../controllers/settings.controller.js';
import * as reviews from '../controllers/reviews.controller.js';
import * as system from '../controllers/system.controller.js';

const auth = requireUser();   // any signed-in user (lawyer dashboard)
const admin = requireAdmin(); // ADMIN_EMAILS only
// Require admin only when a condition on the request holds (e.g. ?admin=1).
const adminWhen = (pred) => (req, res, next) => (pred(req) ? admin(req, res, next) : next());
// ?admin=… asks for unpublished/draft content, so it needs an admin token.
const adminQuery = adminWhen((req) => !!req.query.admin);

const uploadParser = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.uploadMaxMb * 1024 * 1024, files: 5 } });

const router = Router();

// Every path keeps the same URL it had as a Vercel function: /api/<file name>.
// Each route ends in .all(methodNotAllowed) so unsupported methods get 405.

// Blog
router.route('/blog')
  .get(adminQuery, blog.listOrGetBlogPost)
  .post(admin, blog.createBlogPost)
  .put(admin, blog.updateBlogPost)
  .delete(admin, blog.deleteBlogPost)
  .all(methodNotAllowed);
router.route('/blog-post').get(blog.getPublishedBlogPostBySlug).all(methodNotAllowed);
router.route('/blog-articles').get(blog.listOrGetBlogArticle).all(methodNotAllowed);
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

// Simple content collections
for (const [path, h] of [['/cases', crud.cases], ['/certificates', crud.certificates], ['/news', crud.news], ['/news-events', crud.newsEvents]]) {
  router.route(path)
    .get(adminQuery, h.list)
    .post(admin, h.create)
    .put(admin, h.update)
    .delete(admin, h.remove)
    .all(methodNotAllowed);
}
router.route('/caselaws')
  .get(crud.listCaseLaws)
  .post(admin, crud.createCaseLaw)
  .delete(admin, crud.deleteCaseLaw)
  .all(methodNotAllowed);

// Contact form and admin inbox
router.route('/contact').post(limiters.publicWrite, messages.submitContact).all(methodNotAllowed);
router.route('/messages')
  .post(limiters.publicWrite, messages.createMessage)
  .get(admin, messages.listMessages)
  .put(admin, messages.markMessageRead)
  .delete(admin, messages.deleteMessage)
  .all(methodNotAllowed);

// Lawyers
router.route('/lawyers')
  .get(adminQuery, lawyers.listLawyers)
  .post(limiters.publicWrite, lawyers.createLawyer)
  .put(admin, lawyers.updateLawyer)
  .delete(admin, lawyers.deleteLawyer)
  .all(methodNotAllowed);
router.route('/lawyer-auth')
  .post(limiters.auth, lawyers.lawyerAuthAction)
  .get(adminWhen((req) => req.query.action === 'list'), lawyers.listLawyerProfiles)
  .put(admin, lawyers.setLawyerProfileStatus)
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
router.route('/reviews').get(reviews.listReviews).all(methodNotAllowed);
router.route('/google-reviews')
  .get(reviews.listGoogleReviews)
  .post(admin, reviews.googleReviewsAction) // sync calls the paid Google Places API
  .all(methodNotAllowed);

// System
router.route('/sitemap').get(system.sitemap).all(methodNotAllowed);
router.route('/upload').post(admin, uploadParser.any(), system.upload).all(methodNotAllowed);
router.route('/migrate').post(system.migrate).all(methodNotAllowed);

export default router;
