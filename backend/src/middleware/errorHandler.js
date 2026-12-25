export default function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);
  let status = err.statusCode || err.status || 500;
  let message = err.message;
  if (err.name === 'CastError') {
    status = 404; message = 'Resource not found';
  } else if (err.code === 11000) {
    status = 400; message = 'That entry already exists.';
  } else if (err.name === 'ValidationError') {
    status = 400; message = Object.values(err.errors).map((entry) => entry.message).join(', ');
  } else if (err.type === 'entity.too.large') {
    message = 'That request is too large.';
  } else if (err.type === 'entity.parse.failed') {
    message = 'Invalid request.';
  }
  // Internal details go to the log, never to the visitor.
  if (status === 500) message = 'Something went wrong. Please try again.';
  return res.status(status).json({ success: false, message });
}
