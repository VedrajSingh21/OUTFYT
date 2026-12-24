// This is not authentication. The API is bound to loopback and uses only synthetic demo data.
export function authMiddleware(req, _res, next) {
  req.auth = { userId: 'demo_user' };
  next();
}

export function mapClerkAuth(req, _res, next) {
  req.user = { id: req.auth.userId };
  next();
}
