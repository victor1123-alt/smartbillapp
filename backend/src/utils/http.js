function sendSuccess(res, statusCode, message, data) {
  const payload = { success: true, status: 'success', message };
  if (data !== undefined) payload.data = data;
  return res.status(statusCode).json(payload);
}

function sendError(res, statusCode, code, message, details) {
  const payload = {
    success: false,
    status: 'error',
    code,
    message,
  };

  if (details !== undefined && details !== null) {
    payload.details = details;
  }

  return res.status(statusCode).json(payload);
}

module.exports = { sendSuccess, sendError };
