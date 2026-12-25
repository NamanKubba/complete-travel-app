import jwt from 'jsonwebtoken';

export const protect = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ success: false, message: 'Not authorized' });
  try {
    const { id, role, iat } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id, role, iat };
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token invalid or expired' });
  }
};

// True when the password was changed after this login, so older logins stop working.
export const isStaleLogin = (account, issuedAt) =>
  Boolean(account.passwordChangedAt) && issuedAt < Math.floor(account.passwordChangedAt.getTime() / 1000);

export const getToken = (id, role = 'customer') => jwt.sign({ id, role }, process.env.JWT_SECRET, {
  algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRE || '7d',
});
