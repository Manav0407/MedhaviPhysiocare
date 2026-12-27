const configuredSameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
const allowedSameSiteValues = new Set(['strict', 'lax', 'none']);

if (!allowedSameSiteValues.has(configuredSameSite)) {
  throw new Error('COOKIE_SAME_SITE must be strict, lax, or none');
}

const sameSite = configuredSameSite;

const getCookieOptions = (httpOnly = true) => ({
  httpOnly,
  sameSite,
  secure: sameSite === 'none' || process.env.NODE_ENV === 'production',
  path: '/',
});

module.exports = { getCookieOptions, sameSite };
