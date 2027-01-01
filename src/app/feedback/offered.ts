/*
 * Feedback isn't offered on the hosted site yet (see "Build order" in docs/feedback-design.md).
 * The Privacy page has to change first, and the server needs its database.
 */
export const FEEDBACK_OFFERED = location.hostname === 'localhost';
