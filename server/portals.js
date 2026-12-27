'use strict';
// The five portals and the session cookie each one uses, so signing out of one leaves the others signed in.
const roles = ['parent', 'tutor', 'admin', 'staff', 'accounts'];
const isPortal = value => roles.includes(value);
const cookieName = role => isPortal(role) ? 'tutehop_session_' + role : 'tutehop_session';
module.exports = { isPortal, cookieName };
